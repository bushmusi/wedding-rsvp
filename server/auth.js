import crypto from 'node:crypto'

const PASSWORD = process.env.ADMIN_PASSWORD || ''
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')
const SESSION_MS = 7 * 24 * 3600 * 1000

if (!PASSWORD) console.warn('⚠️  ADMIN_PASSWORD is not set; the admin dashboard is disabled. Add it to .env')

const sign = (payload) => crypto.createHmac('sha256', SECRET).update(payload).digest('base64url')

function safeEqual(a, b) {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

// Simple in-memory brute-force protection: 8 failed attempts per IP per 15 minutes
const failures = new Map()
function tooManyFailures(ip) {
  const f = failures.get(ip)
  if (!f) return false
  if (Date.now() - f.first > 15 * 60 * 1000) {
    failures.delete(ip)
    return false
  }
  return f.count >= 8
}
function recordFailure(ip) {
  const f = failures.get(ip)
  if (!f || Date.now() - f.first > 15 * 60 * 1000) failures.set(ip, { first: Date.now(), count: 1 })
  else f.count++
}

export function login(req, res) {
  if (!PASSWORD) return res.status(503).json({ error: 'Admin is disabled: set ADMIN_PASSWORD in .env' })
  const ip = req.ip
  if (tooManyFailures(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
  if (!safeEqual(req.body?.password || '', PASSWORD)) {
    recordFailure(ip)
    return res.status(401).json({ error: 'Wrong password' })
  }
  failures.delete(ip)
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_MS })).toString('base64url')
  res.json({ token: `${payload}.${sign(payload)}` })
}

export function requireAdmin(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const [payload, sig] = token.split('.')
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return res.status(401).json({ error: 'Not signed in' })
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (Date.now() > exp) return res.status(401).json({ error: 'Session expired' })
  } catch {
    return res.status(401).json({ error: 'Not signed in' })
  }
  next()
}
