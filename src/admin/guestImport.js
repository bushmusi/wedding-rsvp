// Read a guest list from Excel / CSV / pasted text, then validate every row before import.

export const MAX_ROWS = 1000
export const COLUMNS = ['name', 'phone', 'seats', 'side', 'lang', 'notes']
export const COLUMN_LABELS = { name: 'Name', phone: 'Phone', seats: 'Seats', side: 'Side', lang: 'Language', notes: 'Notes' }

// Header names we recognise (English + Amharic), compared lower-case without spaces/punctuation
const HEADER_ALIASES = {
  name: ['name', 'fullname', 'guest', 'guestname', 'guests name', 'invitee', 'invitationname', 'ስም', 'ሙሉስም', 'የእንግዳስም'],
  phone: ['phone', 'phonenumber', 'mobile', 'mobilenumber', 'tel', 'telephone', 'cell', 'ስልክ', 'ስልክቁጥር'],
  seats: ['seats', 'seat', 'guests', 'maxguests', 'numberofguests', 'people', 'count', 'pax', 'ብዛት', 'ቦታ', 'የእንግዶችብዛት'],
  side: ['side', 'family', 'guestof', 'ወገን'],
  lang: ['language', 'lang', 'messagelanguage', 'ቋንቋ'],
  notes: ['notes', 'note', 'comment', 'comments', 'remark', 'ማስታወሻ'],
}
const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s_.'’()-]/g, '')

const SIDE_VALUES = {
  groom: ['groom', 'grooms', 'groomside', 'groomsside', 'g', 'ሙሽራ', 'የሙሽራ', 'ሙሽራው', 'የሙሽራው', 'የሙሽራውወገን'],
  bride: ['bride', 'brides', 'brideside', 'bridesside', 'b', 'ሙሽሪት', 'የሙሽሪት', 'ሙሽራዋ', 'የሙሽሪትወገን'],
  both: ['both', 'bothsides', 'ሁለቱም', 'የሁለቱም'],
}
const LANG_VALUES = {
  am: ['am', 'amh', 'amharic', 'አማርኛ'],
  en: ['en', 'eng', 'english', 'እንግሊዝኛ'],
}
const lookup = (table, v) => Object.keys(table).find((k) => table[k].includes(norm(v)))

/** Ethiopian mobile → 09XXXXXXXX. Also fixes Excel dropping the leading 0 (911223344). */
export function normalizePhone(raw) {
  const original = String(raw ?? '').trim()
  if (!original) return { phone: '' }
  const compact = original.replace(/[\s().-]/g, '')
  const digits = compact.replace(/^\+/, '').replace(/^00/, '')
  if (!/^\d+$/.test(digits)) return { error: `“${original}” is not a phone number` }
  let m
  if ((m = digits.match(/^251([79]\d{8})$/))) return { phone: `0${m[1]}` }
  if ((m = digits.match(/^0([79]\d{8})$/))) return { phone: `0${m[1]}` }
  if ((m = digits.match(/^([79]\d{8})$/))) return { phone: `0${m[1]}` }
  if (compact.startsWith('+') || compact.startsWith('00')) {
    if (digits.length >= 8 && digits.length <= 15) return { phone: `+${digits}`, warning: 'Not an Ethiopian number. WhatsApp links will use it as is' }
  }
  return { error: `“${original}” is not a valid phone number (use 09…, 07… or +251…)` }
}

function cellText(v) {
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim()
}

/** CSV/TSV/pasted text → rows of cells (handles quotes and Excel's ; separator). */
export function parseDelimited(text) {
  // Each line picks its own separator, so a pasted mix of tab- and comma-separated lines still works
  const sepFor = (i) => {
    const end = text.indexOf('\n', i)
    const line = text.slice(i, end < 0 ? undefined : end)
    const counts = { '\t': line.split('\t').length, ';': line.split(';').length, ',': line.split(',').length }
    return Object.keys(counts).sort((x, y) => counts[y] - counts[x])[0]
  }
  let sep = sepFor(0)
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === sep) row.push(cell), (cell = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell), rows.push(row), (row = []), (cell = '')
      sep = sepFor(i + 1)
    } else cell += c
  }
  if (cell !== '' || row.length) row.push(cell), rows.push(row)
  return rows
}

/** Read an uploaded file into rows of cells. */
export async function readGuestFile(file) {
  const name = file.name.toLowerCase()
  if (file.size > 5 * 1024 * 1024) throw new Error('That file is larger than 5 MB. Is it the right file?')
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported. In Excel choose File → Save As → Excel Workbook (.xlsx), then try again.')
  if (name.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    try {
      return await readSheet(file)
    } catch {
      throw new Error('Could not read this Excel file. Make sure it is a normal .xlsx workbook.')
    }
  }
  if (/\.(csv|tsv|txt)$/.test(name)) {
    let text = await file.text()
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
    return parseDelimited(text)
  }
  throw new Error('Please choose an Excel (.xlsx) or CSV file.')
}

