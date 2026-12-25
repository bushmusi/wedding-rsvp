// SQLite storage using Node's built-in driver (no native modules to compile).
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { uniqueSlug } from './slug.js'

export const DATA_DIR = process.env.DATA_DIR || path.resolve('data')
export const VOICE_DIR = path.join(DATA_DIR, 'voice')
fs.mkdirSync(VOICE_DIR, { recursive: true })

export const db = new DatabaseSync(path.join(DATA_DIR, 'wedding.db'))
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS invites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    side TEXT NOT NULL DEFAULT '',          -- no longer used
    max_guests INTEGER NOT NULL DEFAULT 2,  -- no longer used
    lang TEXT NOT NULL DEFAULT 'am',        -- language of the share message
    notes TEXT NOT NULL DEFAULT '',
    opened_at TEXT,
    open_count INTEGER NOT NULL DEFAULT 0,
    reminded_count INTEGER NOT NULL DEFAULT 0,
    last_reminded_at TEXT,
    shared_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invite_id INTEGER UNIQUE REFERENCES invites(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    attending INTEGER NOT NULL,             -- 1 yes, 0 no
    guests INTEGER NOT NULL DEFAULT 0,
    side TEXT NOT NULL DEFAULT '',          -- no longer used
    dietary TEXT NOT NULL DEFAULT 'none',   -- no longer used
    dietary_note TEXT NOT NULL DEFAULT '',  -- no longer used
    transport INTEGER NOT NULL DEFAULT 0,   -- no longer used
    message TEXT NOT NULL DEFAULT '',
    message_hidden INTEGER NOT NULL DEFAULT 0,
    voice_file TEXT,
    voice_mime TEXT,
    lang TEXT NOT NULL DEFAULT 'en',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS responses_phone ON responses(phone);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`)

const DEFAULT_SETTINGS = {
  rsvp_deadline: '2027-01-07', // last day guests can reply (inclusive)
  rsvp_open: '1', // manual switch
  allow_open_rsvp: '1', // allow RSVPs from people without a personal link
}
const insertDefault = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insertDefault.run(k, v)

export function getSettings() {
  const out = {}
  for (const row of db.prepare('SELECT key, value FROM settings').all()) out[row.key] = row.value
  return out
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value))
}

// Readable personal links: /abebe-kebede (made unique with -2, -3… when names repeat)
export const codeTaken = (code, exceptId = 0) => !!db.prepare('SELECT 1 FROM invites WHERE code = ? AND id <> ?').get(code, exceptId)
export const newCode = (name) => uniqueSlug(name, (c) => codeTaken(c))

// One-time upgrade: replace old random codes (e.g. "d35nu3") with readable ones
if (getSettings().readable_links !== '1') {
  const rows = db.prepare('SELECT id, name, code FROM invites ORDER BY id').all()
  const upd = db.prepare('UPDATE invites SET code = ? WHERE id = ?')
  for (const r of rows) upd.run(uniqueSlug(r.name, (c) => c !== r.code && codeTaken(c, r.id)), r.id)
  setSetting('readable_links', '1')
}

// Guest kinds (full program / bride's home + church / lunch): stored per invitation, private to admin
if (!db.prepare('PRAGMA table_info(invites)').all().some((c) => c.name === 'kind')) {
  db.exec("ALTER TABLE invites ADD COLUMN kind TEXT NOT NULL DEFAULT 'full'")
}

// One-time upgrade: seats, side, dietary and transport were removed. Each reply is now
// a simple yes/no, so existing "yes" replies count as 1. (The old columns stay unused.)
if (getSettings().simple_rsvp !== '1') {
  db.exec('UPDATE responses SET guests = attending')
  db.prepare("DELETE FROM settings WHERE key = 'open_rsvp_max_guests'").run()
  setSetting('simple_rsvp', '1')
}

/** True if RSVPs are currently accepted (manual switch + deadline, Addis Ababa time). */
export function rsvpIsOpen(settings = getSettings()) {
  if (settings.rsvp_open !== '1') return false
  if (!settings.rsvp_deadline) return true
  const end = new Date(`${settings.rsvp_deadline}T23:59:59+03:00`)
  return Date.now() <= end.getTime()
}
