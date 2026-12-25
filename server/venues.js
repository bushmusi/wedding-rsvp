// Places the couple can set in Admin → Settings (church, and the Jan 21 lunch).
// Stored as JSON in the settings table under venue_<key>; empty fields fall back to src/config.js.
import { getSettings, setSetting } from './db.js'

export const EDITABLE_VENUES = ['church', 'lunch']
const TEXT_FIELDS = ['name_en', 'name_am', 'address_en', 'address_am']
const clip = (v, max) => String(v ?? '').trim().slice(0, max)

function readVenue(s, key) {
  try {
    return JSON.parse(s[`venue_${key}`] || '{}')
  } catch {
    return {}
  }
}

/** { church: {name_en, name_am, address_en, address_am, map, lat, lng}, lunch: {...} } */
export function getVenues(s = getSettings()) {
  return Object.fromEntries(EDITABLE_VENUES.map((k) => [k, readVenue(s, k)]))
}

const inRange = (lat, lng) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)

/** Finds "lat, lng" in typed text or in a Google Maps URL. */
export function pinFrom(text) {
  const t = decodeURIComponent(String(text || ''))
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, // place pin in long links
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, // map centre
    /[?&](?:q|query|ll|daddr|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/, // typed "9.0108, 38.7843"
  ]
  for (const re of patterns) {
    const m = t.match(re)
    if (m) {
      const lat = Number(m[1])
      const lng = Number(m[2])
      if (inRange(lat, lng)) return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 }
    }
  }
  return null
}

const MAPS_HOSTS = /(^|\.)(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|g\.co)$/i

/** Share links (maps.app.goo.gl/…) don't contain the pin: follow their redirects to the full link. */
async function resolveLink(url) {
  let current = url
  for (let i = 0; i < 5; i++) {
    const pin = pinFrom(current)
    if (pin) return pin
    const u = new URL(current)
    if (!MAPS_HOSTS.test(u.hostname)) return null
    const res = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0' } })
    const next = res.headers.get('location')
    if (!next) {
      // Some links land on a page with the pin in its HTML instead of a redirect
      if (res.ok) return pinFrom((await res.text()).match(/https:\/\/www\.google\.[^"'\s]*\/maps\/[^"'\s]*/)?.[0] || '')
      return null
    }
    current = new URL(next, current).toString()
  }
  return pinFrom(current)
}

/** Validates one place from the admin form; returns { venue } or { error }. */
export async function cleanVenue(input = {}) {
  const v = {}
  for (const f of TEXT_FIELDS) v[f] = clip(input[f], f.startsWith('name') ? 120 : 200)
  v.map = clip(input.map, 500)
  if (v.map) {
    let u
    try {
      u = new URL(v.map)
    } catch {
      return { error: 'The map link should start with https://' }
    }
    if (!/^https?:$/.test(u.protocol)) return { error: 'The map link should start with https://' }
  }
  const typed = clip(input.pin, 60)
  let pin = null
  if (typed) {
    pin = pinFrom(typed)
    if (!pin) return { error: 'Map pin should look like 9.0108, 38.7843' }
  } else if (v.map) {
    pin = await resolveLink(v.map).catch(() => null)
  }
  v.lat = pin?.lat ?? null
  v.lng = pin?.lng ?? null
  return { venue: v }
}

export function saveVenue(key, venue) {
  setSetting(`venue_${key}`, JSON.stringify(venue))
}