/** Work out which column is which from the header row, or fall back to the template order. */
function mapColumns(rows) {
  const header = (rows[0] || []).map(norm)
  const map = {}
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    const idx = header.findIndex((h) => h && aliases.map(norm).includes(h))
    if (idx >= 0) map[key] = idx
  }
  if (map.name !== undefined) return { map, hasHeader: true }
  return { map: Object.fromEntries(COLUMNS.map((k, i) => [k, i])), hasHeader: false }
}

/**
 * Validate every row. Returns { rows, summary, hasHeader } where each row is
 * { line, data: {name, phone, max_guests, side, lang, notes}, errors[], warnings[], duplicate }.
 */
export function validateGuests(rawRows, existing = []) {
  const { map, hasHeader } = mapColumns(rawRows)
  const body = rawRows.slice(hasHeader ? 1 : 0)
  const existingByPhone = new Map(existing.filter((i) => i.phone).map((i) => [normalizePhone(i.phone).phone || i.phone, i]))
  const existingByName = new Map(existing.map((i) => [i.name.trim().toLowerCase(), i]))
  const seenPhone = new Map()
  const seenName = new Map()
  const rows = []

  body.forEach((cells, i) => {
    const line = i + (hasHeader ? 2 : 1) // spreadsheet row number
    const get = (k) => (map[k] === undefined ? '' : cellText(cells[map[k]]))
    if (COLUMNS.every((k) => !get(k))) return // skip blank lines
    const errors = []
    const warnings = []

    const name = get('name').replace(/\s+/g, ' ')
    if (!name) errors.push('Name is missing')
    else if (name.length < 2) errors.push('Name is too short')
    else if (name.length > 120) errors.push('Name is longer than 120 characters')

    const p = normalizePhone(get('phone'))
    if (p.error) errors.push(p.error)
    if (p.warning) warnings.push(p.warning)

    let seats = 2
    const seatsRaw = get('seats')
    if (seatsRaw === '') warnings.push('No seats given, using 2')
    else if (!/^\d+(\.0+)?$/.test(seatsRaw)) errors.push(`Seats “${seatsRaw}” must be a whole number`)
    else if ((seats = parseInt(seatsRaw, 10)) < 1 || seats > 20) errors.push('Seats must be between 1 and 20')

    const sideRaw = get('side')
    const side = sideRaw ? lookup(SIDE_VALUES, sideRaw) : ''
    if (side === undefined) errors.push(`Side “${sideRaw}” should be Groom, Bride or Both`)

    const langRaw = get('lang')
    const lang = langRaw ? lookup(LANG_VALUES, langRaw) : 'am'
    if (lang === undefined) errors.push(`Language “${langRaw}” should be Amharic or English`)

    let notes = get('notes')
    if (notes.length > 500) (notes = notes.slice(0, 500)), warnings.push('Notes cut to 500 characters')

    // Duplicates inside the file and against the current guest list
    let duplicate = false
    const key = name.toLowerCase()
    if (p.phone && seenPhone.has(p.phone)) (duplicate = true), warnings.push(`Same phone as row ${seenPhone.get(p.phone)}`)
    else if (key && seenName.has(key)) (duplicate = true), warnings.push(`Same name as row ${seenName.get(key)}`)
    const ex = (p.phone && existingByPhone.get(p.phone)) || (key && existingByName.get(key))
    if (ex) (duplicate = true), warnings.push(`Already on your guest list as “${ex.name}”`)
    if (p.phone && !seenPhone.has(p.phone)) seenPhone.set(p.phone, line)
    if (key && !seenName.has(key)) seenName.set(key, line)

    rows.push({ line, data: { name, phone: p.phone || '', max_guests: seats, side: side || '', lang: lang || 'am', notes }, errors, warnings, duplicate })
  })

  const summary = {
    total: rows.length,
    errors: rows.filter((r) => r.errors.length).length,
    duplicates: rows.filter((r) => !r.errors.length && r.duplicate).length,
    warnings: rows.filter((r) => !r.errors.length && r.warnings.length).length,
    tooMany: rows.length > MAX_ROWS,
  }
  return { rows, summary, hasHeader }
}

/** Download an Excel template with example rows. */
export async function downloadTemplate() {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const head = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#D6E5DE' })
  const data = [
    ['Name', 'Phone', 'Seats', 'Side', 'Language', 'Notes'].map(head),
    ['Abebe Kebede & Family', '0911223344', 4, 'Groom', 'Amharic', 'Uncle'],
    ['ትዕግስት ኃይሉ', '0922334455', 2, 'Bride', 'Amharic', ''],
    ['John Smith', '+14155550123', 1, 'Both', 'English', 'Colleague'],
  ]
  await writeExcelFile(data, { columns: [{ width: 28 }, { width: 16 }, { width: 8 }, { width: 10 }, { width: 12 }, { width: 24 }] }).toFile('guest-list-template.xlsx')
}
