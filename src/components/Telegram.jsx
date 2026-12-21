import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'
import { useGuest } from '../guest'
import TornEdge from './TornEdge'

const IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|avif)$/i
const isImage = (f) => (f.type ? f.type.startsWith('image/') : IMAGE_EXT.test(f.name)) && !/svg|gif/i.test(f.type)
const fmtMB = (b) => `${(b / 1048576).toFixed(1)} MB`

async function postJson(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.message || 'Upload failed'), { code: data.code })
  return data
}

/** Upload one file as the raw request body, reporting progress (0–1). */
function uploadFile(batch, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/photos/${batch}/file`)
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      let data = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {}
      xhr.status < 300 ? resolve(data) : reject(new Error(data.message || `Upload failed (${xhr.status})`))
    }
    xhr.onerror = () => reject(new Error('Network error'))
    xhr.send(file)
  })
}

const TelegramIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
)

function Uploader({ limits }) {
  const { t } = useTranslation()
  const { code, invite } = useGuest()
  const inputRef = useRef(null)
  const [items, setItems] = useState([]) // {id, file, url, progress, state: 'ready'|'uploading'|'done'|'error'}
  const [notices, setNotices] = useState([])
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [phase, setPhase] = useState('pick') // pick | sending | done
  const [sentCount, setSentCount] = useState(0)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const maxBytes = limits.fileMB * 1048576

  useEffect(() => {
    if (invite?.name && !name) setName(invite.name)
  }, [invite]) // eslint-disable-line react-hooks/exhaustive-deps
  // Free preview memory when items go away
  useEffect(() => () => items.forEach((it) => URL.revokeObjectURL(it.url)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = (list) => {
    const msgs = []
    const next = [...items]
    for (const file of Array.from(list || [])) {
      if (!isImage(file)) msgs.push(t('telegram.notImage', { name: file.name }))
      else if (file.size > maxBytes) msgs.push(t('telegram.tooBig', { name: file.name, mb: limits.fileMB }))
      else if (next.some((x) => x.file.name === file.name && x.file.size === file.size)) continue
      else if (next.length >= limits.files) {
        msgs.push(t('telegram.tooMany', { files: limits.files }))
        break
      } else next.push({ id: `${file.name}-${file.size}-${Math.random()}`, file, url: URL.createObjectURL(file), progress: 0, state: 'ready' })
    }
    setItems(next)
    setNotices(msgs)
    setError('')
  }
  const removeItem = (id) =>
    setItems((xs) => {
      const it = xs.find((x) => x.id === id)
      if (it) URL.revokeObjectURL(it.url)
      return xs.filter((x) => x.id !== id)
    })
  const patch = (id, p) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const send = async () => {
    if (!items.length) return
    setPhase('sending')
    setError('')
    setNotices([])
    try {
      const { batch } = await postJson('/api/photos/start')
      let ok = 0
      let failed = 0
      // Two uploads at a time: quicker on mobile data without saturating it
      const queue = items.filter((x) => x.state !== 'done')
      const worker = async () => {
        for (let it = queue.shift(); it; it = queue.shift()) {
          patch(it.id, { state: 'uploading', progress: 0 })
          try {
            await uploadFile(batch, it.file, (p) => patch(it.id, { progress: p }))
            patch(it.id, { state: 'done', progress: 1 })
            ok++
          } catch {
            patch(it.id, { state: 'error' })
            failed++
          }
        }
      }
      await Promise.all([worker(), worker()])
      if (!ok) throw new Error(t('telegram.error'))
      await postJson(`/api/photos/${batch}/finish`, { name, message: note, code: code || undefined })
      setSentCount(ok)
      if (failed) setNotices([t('telegram.failedSome', { count: failed })])
      setPhase('done')
    } catch (e) {
      setError(e.code === 'not_configured' ? t('telegram.soon') : e.message || t('telegram.error'))
      setPhase('pick')
    }
  }

  const reset = () => {
    items.forEach((it) => URL.revokeObjectURL(it.url))
    setItems([])
    setNote('')
    setNotices([])
    setPhase('pick')
  }

  const done = items.filter((x) => x.state === 'done').length
  const totalBytes = items.reduce((s, x) => s + x.file.size, 0)
  const overall = items.length ? items.reduce((s, x) => s + x.progress * x.file.size, 0) / Math.max(1, totalBytes) : 0

  if (phase === 'done') {
    return (
      <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-2xl bg-emerald-900 px-6 py-9 text-center text-ivory shadow-xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-goldLight text-2xl text-emerald-900">✓</div>
        <p className="font-script text-3xl text-goldLight">{t('telegram.successTitle')}</p>
        <p role="status" className="mt-2 font-body text-ivory/85">
          {t('telegram.success', { count: sentCount })}
        </p>
        {notices.map((n) => (
          <p key={n} className="mt-2 font-body text-sm text-amber-200">
            {n}
          </p>
        ))}
        <button type="button" onClick={reset} className="mt-6 rounded-full border border-goldLight/60 px-6 py-2.5 font-display text-sm tracking-wide text-goldLight hover:bg-goldLight hover:text-emerald-900">
          {t('telegram.again')}
        </button>
      </motion.div>
    )
  }

  const sending = phase === 'sending'
  return (
    <div className="rounded-2xl border border-gold/30 bg-white p-4 text-left shadow-xl sm:p-6">
      <input ref={inputRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setDragging(true))}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => (e.preventDefault(), setDragging(false), addFiles(e.dataTransfer.files))}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${dragging ? 'border-gold bg-emerald-50' : 'border-gold/35 hover:border-gold/70 hover:bg-emerald-50/50'}`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-900 text-goldLight" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </span>
          <span className="font-display text-lg text-emerald-900">{t('telegram.choose')}</span>
          <span className="hidden font-body text-sm text-ink/55 sm:block">{t('telegram.dropHint')}</span>
          <span className="font-body text-xs text-ink/45">{t('telegram.limits', { files: limits.files, mb: limits.fileMB })}</span>
        </button>
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), !sending && addFiles(e.dataTransfer.files))}>
            <AnimatePresence initial={false}>
              {items.map((it) => (
                <motion.li key={it.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="relative aspect-square overflow-hidden rounded-lg bg-emerald-50">
                  {/* Shown behind the preview; visible for formats the browser can't preview (e.g. HEIC) */}
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-gold/40" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2" /><circle cx="12" cy="13" r="3.5" /><path d="M8 6l1.5-2h5L16 6" /></svg>
                  </span>
                  <img src={it.url} alt="" className="relative h-full w-full object-cover" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                  {it.state === 'uploading' && (
                    <span className="absolute inset-x-1.5 bottom-1.5 h-1.5 overflow-hidden rounded-full bg-white/70">
                      <span className="block h-full bg-gold transition-[width]" style={{ width: `${Math.round(it.progress * 100)}%` }} />
                    </span>
                  )}
                  {it.state === 'done' && <span className="absolute inset-0 flex items-center justify-center bg-emerald-900/45 text-2xl text-white">✓</span>}
                  {it.state === 'error' && <span className="absolute inset-0 flex items-center justify-center bg-red-900/50 text-2xl text-white">!</span>}
                  {!sending && (
                    <button type="button" onClick={() => removeItem(it.id)} aria-label={`${t('telegram.remove')} ${it.file.name}`} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-sm text-white hover:bg-black/75">
                      ×
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
            {!sending && items.length < limits.files && (
              <li>
                <button type="button" onClick={() => inputRef.current?.click()} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gold/40 text-gold hover:border-gold hover:bg-emerald-50">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  <span className="font-body text-xs">{t('telegram.addMore')}</span>
                </button>
              </li>
            )}
          </ul>
          <p className="mt-2 font-body text-xs text-ink/50">
            {items.length} / {limits.files} · {fmtMB(totalBytes)}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('telegram.yourName')} aria-label={t('telegram.yourName')} maxLength={80} disabled={sending} className="w-full rounded-md border border-gold/50 bg-white px-3 py-2.5 font-body text-base text-ink outline-none focus:border-gold focus:ring-1 focus:ring-gold" />
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('telegram.note')} aria-label={t('telegram.note')} maxLength={500} disabled={sending} className="w-full rounded-md border border-gold/50 bg-white px-3 py-2.5 font-body text-base text-ink outline-none focus:border-gold focus:ring-1 focus:ring-gold" />
          </div>

          <button type="button" onClick={send} disabled={sending || !items.length} className="relative mt-4 w-full overflow-hidden rounded-full bg-gold px-6 py-3 font-display text-base tracking-wide text-white shadow-md transition-colors hover:bg-emerald-800 disabled:cursor-wait">
            {sending && <span className="absolute inset-y-0 left-0 bg-emerald-950/40 transition-[width]" style={{ width: `${Math.round(overall * 100)}%` }} aria-hidden="true" />}
            <span className="relative">{sending ? t('telegram.sending', { done, total: items.length }) : t('telegram.send', { count: items.length })}</span>
          </button>
        </>
      )}

      {[...notices, error].filter(Boolean).map((n) => (
        <p key={n} role="alert" className="mt-3 rounded-md bg-amber-50 px-3 py-2 font-body text-sm text-amber-900">
          {n}
        </p>
      ))}
    </div>
  )
}

