import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { db, VOICE_DIR, getSettings, setSetting, newCode, codeTaken, rsvpIsOpen } from './db.js'
import { RESERVED, SLUG_RE } from './slug.js'
import { login, requireAdmin } from './auth.js'
import { photoRoutes, photoAdminRoutes, scheduleQueue, LIMITS } from './photos.js'
import { startBot, telegram } from './telegram.js'

const app = express()
app.set('trust proxy', 1)
app.get('/api/health', (req, res) => res.json({ ok: true }))
app.use(express.json({ limit: '15mb' }))

// ── helpers ──────────────────────────────────────────────────
const str = (v, max) => String(v ?? '').trim().slice(0, max)
const int = (v, min, max, dflt) => {
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : dflt
}
const SIDES = ['groom', 'bride', 'both', '']
const DIETS = ['none', 'fasting', 'vegetarian', 'other']
const PHONE_RE = /^[+()\d\s-]{7,20}$/
const normPhone = (p) => str(p, 30).replace(/[^\d+]/g, '')

const hits = new Map()
function rateLimit(limit, windowMs) {
  return (req, res, next) => {
    const key = `${req.path}|${req.ip}`
    const now = Date.now()
    const h = hits.get(key)
    if (!h || now - h.start > windowMs) hits.set(key, { start: now, n: 1 })
    else if (++h.n > limit) return res.status(429).json({ status: 'error', message: 'Too many requests, please try again later.' })
    next()
  }
}

function publicConfig() {
  const s = getSettings()
  return {
    rsvpOpen: rsvpIsOpen(s),
    deadline: s.rsvp_deadline || null,
    allowOpenRsvp: s.allow_open_rsvp === '1',
    openMaxGuests: int(s.open_rsvp_max_guests, 1, 20, 2),
    photoUpload: telegram.ready(),
    photoLimits: { files: LIMITS.filesPerBatch, fileMB: Math.round(LIMITS.fileBytes / 1048576) },
    telegramBot: telegram.username || null,
  }
}

function responseOut(r) {
  if (!r) return null
  return {
    attending: r.attending === 1 ? 'yes' : 'no',
    guests: r.guests,
    side: r.side,
    dietary: r.dietary,
    dietaryNote: r.dietary_note,
    transport: r.transport === 1,
    message: r.message,
    name: r.name,
    phone: r.phone,
    updatedAt: r.updated_at,
  }
}

// ── public API ───────────────────────────────────────────────
app.get('/api/public/config', (req, res) => res.json(publicConfig()))

app.get('/api/invite/:code', rateLimit(60, 60_000), (req, res) => {
  const inv = db.prepare('SELECT * FROM invites WHERE code = ?').get(str(req.params.code, 60).toLowerCase())
  if (!inv) return res.status(404).json({ error: 'Invitation not found' })
  db.prepare("UPDATE invites SET open_count = open_count + 1, opened_at = COALESCE(opened_at, datetime('now')) WHERE id = ?").run(inv.id)
  const resp = db.prepare('SELECT * FROM responses WHERE invite_id = ?').get(inv.id)
  res.json({ name: inv.name, phone: inv.phone, side: inv.side, maxGuests: inv.max_guests, response: responseOut(resp) })
})

