// Minimal Telegram Bot API client + long-polling bot (photos only).
// Env: TELEGRAM_BOT_TOKEN (from @BotFather), TELEGRAM_CHAT_ID (where photos are delivered).
import fs from 'node:fs'
import { config } from '../src/config.js'

const API = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, '')
const TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const CHAT = process.env.TELEGRAM_CHAT_ID || ''

export const telegram = {
  hasToken: !!TOKEN,
  chatId: CHAT,
  ready: () => !!(TOKEN && CHAT),
  username: '', // filled by getMe at startup
  lastError: '',
}

export class TelegramError extends Error {
  constructor(message, { retryAfter, status } = {}) {
    super(message)
    this.retryAfter = retryAfter
    this.status = status
  }
}

export async function tg(method, body, { signal } = {}) {
  if (!TOKEN) throw new TelegramError('TELEGRAM_BOT_TOKEN is not set')
  const isForm = body instanceof FormData
  const res = await fetch(`${API}/bot${TOKEN}/${method}`, {
    method: 'POST',
    signal,
    ...(isForm ? { body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }),
  })
  const data = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))
  if (!data.ok) throw new TelegramError(data.description || `Telegram error ${res.status}`, { retryAfter: data.parameters?.retry_after, status: data.error_code })
  return data.result
}

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** Send image files to the couple's chat as documents (original quality), max 10 per call. */
export async function sendImageFiles(files, caption) {
  if (!telegram.ready()) throw new TelegramError('Telegram is not configured')
  const form = new FormData()
  form.append('chat_id', CHAT)
  const cap = clip(caption || '', 1000)
  if (files.length === 1) {
    form.append('document', await fs.openAsBlob(files[0].path), files[0].name)
    if (cap) form.append('caption', cap)
    return tg('sendDocument', form)
  }
  const media = files.map((f, i) => ({ type: 'document', media: `attach://f${i}`, ...(i === files.length - 1 && cap ? { caption: cap } : {}) }))
  form.append('media', JSON.stringify(media))
  for (const [i, f] of files.entries()) form.append(`f${i}`, await fs.openAsBlob(f.path), f.name)
  return tg('sendMediaGroup', form)
}

export const sendText = (text, chatId = CHAT) => tg('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true })

// ── the bot: guests may also send photos straight to it ──────
const COUPLE_EN = `${config.partner1.en} & ${config.partner2.en}`
const COUPLE_AM = `${config.partner1.am} እና ${config.partner2.am}`
const WELCOME =
  `💍 Welcome! Send your photos from the wedding here. They go straight to ${COUPLE_EN}. Photos only, please. You can send many at once.\n\n` +
  `💍 እንኳን ደህና መጡ! የሰርጉን ፎቶዎች እዚህ ይላኩ፤ በቀጥታ ለ${COUPLE_AM} ይደርሳሉ። እባክዎ ፎቶ ብቻ ይላኩ፤ ብዙ ፎቶዎችን በአንድ ጊዜ መላክ ይችላሉ።`
const ONLY_PHOTOS = '📷 Photos only, please. / እባክዎ ፎቶ ብቻ ይላኩ።'
const THANKS = '🙏 Thank you! Your photos were delivered to the couple. / እናመሰግናለን! ፎቶዎችዎ ለሙሽሮቹ ደርሰዋል።'
const NOT_READY = '⏳ Photo sharing is not set up yet. Please try again later. / የፎቶ መላኪያው ገና አልተዘጋጀም።'

const thankedGroups = new Map() // media_group_id -> time, so we thank once per album

async function handleMessage(m, onPhoto) {
  const chatId = m.chat.id
  const text = (m.text || '').trim()
  if (/^\/chatid\b/i.test(text)) return sendText(`Chat ID: ${chatId}\nPut this in .env as TELEGRAM_CHAT_ID=${chatId}`, chatId)
  if (String(chatId) === String(CHAT)) return // ignore chatter in the couple's own chat
  if (m.chat.type !== 'private') return
  if (/^\/start\b/i.test(text)) return sendText(WELCOME, chatId)

  const isImageDoc = m.document && /^image\//.test(m.document.mime_type || '')
  if (!m.photo && !isImageDoc) return sendText(ONLY_PHOTOS, chatId)
  if (!telegram.ready()) return sendText(NOT_READY, chatId)

  const who = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || 'A guest'
  const handle = m.from?.username ? ` (@${m.from.username})` : ''
  await tg('copyMessage', { chat_id: CHAT, from_chat_id: chatId, message_id: m.message_id, caption: clip(`📸 From ${who}${handle} via the bot${m.caption ? `\n\n“${m.caption}”` : ''}`, 1000) })
  onPhoto?.()

  const g = m.media_group_id
  if (g) {
    if (thankedGroups.has(g)) return
    thankedGroups.set(g, Date.now())
    for (const [k, t] of thankedGroups) if (Date.now() - t > 3600_000) thankedGroups.delete(k)
  }
  return sendText(THANKS, chatId)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Long-poll for messages. Works behind NAT (no public URL or webhook needed). */
export async function startBot({ onPhoto } = {}) {
  if (!TOKEN) {
    console.log('ℹ️  Telegram: no TELEGRAM_BOT_TOKEN, so the bot and photo delivery are off')
    return
  }
  try {
    const me = await tg('getMe')
    telegram.username = me.username
    await tg('deleteWebhook', { drop_pending_updates: false })
    console.log(`🤖 Telegram bot @${me.username} running${CHAT ? '' : ' (send /chatid to the bot, then set TELEGRAM_CHAT_ID in .env)'}`)
  } catch (e) {
    telegram.lastError = e.message
    console.error('Telegram: could not start bot:', e.message)
    return
  }
  let offset = 0
  for (;;) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] })
      telegram.lastError = ''
      for (const u of updates) {
        offset = u.update_id + 1
        if (u.message) handleMessage(u.message, onPhoto).catch((e) => console.error('Telegram bot:', e.message))
      }
    } catch (e) {
      telegram.lastError = e.message
      // 409 = another copy of the bot is polling (e.g. dev + production at once)
      await sleep(e.status === 409 ? 15000 : (e.retryAfter || 5) * 1000)
    }
  }
}
