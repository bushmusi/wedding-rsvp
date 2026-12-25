// ─────────────────────────────────────────────────────────────
//  WEDDING DETAILS — edit everything in this one file.
//  Values marked TODO are placeholders.
// ─────────────────────────────────────────────────────────────

export const config = {
  // Names (first names shown on the site)
  partner1: { en: 'Bini', am: 'ቢኒ' },
  partner2: { en: 'Nardi', am: 'ናርዲ' },
  initials: { en: 'B & N', am: 'ቢ & ና' },

  // ── The program, the places, and the three kinds of guest ──────────────
  // Times are what guests see. The couple gave Ethiopian clock times
  // (8–9, 9–11, 12–4 = 2–3 PM, 3–5 PM, 6–10 PM).
  program: {
    home: { en: { time: '2–3 PM', label: "At the Bride's Home" }, am: { time: '8–9\nከሰዓት', label: 'ሙሽሪት ቤት' } },
    church: { en: { time: '3–5 PM', label: 'Church Ceremony' }, am: { time: '9–11\nከሰዓት', label: 'የቤተ ክርስቲያን ሥነ ሥርዓት' } },
    dinner: { en: { time: '6–10 PM', label: 'Dinner Reception' }, am: { time: '12–4\nምሽት', label: 'የእራት ፕሮግራም' } },
    // TODO: confirm the lunch time (12–2 PM = 6–8 ሰዓት)
    lunch: { en: { time: '12–2 PM', label: 'Lunch' }, am: { time: '6–8\nቀን', label: 'የምሳ ግብዣ' } },
  },

  // Places shown in the Location section. The bride's home is listed by name only.
  // mapsLink: share link from the Google Maps app; lat/lng place the map. A venue
  // without lat/lng shows its name without a map.
  venues: {
    // TODO: the church's name and Google Maps link
    church: {
      label: { en: 'Church Ceremony', am: 'የቤተ ክርስቲያን ሥነ ሥርዓት' },
      name: { en: 'Church', am: 'ቤተ ክርስቲያን' },
      address: { en: 'Addis Ababa, Ethiopia', am: 'አዲስ አበባ፣ ኢትዮጵያ' },
      lat: null,
      lng: null,
      mapsLink: '',
    },
    reception: {
      label: { en: 'Dinner Reception', am: 'የእራት ፕሮግራም' },
      name: { en: '22, next to Yohannes Kitfo', am: '22፣ ዮሐንስ ክትፎ ጎን' },
      address: { en: 'Addis Ababa, Ethiopia', am: 'አዲስ አበባ፣ ኢትዮጵያ' },
      lat: 9.010805,
      lng: 38.78432,
      mapsLink: 'https://maps.app.goo.gl/EJa3rg41JxhF2Luh8?g_st=atm',
    },
    lunch: {
      label: { en: 'Lunch', am: 'የምሳ ግብዣ' },
      name: { en: 'Yohannes Kitfo', am: 'ዮሐንስ ክትፎ' },
      address: { en: '22, Addis Ababa, Ethiopia', am: '22፣ አዲስ አበባ፣ ኢትዮጵያ' },
      lat: 9.010805,
      lng: 38.78432,
      mapsLink: 'https://maps.app.goo.gl/EJa3rg41JxhF2Luh8?g_st=atm',
    },
  },

  // Each guest's personal link has one of these kinds (set in admin; guests can't see it).
  // The general link (no name) shows "full".
  guestKinds: {
    full: {
      label: { en: 'Full program', am: 'ሙሉ ፕሮግራም' },
      date: '2027-01-17T14:00:00', // Sunday, Tir 9, 2019 E.C. · starts at the bride's home
      durationHours: 8, // for "Add to calendar"
      program: ['home', 'church', 'dinner'],
      venues: ['church', 'reception'],
      photos: true, // show the "Share your photos" section
    },
    ceremony: {
      label: { en: "Bride's home + church", am: 'ሙሽሪት ቤት + ቤተ ክርስቲያን' },
      date: '2027-01-17T14:00:00',
      durationHours: 3,
      program: ['home', 'church'],
      venues: ['church'],
      photos: true,
    },
    lunch: {
      label: { en: 'Lunch · Jan 21', am: 'ምሳ · ጥር 13' },
      date: '2027-01-21T12:00:00', // Thursday, Tir 13, 2019 E.C.
      durationHours: 2,
      program: ['lunch'],
      venues: ['lunch'],
      photos: false,
    },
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

  // Background music. Starts when the envelope is opened; guests can pause it.
  // youtube: the video id (the part after watch?v=). The video must allow embedding.
  // Or use file: '/assets/song.mp3'. Set music: null for no music.
  music: {
    youtube: 'zu7T3JSSvO8', // Mehret Etefa, Rahel Alemayehu (Kingdom Sound)
    file: '',
  },
}

// ── Derived helpers (no need to edit) ─────────────────────────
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

export const KINDS = Object.keys(config.guestKinds)
export const DEFAULT_KIND = 'full'
export const kindOf = (k) => (KINDS.includes(k) ? k : DEFAULT_KIND)

const pad = (n) => String(n).padStart(2, '0')
const utc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
// Calendar files need \ , ; escaped in text values
const icsText = (v) => String(v).replace(/[\\,;]/g, (c) => `\\${c}`)

// over: places saved in Admin → Settings ({ church: {name_en, name_am, address_en, address_am, map, lat, lng} });
// empty fields keep the values above.
function venueOut(key, over) {
  const base = config.venues[key]
  const o = (over && over[key]) || {}
  const v = {
    ...base,
    name: { en: o.name_en || base.name.en, am: o.name_am || o.name_en || base.name.am },
    address: { en: o.address_en || base.address.en, am: o.address_am || o.address_en || base.address.am },
    ...(o.map || o.lat != null ? { mapsLink: o.map || '', lat: o.lat ?? null, lng: o.lng ?? null } : {}),
  }
  const hasPin = v.lat != null && v.lng != null
  return {
    key,
    ...v,
    mapsLink: v.mapsLink || (hasPin ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}` : ''),
    mapsEmbed: hasPin ? `https://www.google.com/maps?q=${v.lat},${v.lng}&ll=${v.lat},${v.lng}&z=17&output=embed` : '',
  }
}

const eventCache = new Map()
/** Everything that depends on the kind of guest: date, schedule, places, calendar. */
export function eventFor(kindKey, over) {
  const kind = kindOf(kindKey)
  const cacheKey = `${kind}|${over ? JSON.stringify(over) : ''}`
  if (eventCache.has(cacheKey)) return eventCache.get(cacheKey)
  const k = config.guestKinds[kind]
  const date = new Date(k.date)
  const eth = toEthiopian(date)
  const venues = k.venues.map((key) => venueOut(key, over))
  const end = new Date(date.getTime() + k.durationHours * 3600000)
  const title = `${config.partner1.en} & ${config.partner2.en} Wedding${kind === 'lunch' ? ' Lunch' : ''}`
  const place = venues.map((v) => `${v.name.en}, ${v.address.en}`).join(' / ')
  const details = venues.map((v) => v.mapsLink).filter(Boolean).join('\n')
  const ev = {
    kind,
    ...k,
    date,
    eth,
    dates: {
      enShort: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${String(date.getFullYear()).slice(2)}`,
      enDots: `${pad(date.getDate())} . ${pad(date.getMonth() + 1)} . ${date.getFullYear()}`,
      enLong: `${date.toLocaleDateString('en-US', { weekday: 'long' })}, ${date.toLocaleDateString('en-US', { month: 'long' })} ${pad(date.getDate())}/${date.getFullYear()}`,
      amShort: `${pad(eth.day)}/${pad(eth.month)}/${String(eth.year).slice(2)}`,
      amLong: `${AM_WEEKDAYS[date.getDay()]} ፣ ${ETH_MONTHS[eth.month - 1]} ${eth.day}/${eth.year}`,
    },
    schedule: { en: k.program.map((p) => config.program[p].en), am: k.program.map((p) => config.program[p].am) },
    venues,
    googleCalendarLink:
      `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}` +
      `&dates=${utc(date)}/${utc(end)}&location=${encodeURIComponent(place)}&details=${encodeURIComponent(details)}`,
    downloadIcs() {
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//EN', 'BEGIN:VEVENT',
        `UID:${utc(date)}-${kind}-wedding@invite`, `DTSTAMP:${utc(new Date())}`,
        `DTSTART:${utc(date)}`, `DTEND:${utc(end)}`,
        `SUMMARY:${icsText(title)}`, `LOCATION:${icsText(place)}`, `DESCRIPTION:${icsText(details)}`,
        'END:VEVENT', 'END:VCALENDAR',
      ].join('\r\n')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
      a.download = kind === 'lunch' ? 'wedding-lunch.ics' : 'wedding.ics'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    },
  }
  eventCache.set(cacheKey, ev)
  return ev
}

// The main wedding day (used by admin and anywhere without a guest)
const main = eventFor(DEFAULT_KIND)
export const weddingDate = main.date
export const ethDate = main.eth
export const dates = main.dates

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