app.post('/api/rsvp', rateLimit(20, 3600_000), (req, res) => {
  const b = req.body || {}
  if (b.website) return res.json({ status: 'success' }) // honeypot
  const cfg = publicConfig()
  if (!cfg.rsvpOpen) return res.status(403).json({ status: 'error', code: 'closed', message: 'RSVPs are closed.' })

  let invite = null
  if (b.code) {
    invite = db.prepare('SELECT * FROM invites WHERE code = ?').get(str(b.code, 60).toLowerCase())
    if (!invite) return res.status(404).json({ status: 'error', message: 'Invitation not found.' })
  } else if (!cfg.allowOpenRsvp) {
    return res.status(403).json({ status: 'error', code: 'invite_only', message: 'Please use the personal link from your invitation.' })
  }

  const name = str(b.name, 120)
  const phone = str(b.phone, 30)
  if (!name || !phone) return res.status(400).json({ status: 'error', message: 'Name and phone are required.' })
  if (!PHONE_RE.test(phone)) return res.status(400).json({ status: 'error', message: 'Please enter a valid phone number.' })

  const attending = b.attending === 'no' ? 0 : 1
  const maxGuests = invite ? invite.max_guests : cfg.openMaxGuests
  const guests = attending ? int(b.guests, 1, maxGuests, 1) : 0
  const side = SIDES.includes(b.side) ? b.side : invite?.side || ''
  const dietary = DIETS.includes(b.dietary) ? b.dietary : 'none'
  const dietaryNote = dietary === 'other' ? str(b.dietaryNote, 200) : ''
  const transport = attending && b.transport ? 1 : 0
  const message = str(b.message, 1000)
  const lang = b.lang === 'am' ? 'am' : 'en'

  // Find an existing response to update: by invite, otherwise by phone for open RSVPs
  const existing = invite
    ? db.prepare('SELECT * FROM responses WHERE invite_id = ?').get(invite.id)
    : db.prepare('SELECT * FROM responses WHERE invite_id IS NULL AND phone = ?').get(phone)

  let voiceFile = existing?.voice_file || null
  let voiceMime = existing?.voice_mime || null
  if (b.audioBase64) {
    const buf = Buffer.from(String(b.audioBase64), 'base64')
    if (buf.length > 10 * 1024 * 1024) return res.status(413).json({ status: 'error', message: 'Voice note is too long.' })
    voiceMime = /^audio\/[\w.+-]+$/.test(b.audioMimeType || '') ? b.audioMimeType : 'audio/webm'
    const ext = (voiceMime.split('/')[1] || 'webm').replace(/[^a-z0-9]/gi, '')
    voiceFile = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    fs.writeFileSync(path.join(VOICE_DIR, voiceFile), buf)
  }

  const vals = [name, phone, attending, guests, side, dietary, dietaryNote, transport, message, voiceFile, voiceMime, lang]
  if (existing) {
    db.prepare(
      `UPDATE responses SET name=?, phone=?, attending=?, guests=?, side=?, dietary=?, dietary_note=?, transport=?, message=?,
       voice_file=?, voice_mime=?, lang=?, updated_at=datetime('now') WHERE id=?`,
    ).run(...vals, existing.id)
  } else {
    db.prepare(
      `INSERT INTO responses (name, phone, attending, guests, side, dietary, dietary_note, transport, message, voice_file, voice_mime, lang, invite_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(...vals, invite ? invite.id : null)
  }
  res.json({ status: 'success', updated: !!existing })
})

app.use('/api/photos', photoRoutes({ rateLimit, str }))

app.get('/api/wishes', (req, res) => {
  const rows = db
    .prepare("SELECT id, name, message, updated_at AS date FROM responses WHERE message <> '' AND message_hidden = 0 ORDER BY updated_at DESC LIMIT 200")
    .all()
  res.json({ wishes: rows })
})

// ── admin API ────────────────────────────────────────────────
app.post('/api/admin/login', express.json(), login)

// Audio and CSV are opened as plain links, so they may pass the token as ?token=
app.use('/api/admin', (req, res, next) => {
  if (!req.get('authorization') && req.query.token) req.headers.authorization = `Bearer ${req.query.token}`
  next()
}, requireAdmin)

app.use('/api/admin/photos', photoAdminRoutes())

app.get('/api/admin/summary', (req, res) => {
  const one = (sql) => db.prepare(sql).get()
  const inv = one(`SELECT COUNT(*) total, COALESCE(SUM(max_guests),0) seats,
      SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) opened,
      SUM(CASE WHEN shared_at IS NOT NULL THEN 1 ELSE 0 END) shared FROM invites`)
  const invResponded = one('SELECT COUNT(*) n FROM responses WHERE invite_id IS NOT NULL').n
  const r = one(`SELECT COUNT(*) total,
      SUM(CASE WHEN attending=1 THEN 1 ELSE 0 END) yesHouseholds,
      COALESCE(SUM(CASE WHEN attending=1 THEN guests ELSE 0 END),0) yesGuests,
      SUM(CASE WHEN attending=0 THEN 1 ELSE 0 END) noHouseholds,
      SUM(CASE WHEN invite_id IS NULL THEN 1 ELSE 0 END) openResponses,
      COALESCE(SUM(CASE WHEN attending=1 AND transport=1 THEN guests ELSE 0 END),0) transportGuests,
      SUM(CASE WHEN voice_file IS NOT NULL THEN 1 ELSE 0 END) voiceNotes,
      SUM(CASE WHEN message <> '' THEN 1 ELSE 0 END) messages FROM responses`)
  const bySide = db.prepare("SELECT side, COALESCE(SUM(guests),0) guests FROM responses WHERE attending=1 GROUP BY side").all()
  const byDiet = db.prepare('SELECT dietary, COALESCE(SUM(guests),0) guests FROM responses WHERE attending=1 GROUP BY dietary').all()
  const timeline = db
    .prepare("SELECT date(created_at) day, COUNT(*) n, COALESCE(SUM(CASE WHEN attending=1 THEN guests ELSE 0 END),0) guests FROM responses GROUP BY day ORDER BY day")
    .all()
  const recent = db
    .prepare('SELECT r.id, r.name, r.attending, r.guests, r.message, r.updated_at, r.invite_id FROM responses r ORDER BY r.updated_at DESC LIMIT 8')
    .all()
  res.json({
    invites: { total: inv.total, seats: inv.seats, opened: inv.opened || 0, shared: inv.shared || 0, responded: invResponded, pending: inv.total - invResponded },
    responses: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v || 0])),
    bySide,
    byDiet,
    timeline,
    recent,
    config: publicConfig(),
  })
})

const INVITE_LIST_SQL = `
  SELECT i.*, r.id AS response_id, r.attending, r.guests, r.updated_at AS responded_at
  FROM invites i LEFT JOIN responses r ON r.invite_id = i.id`

app.get('/api/admin/invites', (req, res) => {
  res.json({ invites: db.prepare(`${INVITE_LIST_SQL} ORDER BY i.created_at DESC, i.id DESC`).all() })
})

function inviteFields(b) {
  return {
    name: str(b.name, 120),
    phone: str(b.phone, 30),
    side: SIDES.includes(b.side) ? b.side : '',
    max_guests: int(b.max_guests ?? b.maxGuests, 1, 20, 2),
    lang: b.lang === 'en' ? 'en' : 'am',
    notes: str(b.notes, 500),
  }
}

app.post('/api/admin/invites', (req, res) => {
  const f = inviteFields(req.body || {})
  if (!f.name) return res.status(400).json({ error: 'Name is required' })
  const { lastInsertRowid } = db
    .prepare('INSERT INTO invites (code, name, phone, side, max_guests, lang, notes) VALUES (?,?,?,?,?,?,?)')
    .run(newCode(f.name), f.name, f.phone, f.side, f.max_guests, f.lang, f.notes)
  res.json({ invite: db.prepare(`${INVITE_LIST_SQL} WHERE i.id = ?`).get(lastInsertRowid) })
})

app.post('/api/admin/invites/bulk', (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 1000) : []
  const stmt = db.prepare('INSERT INTO invites (code, name, phone, side, max_guests, lang, notes) VALUES (?,?,?,?,?,?,?)')
  let added = 0
  db.exec('BEGIN')
  try {
    for (const row of rows) {
      const f = inviteFields(row)
      if (!f.name) continue
      stmt.run(newCode(f.name), f.name, f.phone, f.side, f.max_guests, f.lang, f.notes)
      added++
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    return res.status(400).json({ error: e.message })
  }
  res.json({ added })
})

app.put('/api/admin/invites/:id', (req, res) => {
  const f = inviteFields(req.body || {})
  if (!f.name) return res.status(400).json({ error: 'Name is required' })
  // Optional: change the personal link
  if (req.body?.code !== undefined) {
    const code = str(req.body.code, 60).toLowerCase()
    if (!SLUG_RE.test(code) || code.length < 2 || code.length > 40) return res.status(400).json({ error: 'Link may only use a–z, 0–9 and dashes (2–40 characters)' })
    if (RESERVED.has(code)) return res.status(400).json({ error: `“${code}” is reserved, please pick another link` })
    if (codeTaken(code, Number(req.params.id))) return res.status(409).json({ error: `/${code} is already used by another guest` })
    db.prepare('UPDATE invites SET code=? WHERE id=?').run(code, req.params.id)
  }
  db.prepare('UPDATE invites SET name=?, phone=?, side=?, max_guests=?, lang=?, notes=? WHERE id=?').run(f.name, f.phone, f.side, f.max_guests, f.lang, f.notes, req.params.id)
  res.json({ invite: db.prepare(`${INVITE_LIST_SQL} WHERE i.id = ?`).get(req.params.id) })
})

app.delete('/api/admin/invites/:id', (req, res) => {
  db.prepare('DELETE FROM invites WHERE id = ?').run(req.params.id)
  res.json({ ok: true })
})

app.post('/api/admin/invites/:id/shared', (req, res) => {
  db.prepare("UPDATE invites SET shared_at = datetime('now') WHERE id = ?").run(req.params.id)
  res.json({ ok: true })
})
app.post('/api/admin/invites/:id/reminded', (req, res) => {
  db.prepare("UPDATE invites SET reminded_count = reminded_count + 1, last_reminded_at = datetime('now') WHERE id = ?").run(req.params.id)
  res.json({ ok: true })
})

const RESPONSE_LIST_SQL = `
  SELECT r.*, i.code AS invite_code, i.name AS invite_name, i.max_guests
  FROM responses r LEFT JOIN invites i ON i.id = r.invite_id`

app.get('/api/admin/responses', (req, res) => {
  res.json({ responses: db.prepare(`${RESPONSE_LIST_SQL} ORDER BY r.updated_at DESC`).all() })
})

app.put('/api/admin/responses/:id', (req, res) => {
  const b = req.body || {}
  const cur = db.prepare('SELECT * FROM responses WHERE id = ?').get(req.params.id)
  if (!cur) return res.status(404).json({ error: 'Not found' })
  const attending = b.attending === undefined ? cur.attending : b.attending === 'no' || b.attending === 0 ? 0 : 1
  const guests = attending ? int(b.guests ?? cur.guests, 1, 20, 1) : 0
  const hidden = b.message_hidden === undefined ? cur.message_hidden : b.message_hidden ? 1 : 0
  db.prepare("UPDATE responses SET attending=?, guests=?, message_hidden=?, updated_at=updated_at WHERE id=?").run(attending, guests, hidden, cur.id)
  res.json({ response: db.prepare(`${RESPONSE_LIST_SQL} WHERE r.id = ?`).get(cur.id) })
})

app.delete('/api/admin/responses/:id', (req, res) => {
  const cur = db.prepare('SELECT voice_file FROM responses WHERE id = ?').get(req.params.id)
  if (cur?.voice_file) fs.rm(path.join(VOICE_DIR, cur.voice_file), { force: true }, () => {})
  db.prepare('DELETE FROM responses WHERE id = ?').run(req.params.id)
  res.json({ ok: true })
})

app.get('/api/admin/responses/:id/voice', (req, res) => {
  const r = db.prepare('SELECT voice_file, voice_mime FROM responses WHERE id = ?').get(req.params.id)
  if (!r?.voice_file) return res.status(404).end()
  res.type(r.voice_mime || 'audio/webm').sendFile(path.join(VOICE_DIR, path.basename(r.voice_file)))
})

const csvCell = (v) => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@]/.test(s)) s = `'${s}` // stop spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
app.get('/api/admin/export.csv', (req, res) => {
  const rows = db
    .prepare(
      `SELECT i.name AS invited_as, i.code, i.max_guests, r.name, r.phone, CASE r.attending WHEN 1 THEN 'yes' WHEN 0 THEN 'no' ELSE 'pending' END AS attending,
        r.guests, COALESCE(r.side, i.side) AS side, r.dietary, r.dietary_note, CASE WHEN r.transport=1 THEN 'yes' ELSE '' END AS transport,
        r.message, r.updated_at AS responded_at
       FROM invites i LEFT JOIN responses r ON r.invite_id = i.id
       UNION ALL
       SELECT '' , '', '', r.name, r.phone, CASE r.attending WHEN 1 THEN 'yes' ELSE 'no' END, r.guests, r.side, r.dietary, r.dietary_note,
        CASE WHEN r.transport=1 THEN 'yes' ELSE '' END, r.message, r.updated_at
       FROM responses r WHERE r.invite_id IS NULL`,
    )
    .all()
  const cols = ['invited_as', 'code', 'max_guests', 'name', 'phone', 'attending', 'guests', 'side', 'dietary', 'dietary_note', 'transport', 'message', 'responded_at']
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n')
  res.type('text/csv').attachment('wedding-rsvps.csv').send(csv)
})

app.get('/api/admin/settings', (req, res) => res.json({ settings: getSettings(), config: publicConfig() }))
app.put('/api/admin/settings', (req, res) => {
  const b = req.body || {}
  if (b.rsvp_deadline !== undefined) {
    const d = str(b.rsvp_deadline, 10)
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return res.status(400).json({ error: 'Deadline must be YYYY-MM-DD' })
    setSetting('rsvp_deadline', d)
  }
  if (b.rsvp_open !== undefined) setSetting('rsvp_open', b.rsvp_open ? '1' : '0')
  if (b.allow_open_rsvp !== undefined) setSetting('allow_open_rsvp', b.allow_open_rsvp ? '1' : '0')
  if (b.open_rsvp_max_guests !== undefined) setSetting('open_rsvp_max_guests', int(b.open_rsvp_max_guests, 1, 20, 2))
  res.json({ settings: getSettings(), config: publicConfig() })
})

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }))

// ── production: serve the built site ─────────────────────────
const dist = path.resolve('dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false }))
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')))
}

const PORT = Number(process.env.PORT || 3001)
const server = app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT}`))

// `docker stop` sends SIGTERM: finish open requests, then exit.
for (const sig of ['SIGTERM', 'SIGINT'])
  process.on(sig, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
startBot()
scheduleQueue(2000) // deliver anything left over from before a restart
