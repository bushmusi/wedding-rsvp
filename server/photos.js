// Guest photo uploads: stored temporarily, delivered to Telegram, then deleted from disk.
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { db, DATA_DIR } from './db.js'
import { sendImageFiles, telegram } from './telegram.js'

export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

export const LIMITS = {
  filesPerBatch: 30,
  fileBytes: 20 * 1024 * 1024, // Telegram bots can upload up to 50 MB; 20 MB covers any phone photo
  diskBytes: 2 * 1024 * 1024 * 1024, // refuse new uploads if 2 GB is waiting to be sent
}

db.exec(`
  CREATE TABLE IF NOT EXISTS photo_batches (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    invite_id INTEGER REFERENCES invites(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'uploading',   -- uploading | queued | sending | sent | failed
    files INTEGER NOT NULL DEFAULT 0,
    bytes INTEGER NOT NULL DEFAULT 0,
    delivered INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    sent_at TEXT
  );
`)
// A crash mid-send leaves 'sending'; put those back in the queue
db.exec("UPDATE photo_batches SET status = 'queued' WHERE status = 'sending'")

/** Identify real image files by their first bytes. Never trust the browser's file type. */
export function sniffImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12)
    if (['heic', 'heix', 'heim', 'heis', 'mif1', 'msf1', 'hevc'].includes(brand)) return 'heic'
    if (brand === 'avif') return 'avif'
  }
  return null
}

const batchDir = (id) => path.join(UPLOAD_DIR, id)
const waitingBytes = () => db.prepare("SELECT COALESCE(SUM(bytes),0) b FROM photo_batches WHERE status IN ('uploading','queued','sending','failed')").get().b

function captionFor(b) {
  const inv = b.invite_id ? db.prepare('SELECT name FROM invites WHERE id = ?').get(b.invite_id) : null
  const who = b.name || inv?.name || 'A guest'
  const invited = inv && inv.name !== who ? ` (invitation: ${inv.name})` : ''
  return `📸 ${who}${invited} shared ${b.files} photo${b.files === 1 ? '' : 's'} from the website${b.message ? `\n\n“${b.message}”` : ''}`
}

// ── delivery queue ───────────────────────────────────────────
let running = false
let wakeTimer = null
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function processQueue() {
  if (running || !telegram.ready()) return
  running = true
  try {
    for (;;) {
      const b = db.prepare("SELECT * FROM photo_batches WHERE status = 'queued' ORDER BY created_at LIMIT 1").get()
      if (!b) break
      db.prepare("UPDATE photo_batches SET status = 'sending' WHERE id = ?").run(b.id)
      const dir = batchDir(b.id)
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []
      try {
        for (let i = 0; i < files.length; i += 10) {
          const chunk = files.slice(i, i + 10).map((f) => ({ path: path.join(dir, f), name: f }))
          const isLast = i + 10 >= files.length
          await sendImageFiles(chunk, isLast ? captionFor(b) : '')
          // Delivered: free the disk space straight away
          for (const f of chunk) fs.rmSync(f.path, { force: true })
          db.prepare('UPDATE photo_batches SET delivered = delivered + ? WHERE id = ?').run(chunk.length, b.id)
          if (!isLast) await sleep(1200) // stay well under Telegram's rate limits
        }
        fs.rmSync(dir, { recursive: true, force: true })
        db.prepare("UPDATE photo_batches SET status = 'sent', bytes = 0, last_error = '', sent_at = datetime('now') WHERE id = ?").run(b.id)
      } catch (e) {
        const attempts = b.attempts + 1
        const failed = attempts >= 8
        db.prepare('UPDATE photo_batches SET status = ?, attempts = ?, last_error = ? WHERE id = ?').run(failed ? 'failed' : 'queued', attempts, String(e.message).slice(0, 300), b.id)
        console.error(`Photos: batch ${b.id} attempt ${attempts} failed: ${e.message}`)
        // Back off (Telegram may tell us exactly how long), then let the timer retry
        scheduleQueue(e.retryAfter ? e.retryAfter * 1000 + 500 : Math.min(300_000, 5000 * 2 ** attempts))
        break
      }
    }
  } finally {
    running = false
  }
}

export function scheduleQueue(ms = 0) {
  clearTimeout(wakeTimer)
  wakeTimer = setTimeout(() => processQueue().catch((e) => console.error('Photos queue:', e.message)), ms)
}

// Periodic sweep: retry the queue, drop abandoned half-finished uploads
setInterval(() => {
  scheduleQueue()
  const stale = db.prepare("SELECT id FROM photo_batches WHERE status = 'uploading' AND created_at < datetime('now', '-6 hours')").all()
  for (const { id } of stale) {
    fs.rmSync(batchDir(id), { recursive: true, force: true })
    db.prepare('DELETE FROM photo_batches WHERE id = ?').run(id)
  }
}, 60_000).unref()

