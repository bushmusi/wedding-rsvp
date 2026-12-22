// ─────────────────────────────────────────────────────────────
//  WEDDING DETAILS — edit everything in this one file.
//  Values marked TODO are placeholders.
// ─────────────────────────────────────────────────────────────

export const config = {
  // Names (first names shown on the site)
  partner1: { en: 'Bini', am: 'ቢኒ' },
  partner2: { en: 'Nardi', am: 'ናርዲ' },
  initials: { en: 'B & N', am: 'ቢ & ና' },

  // Wedding date & start time, local time. Drives the countdown and both calendars.
  // Sunday 17 January 2027 = Tir 9, 2019 E.C.; the day starts at the bride's home at 2 PM.
  weddingDate: '2027-01-17T14:00:00',

  // Schedule. The couple gave Ethiopian clock times (8–9, 9–11, 12–4), i.e. 2–3 PM, 3–5 PM, 6–10 PM.
  schedule: {
    en: [
      { time: '2–3 PM', label: "At the Bride's Home" },
      { time: '3–5 PM', label: 'Church Ceremony' },
      { time: '6–10 PM', label: 'Dinner Reception' },
    ],
    am: [
      { time: '8–9\nከሰዓት', label: 'ሙሽሪት ቤት' },
      { time: '9–11\nከሰዓት', label: 'የቤተ ክርስቲያን ሥነ ሥርዓት' },
      { time: '12–4\nምሽት', label: 'የእራት ፕሮግራም' },
    ],
  },

  // Venue
  venue: {
    name: { en: '22, next to Yohannes Kitfo', am: '22፣ ዮሐንስ ክትፎ ጎን' },
    address: { en: 'Addis Ababa, Ethiopia', am: 'አዲስ አበባ፣ ኢትዮጵያ' },
    lat: 9.010805,
    lng: 38.78432,
    // Share link from the Google Maps app; leave empty to build one from lat/lng
    mapsLink: 'https://maps.app.goo.gl/EJa3rg41JxhF2Luh8?g_st=atm',
  },

  // Telegram bot/channel for guests' photos. TODO: placeholder handle, replace with the real bot.
  telegramHandle: 'BiniNardiWeddingBot',

  // Who guests can call on the wedding day (shown in the FAQ). '' hides it.
  dayContact: { name: { en: 'Bisrat', am: 'ብስራት' }, phone: '0974456391' },

  // Website credit in the footer
  developer: { name: { en: 'Bushra Mustofa', am: 'ቡሽራ ሙስጠፋ' }, telegram: 'bushmusi' },

  // Footer contact ('' hides it)
  contactEmail: '',
  instagram: '',
  facebook: '',

  // Photos: web copies made by `npm run photos` from photos-original/ (see README)
  heroImage: '/assets/photos/couple/1k8a3234.jpg',
  countdownImage: '/assets/photos/couple/1k8a2985.jpg',
  // A string, or { src, fit: true } to show the whole photo without cropping
  gallery: [
    '/assets/photos/couple/1k8a2524.jpg',
    '/assets/photos/couple/1k8a2630.jpg',
    '/assets/photos/couple/1k8a2762.jpg',
    '/assets/photos/couple/1k8a3024.jpg',
    '/assets/photos/couple/1k8a3031.jpg',
    '/assets/photos/couple/1k8a2985.jpg',
    '/assets/photos/couple/1k8a3234.jpg',
  ],

  // Event length in hours, used for "Add to calendar"
  durationHours: 8,

  // Background music. Starts when the envelope is opened; guests can pause it.
  // youtube: the video id (the part after watch?v=). The video must allow embedding.
  // Or use file: '/assets/song.mp3'. Set music: null for no music.
  music: {
    youtube: 'zu7T3JSSvO8', // Mehret Etefa, Rahel Alemayehu (Kingdom Sound)
    file: '',
  },
}

// ── Derived helpers (no need to edit) ─────────────────────────
export const weddingDate = new Date(config.weddingDate)

const ETH_EPOCH = 1724221 // JDN of 1 Meskerem 1 (Amete Mihret)
function gregorianToJdn(y, m, d) {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}
const ethToJdn = (y, m, d) => ETH_EPOCH - 1 + 365 * (y - 1) + Math.floor(y / 4) + 30 * (m - 1) + d
export function toEthiopian(date) {
  const jdn = gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate())
  const year = Math.floor((4 * (jdn - ETH_EPOCH) + 1463) / 1461)
  const month = Math.floor((jdn - ethToJdn(year, 1, 1)) / 30) + 1
  const day = jdn - ethToJdn(year, month, 1) + 1
  return { year, month, day }
}

export const ETH_MONTHS = ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜን']
export const AM_WEEKDAYS = ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ']
export const AM_WEEKDAYS_SHORT = ['እሁድ', 'ሰኞ', 'ማክሰ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ']

export const ethDate = toEthiopian(weddingDate)
const pad = (n) => String(n).padStart(2, '0')

export const dates = {
  enShort: `${pad(weddingDate.getDate())}/${pad(weddingDate.getMonth() + 1)}/${String(weddingDate.getFullYear()).slice(2)}`,
  enDots: `${pad(weddingDate.getDate())} . ${pad(weddingDate.getMonth() + 1)} . ${weddingDate.getFullYear()}`,
  enLong: `${weddingDate.toLocaleDateString('en-US', { weekday: 'long' })}, ${weddingDate.toLocaleDateString('en-US', { month: 'long' })} ${pad(weddingDate.getDate())}/${weddingDate.getFullYear()}`,
  amShort: `${pad(ethDate.day)}/${pad(ethDate.month)}/${String(ethDate.year).slice(2)}`,
  amLong: `${AM_WEEKDAYS[weddingDate.getDay()]} ፣ ${ETH_MONTHS[ethDate.month - 1]} ${ethDate.day}/${ethDate.year}`,
}

export const mapsLink =
  config.venue.mapsLink || `https://www.google.com/maps/search/?api=1&query=${config.venue.lat},${config.venue.lng}`
export const mapsEmbed = `https://www.google.com/maps?q=${config.venue.lat},${config.venue.lng}&ll=${config.venue.lat},${config.venue.lng}&z=17&output=embed`

// "Add to calendar" links
const end = new Date(weddingDate.getTime() + config.durationHours * 3600000)
const utc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const calTitle = `${config.partner1.en} & ${config.partner2.en} Wedding`
const calPlace = `${config.venue.name.en}, ${config.venue.address.en}`
export const googleCalendarLink =
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(calTitle)}` +
  `&dates=${utc(weddingDate)}/${utc(end)}&location=${encodeURIComponent(calPlace)}&details=${encodeURIComponent(mapsLink)}`
// Calendar files need \ , ; escaped in text values
const icsText = (v) => String(v).replace(/[\\,;]/g, (c) => `\\${c}`)
export function downloadIcs() {
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//EN', 'BEGIN:VEVENT',
    `UID:${utc(weddingDate)}-wedding@invite`, `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(weddingDate)}`, `DTEND:${utc(end)}`,
    `SUMMARY:${icsText(calTitle)}`, `LOCATION:${icsText(calPlace)}`, `DESCRIPTION:${icsText(mapsLink)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = 'wedding.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Format a YYYY-MM-DD date for guests: Gregorian in English, Ethiopian in Amharic. */
export function formatDay(ymd, lang) {
  if (!ymd) return ''
  const d = new Date(`${ymd}T12:00:00`)
  if (isNaN(d.getTime())) return ymd
  if (lang === 'am') {
    const e = toEthiopian(d)
    return `${ETH_MONTHS[e.month - 1]} ${e.day}, ${e.year}`
  }
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}