export default function Telegram() {
  const { t } = useTranslation()
  const { settings } = useGuest()
  const bot = settings?.telegramBot || config.telegramHandle
  const uploads = settings?.photoUpload
  const limits = settings?.photoLimits || { files: 30, fileMB: 20 }
  const showUploader = uploads || import.meta.env.DEV
  if (!showUploader && !bot) return null

  return (
    <section id="telegram" className="relative bg-[#FBF8F3] px-4 pb-24 pt-20 text-center sm:px-6 sm:pb-28 sm:pt-24">
      <div className="relative z-[40] mx-auto w-full max-w-xl">
        <motion.div initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.6 }} className="mb-4 flex justify-center">
          <svg viewBox="0 0 24 24" className="h-12 w-12 text-gold sm:h-16 sm:w-16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
          </svg>
        </motion.div>
        <motion.h2 initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: 0.7 }} className="mb-4 font-script text-3xl text-gold sm:text-4xl lg:text-5xl">
          {t('telegram.title')}
        </motion.h2>
        <p className="mx-auto mb-6 max-w-md font-body text-base leading-relaxed text-ink/80 sm:mb-8 sm:text-lg">{t('telegram.request')}</p>

        {showUploader && (
          <>
            {!uploads && <p className="mb-3 rounded-md border border-dashed border-amber-400 bg-amber-50 px-3 py-2 text-left font-sans text-xs text-amber-900">{t('telegram.devNote')}</p>}
            <Uploader limits={limits} />
          </>
        )}

        {bot && (
          <p className="mt-6 font-body text-sm text-ink/70">
            {t('telegram.orBot')}{' '}
            <a href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-[#2A7FBF] hover:underline">
              <TelegramIcon className="h-4 w-4" />@{bot}
            </a>
          </p>
        )}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 right-0 z-[48] translate-y-[95%]">
        <TornEdge color="#FBF8F3" inset={false} shadow={false} />
      </div>
    </section>
  )
}