// ── routes ───────────────────────────────────────────────────
export function photoRoutes({ rateLimit, str }) {
  const r = express.Router()

  r.post('/start', rateLimit(30, 3600_000), express.json(), (req, res) => {
    if (!telegram.ready()) return res.status(503).json({ status: 'error', code: 'not_configured', message: 'Photo sharing is not set up yet.' })
    if (waitingBytes() > LIMITS.diskBytes) return res.status(507).json({ status: 'error', message: 'Too many photos are waiting to be delivered. Please try again in a few minutes.' })
    const id = crypto.randomBytes(9).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x')
    fs.mkdirSync(batchDir(id), { recursive: true })
    db.prepare('INSERT INTO photo_batches (id) VALUES (?)').run(id)
    res.json({ batch: id, limits: LIMITS })
  })

  r.post('/:batch/file', rateLimit(400, 3600_000), express.raw({ type: '*/*', limit: LIMITS.fileBytes }), (req, res) => {
    const b = db.prepare('SELECT * FROM photo_batches WHERE id = ?').get(str(req.params.batch, 20))
    if (!b || b.status !== 'uploading') return res.status(404).json({ status: 'error', message: 'Upload session expired. Please try again.' })
    if (b.files >= LIMITS.filesPerBatch) return res.status(400).json({ status: 'error', message: `Up to ${LIMITS.filesPerBatch} photos at a time.` })
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
    const ext = sniffImage(buf)
    if (!ext) return res.status(415).json({ status: 'error', code: 'not_image', message: 'Only photos can be uploaded.' })
    const n = b.files + 1
    fs.writeFileSync(path.join(batchDir(b.id), `wedding-photo-${String(n).padStart(2, '0')}.${ext}`), buf)
    db.prepare('UPDATE photo_batches SET files = ?, bytes = bytes + ? WHERE id = ?').run(n, buf.length, b.id)
    res.json({ status: 'success', n })
  })

  r.post('/:batch/finish', express.json(), (req, res) => {
    const b = db.prepare('SELECT * FROM photo_batches WHERE id = ?').get(str(req.params.batch, 20))
    if (!b || b.status !== 'uploading') return res.status(404).json({ status: 'error', message: 'Upload session expired.' })
    if (!b.files) {
      fs.rmSync(batchDir(b.id), { recursive: true, force: true })
      db.prepare('DELETE FROM photo_batches WHERE id = ?').run(b.id)
      return res.status(400).json({ status: 'error', message: 'No photos were uploaded.' })
    }
    const inv = req.body?.code ? db.prepare('SELECT id FROM invites WHERE code = ?').get(str(req.body.code, 60).toLowerCase()) : null
    db.prepare("UPDATE photo_batches SET status = 'queued', name = ?, message = ?, invite_id = ? WHERE id = ?").run(str(req.body?.name, 80), str(req.body?.message, 500), inv?.id ?? null, b.id)
    scheduleQueue()
    res.json({ status: 'success', files: b.files })
  })

  return r
}

export function photoAdminRoutes() {
  const r = express.Router()
  r.get('/', (req, res) => {
    const stats = db
      .prepare(
        `SELECT COUNT(*) batches,
          COALESCE(SUM(CASE WHEN status='sent' THEN files ELSE 0 END),0) sentPhotos,
          COALESCE(SUM(CASE WHEN status IN ('queued','sending') THEN files - delivered ELSE 0 END),0) waitingPhotos,
          SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) failedBatches,
          COALESCE(SUM(CASE WHEN status <> 'sent' THEN bytes ELSE 0 END),0) diskBytes
         FROM photo_batches WHERE status <> 'uploading'`,
      )
      .get()
    const batches = db.prepare("SELECT b.*, i.name AS invite_name FROM photo_batches b LEFT JOIN invites i ON i.id = b.invite_id WHERE b.status <> 'uploading' ORDER BY b.created_at DESC LIMIT 50").all()
    res.json({
      telegram: { hasToken: telegram.hasToken, chatConfigured: !!telegram.chatId, ready: telegram.ready(), bot: telegram.username, lastError: telegram.lastError },
      stats: { ...stats, failedBatches: stats.failedBatches || 0 },
      batches,
    })
  })
  r.post('/:id/retry', (req, res) => {
    db.prepare("UPDATE photo_batches SET status = 'queued', attempts = 0, last_error = '' WHERE id = ? AND status = 'failed'").run(req.params.id)
    scheduleQueue()
    res.json({ ok: true })
  })
  r.delete('/:id', (req, res) => {
    fs.rmSync(batchDir(path.basename(req.params.id)), { recursive: true, force: true })
    db.prepare('DELETE FROM photo_batches WHERE id = ?').run(req.params.id)
    res.json({ ok: true })
  })
  r.post('/test', async (req, res) => {
    try {
      const { sendText } = await import('./telegram.js')
      await sendText('✅ Test from your wedding website: photo delivery is connected.')
      res.json({ ok: true })
    } catch (e) {
      res.status(400).json({ error: e.message })
    }
  })
  return r
}
