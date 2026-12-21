// Client for the local API (server/index.js). In dev, Vite proxies /api to port 3001.

export const LOCAL_WISHES_KEY = 'wedding_guest_wishes'

async function request(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  })
  const text = await res.text()
  let data = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new Error('Server returned an unexpected response.')
  }
  if (!res.ok) {
    const err = new Error(data.message || data.error || `Request failed (${res.status})`)
    err.status = res.status
    err.code = data.code
    throw err
  }
  return data
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onloadend = () => {
      const s = String(r.result || '')
      resolve(s.includes(',') ? s.split(',')[1] : s)
    }
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

export const getPublicConfig = () => request('/api/public/config')
export const getInvite = (code) => request(`/api/invite/${encodeURIComponent(code)}`)
export const submitRsvp = (payload) => request('/api/rsvp', { method: 'POST', body: JSON.stringify(payload) })

export async function fetchWishes() {
  const { wishes } = await request('/api/wishes')
  return wishes.map((w) => ({
    id: w.id,
    name: w.name || 'Guest',
    message: w.message,
    date: w.date ? new Date(w.date.replace(' ', 'T') + 'Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '',
  }))
}

export function readStoredWishes(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(arr) ? arr.filter((w) => w && w.message) : []
  } catch {
    return []
  }
}

// ── admin ──
const TOKEN_KEY = 'wedding_admin_token'
export const adminToken = {
  get: () => localStorage.getItem(TOKEN_KEY) || '',
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}
export function adminRequest(path, opts = {}) {
  return request(`/api/admin${path}`, { ...opts, headers: { Authorization: `Bearer ${adminToken.get()}`, ...(opts.headers || {}) } })
}
export const adminLogin = (password) => request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })
