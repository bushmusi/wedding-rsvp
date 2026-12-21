// Readable personal-link slugs, e.g. "Abebe & Family" → "abebe-and-family", "ዳዊት ተስፋዬ" → "dawit-tesfaye".

// Ge'ez (Amharic) syllables: each consonant row has 8 forms in a fixed vowel order.
const ROWS = {
  0x1200: 'h', 0x1208: 'l', 0x1210: 'h', 0x1218: 'm', 0x1220: 's', 0x1228: 'r', 0x1230: 's', 0x1238: 'sh',
  0x1240: 'q', 0x1248: 'qw', 0x1250: 'q', 0x1260: 'b', 0x1268: 'v', 0x1270: 't', 0x1278: 'ch', 0x1280: 'h',
  0x1288: 'hw', 0x1290: 'n', 0x1298: 'ny', 0x12a0: '', 0x12a8: 'k', 0x12b0: 'kw', 0x12b8: 'h', 0x12c8: 'w',
  0x12d0: '', 0x12d8: 'z', 0x12e0: 'zh', 0x12e8: 'y', 0x12f0: 'd', 0x1300: 'j', 0x1308: 'g', 0x1310: 'gw',
  0x1320: 't', 0x1328: 'ch', 0x1330: 'p', 0x1338: 'ts', 0x1340: 'ts', 0x1348: 'f', 0x1350: 'p',
}
const VOWELS = ['e', 'u', 'i', 'a', 'e', '', 'o', 'wa']

function transliterate(text) {
  let out = ''
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    if (cp >= 0x1200 && cp <= 0x137f) {
      const row = cp - ((cp - 0x1200) % 8)
      const order = (cp - 0x1200) % 8
      if (row in ROWS) {
        const c = ROWS[row]
        // አ/ዐ are vowel carriers: first form reads "a" (አበበ → abebe)
        out += c === '' ? (order === 0 ? 'a' : VOWELS[order] || 'e') : c + (c.endsWith('w') && order === 7 ? 'a' : VOWELS[order])
      } else out += ' ' // punctuation like ፣ ።
    } else out += ch
  }
  return out
}

export const RESERVED = new Set(['admin', 'api', 'assets', 'index', 'static', 'favicon', 'robots'])
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function slugify(name) {
  return transliterate(String(name || ''))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // é → e
    .toLowerCase()
    .replace(/&|\+/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
}

/** A slug for `name` that `taken(slug)` says is free: name, name-2, name-3… */
export function uniqueSlug(name, taken) {
  let base = slugify(name)
  if (base.length < 2 || RESERVED.has(base)) base = base ? `guest-${base}` : 'guest'
  if (!taken(base)) return base
  for (let i = 2; ; i++) if (!taken(`${base}-${i}`)) return `${base}-${i}`
}
