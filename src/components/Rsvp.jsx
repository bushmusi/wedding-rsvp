import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { blobToBase64, LOCAL_WISHES_KEY, submitRsvp } from '../api'
import { formatDay } from '../config'
import { useGuest } from '../guest'
import TornEdge from './TornEdge'

const EMPTY = { name: '', phone: '', attending: 'yes', guests: 1, side: '', dietary: 'none', dietaryNote: '', transport: false, message: '', website: '' }
const inputCls =
  'w-full rounded-md border border-gold/50 bg-white px-3 py-2.5 font-body text-sm sm:text-base text-ink focus:border-gold focus:ring-1 focus:ring-gold outline-none transition-colors'

const pauseMusic = () => window.dispatchEvent(new CustomEvent('wedding-pause-music'))
const resumeMusic = () => window.dispatchEvent(new CustomEvent('wedding-resume-music'))

function pickMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/wav']
  for (const type of types) if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) return type
  return ''
}

function Chips({ value, options, onChange, name }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map(([v, label]) => {
        const on = value === v
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            name={name}
            onClick={() => onChange(v)}
            className={`rounded-full border px-3.5 py-1.5 font-body text-sm transition-all ${
              on ? 'border-gold bg-gold text-ivory shadow-sm' : 'border-gold/30 bg-white text-ink/75 hover:border-gold/60'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default function Rsvp() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'am' ? 'am' : 'en'
  const { code, invite, inviteError, settings, refresh } = useGuest()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [wasUpdate, setWasUpdate] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState(null)
  const [audioUrl, setAudioUrl] = useState(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  const maxGuests = invite ? invite.maxGuests : settings?.openMaxGuests || 2
  const existing = invite?.response

  // Personal link: open the form automatically and pre-fill it (or the previous answer)
  useEffect(() => {
    if (!invite) return
    const r = invite.response
    setForm((f) => ({
      ...f,
      name: r?.name || invite.name || '',
      phone: r?.phone || invite.phone || '',
      attending: r?.attending || 'yes',
      guests: r ? Math.max(1, r.guests || 1) : Math.min(invite.maxGuests, 1),
      side: r?.side || invite.side || '',
      dietary: r?.dietary || 'none',
      dietaryNote: r?.dietaryNote || '',
      transport: !!r?.transport,
      message: r?.message || '',
    }))
    setOpen(true)
  }, [invite])

  const startRecording = async () => {
    setErrorMsg('')
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Microphone access requires an HTTPS connection (https://) or localhost. Please open the https:// link to record.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      const mime = pickMime()
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      recorderRef.current = rec
      chunksRef.current = []
      rec.ondataavailable = (e) => e.data && e.data.size > 0 && chunksRef.current.push(e.data)
      rec.onstop = () => {
        clearInterval(timerRef.current)
        const type = (rec.mimeType || mime || 'audio/webm').split(';')[0]
        const blob = new Blob(chunksRef.current, { type })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((tr) => tr.stop())
        resumeMusic()
      }
      rec.start()
      setRecording(true)
      setSeconds(0)
      pauseMusic()
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
    } catch (err) {
      console.error('Microphone access denied or unsupported:', err)
      setErrorMsg('Unable to access microphone. Please allow microphone permissions in your browser.')
      resumeMusic()
    }
  }
  const stopRecording = () => {
    if (recorderRef.current && recording) {
      recorderRef.current.stop()
      setRecording(false)
      clearInterval(timerRef.current)
      resumeMusic()
    }
  }
  const deleteRecording = () => {
    setAudioBlob(null)
    setSeconds(0)
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      setAudioUrl(null)
    }
    resumeMusic()
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const onChange = (e) => {
    const { name, value } = e.target
    setForm((f) => ({ ...f, [name]: value }))
  }

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = t('rsvp.requiredField')
    if (!form.phone.trim()) e.phone = t('rsvp.requiredField')
    else if (!/^[+()\d\s-]{7,20}$/.test(form.phone.trim())) e.phone = t('rsvp.invalidPhone')
    return e
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    if (form.website) return setStatus('success')
    const v = validate()
    setErrors(v)
    if (Object.keys(v).length > 0) return
    setStatus('submitting')
    try {
      let audioBase64 = null
      let audioMimeType = null
      if (audioBlob) {
        audioBase64 = await blobToBase64(audioBlob)
        audioMimeType = (audioBlob.type || 'audio/webm').split(';')[0]
      }
      const res = await submitRsvp({
        ...form,
        code: code || undefined,
        guests: form.attending === 'yes' ? Number(form.guests) || 1 : 0,
        lang,
        audioBase64,
        audioMimeType,
      })
      setWasUpdate(!!res.updated)
      setStatus('success')
      if (form.message.trim()) {
        const wish = { id: Date.now(), name: form.name.trim(), message: form.message.trim(), date: new Date().toLocaleDateString() }
        window.dispatchEvent(new CustomEvent('wedding-new-wish', { detail: wish }))
        try {
          const list = JSON.parse(localStorage.getItem(LOCAL_WISHES_KEY) || '[]')
          localStorage.setItem(LOCAL_WISHES_KEY, JSON.stringify([wish, ...list].slice(0, 20)))
        } catch {}
      }
      deleteRecording()
      if (code) refresh()
    } catch (err) {
      console.error('RSVP error:', err)
      setErrorMsg(err.code === 'closed' ? t('rsvp.closedNoDate') : err.code === 'invite_only' ? t('rsvp.inviteOnly') : err.message || t('rsvp.error'))
      setStatus('error')
      if (err.code === 'closed') refresh()
    }
  }

  // What should the panel show?
  let blocked = null
  if (settings && !settings.rsvpOpen) {
    blocked = { title: t('rsvp.closedTitle'), body: settings.deadline ? t('rsvp.closed', { date: formatDay(settings.deadline, lang) }) : t('rsvp.closedNoDate') }
  } else if (code && inviteError) {
    blocked = settings?.allowOpenRsvp ? null : { title: '', body: t('rsvp.badLink') }
  } else if (settings && !code && !settings.allowOpenRsvp) {
    blocked = { title: '', body: t('rsvp.inviteOnly') }
  }

  return (
    <section id="rsvp" className="relative bg-white px-4 sm:px-6 pt-24 sm:pt-28 pb-24 sm:pb-28 text-center overflow-hidden">
      <img src="/assets/Rightflower.webp" alt="" aria-hidden="true" className="absolute top-0 right-0 w-[120px] sm:w-[145px] md:w-[165px] h-auto opacity-90 z-[50] flower-swing-right pointer-events-none" style={{ marginTop: 26 }} />
      <img src="/assets/Leftflower.webp" alt="" aria-hidden="true" className="absolute bottom-8 left-0 w-[120px] sm:w-[145px] md:w-[165px] h-auto opacity-90 z-[50] flower-swing-left pointer-events-none" />
      <div className="relative z-[40] mx-auto w-full" style={{ maxWidth: 640 }}>
        {invite && (
          <motion.p initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="font-display text-lg sm:text-xl text-emerald-900">
            {t('rsvp.dear', { name: invite.name })}
          </motion.p>
        )}
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="mt-2 sm:mt-4 font-script text-3xl sm:text-4xl lg:text-5xl text-gold relative z-[40]"
        >
          {t('rsvp.formTitle')}
        </motion.h2>
        {invite && <p className="mt-2 font-body italic text-ink/70">{t('rsvp.seats', { count: invite.maxGuests })}</p>}
        {settings?.rsvpOpen && settings.deadline && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1.5 font-body text-sm text-emerald-900">
            <span aria-hidden="true">⏳</span>
            {t('rsvp.deadline', { date: formatDay(settings.deadline, lang) })}
          </p>
        )}
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="rsvp-panel"
          className="mx-auto mt-6 flex flex-col items-center gap-2 relative z-[40]"
        >
          <span className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-gold shadow-lg border-2 border-goldLight/60">
            <span className="font-display text-[0.6rem] sm:text-xs tracking-widest text-goldLight uppercase">{t('rsvp.sealLabel')}</span>
          </span>
          <span className="font-script text-base sm:text-lg text-royal/80">{open ? t('rsvp.clickToClose') : t('rsvp.clickToOpen')}</span>
        </motion.button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id="rsvp-panel"
              initial={{ height: 0, opacity: 0, marginTop: 0 }}
              animate={{ height: 'auto', opacity: 1, marginTop: 24 }}
              exit={{ height: 0, opacity: 0, marginTop: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
              className="max-w-md mx-auto overflow-hidden text-left relative z-[40]"
            >
              {blocked ? (
                <div className="rounded-2xl border border-gold/30 bg-ivory px-6 py-8 text-center">
                  {blocked.title && <p className="font-script text-2xl text-gold mb-2">{blocked.title}</p>}
                  <p className="font-body text-ink/80">{blocked.body}</p>
                </div>
              ) : status === 'success' ? (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                  className="relative overflow-visible rounded-2xl bg-emerald-900 px-6 py-10 text-center text-ivory shadow-xl"
                >
                  <Confetti />
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.15 }} className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-goldLight text-2xl text-emerald-900">
                    ✓
                  </motion.div>
                  <p className="font-script text-2xl sm:text-3xl text-goldLight mb-2">{wasUpdate ? t('rsvp.updatedTitle') : t('rsvp.successTitle')}</p>
                  <p role="status" className="font-body text-sm sm:text-base text-ivory/85">
                    {wasUpdate ? t('rsvp.updated') : t('rsvp.success')}
                  </p>
                  <p className="mt-4 font-script text-xl text-goldLight/90">{t('rsvp.farewell')}</p>
                  {code && (
                    <button type="button" onClick={() => setStatus('idle')} className="mt-5 font-body text-sm text-ivory/70 underline hover:text-ivory">
                      {t('rsvp.seeAnswer')}
                    </button>
                  )}
                </motion.div>
              ) : (
                <form onSubmit={onSubmit} noValidate className="space-y-5 bg-white/95 backdrop-blur-md p-6 sm:p-7 rounded-2xl border border-gold/30 shadow-xl">
                  {existing && (
                    <p className="rounded-xl bg-emerald-50 px-4 py-3 font-body text-sm text-emerald-900">
                      {t('rsvp.alreadyReplied', {
                        status: existing.attending === 'yes' ? t('rsvp.statusYes', { count: existing.guests }) : t('rsvp.statusNo'),
                      })}
                    </p>
                  )}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="website">Website</label>
                    <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={onChange} />
                  </div>
                  <div>
                    <label htmlFor="name" className="block font-body text-sm text-ink/80 mb-1">
                      {t('rsvp.nameLabel')}
                    </label>
                    <input id="name" name="name" type="text" autoComplete="name" value={form.name} onChange={onChange} placeholder={t('rsvp.namePlaceholder')} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} className={inputCls} />
                    {errors.name && (
                      <p id="name-error" className="mt-1 text-xs sm:text-sm text-red-600">
                        {errors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="phone" className="block font-body text-sm text-ink/80 mb-1">
                      {t('rsvp.phoneLabel')}
                    </label>
                    <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={onChange} placeholder={t('rsvp.phonePlaceholder')} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'phone-error' : undefined} className={inputCls} />
                    {errors.phone && (
                      <p id="phone-error" className="mt-1 text-xs sm:text-sm text-red-600">
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  <fieldset>
                    <legend className="font-body text-sm text-ink/80 mb-2">{t('rsvp.attendingLabel')}</legend>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { v: 'yes', icon: '♥', label: t('rsvp.attendingYes') },
                        { v: 'no', icon: '✉', label: t('rsvp.attendingNo') },
                      ].map(({ v, icon, label }) => {
                        const on = form.attending === v
                        return (
                          <label key={v} className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border px-3 py-4 text-center transition-all ${on ? 'border-gold bg-emerald-50 shadow-md ring-1 ring-gold' : 'border-gold/25 bg-white hover:border-gold/60'}`}>
                            <input type="radio" name="attending" value={v} checked={on} onChange={onChange} className="sr-only" />
                            <span className={`text-2xl ${on ? 'text-gold' : 'text-ink/30'}`} aria-hidden="true">
                              {icon}
                            </span>
                            <span className={`font-body text-sm ${on ? 'text-emerald-900 font-medium' : 'text-ink/70'}`}>{label}</span>
                            {on && (
                              <motion.span layoutId="attend-check" className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[10px] text-white">
                                ✓
                              </motion.span>
                            )}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>

                  <AnimatePresence initial={false}>
                    {form.attending === 'yes' && (
                      <motion.div key="yes-fields" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-5 overflow-hidden">
                        <div>
                          <p id="guests-label" className="flex items-baseline justify-between font-body text-sm text-ink/80 mb-1">
                            {t('rsvp.guestsLabel')}
                            <span className="text-xs text-ink/50">{t('rsvp.maxGuests', { count: maxGuests })}</span>
                          </p>
                          <div role="group" aria-labelledby="guests-label" className="inline-flex items-center rounded-full border border-gold/40 bg-white p-1">
                            <button type="button" aria-label="−" disabled={form.guests <= 1} onClick={() => set('guests')(Math.max(1, Number(form.guests) - 1))} className="h-9 w-9 rounded-full text-lg text-gold hover:bg-emerald-50 disabled:opacity-30">
                              −
                            </button>
                            <motion.span key={form.guests} initial={{ scale: 1.4, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="w-10 text-center font-display text-xl text-emerald-900" aria-live="polite">
                              {form.guests}
                            </motion.span>
                            <button type="button" aria-label="+" disabled={form.guests >= maxGuests} onClick={() => set('guests')(Math.min(maxGuests, Number(form.guests) + 1))} className="h-9 w-9 rounded-full text-lg text-gold hover:bg-emerald-50 disabled:opacity-30">
                              +
                            </button>
                          </div>
                        </div>
                        <div>
                          <p className="font-body text-sm text-ink/80 mb-2">{t('rsvp.dietLabel')}</p>
                          <Chips name="dietary" value={form.dietary} onChange={set('dietary')} options={['none', 'fasting', 'vegetarian', 'other'].map((k) => [k, t(`rsvp.diets.${k}`)])} />
                          {form.dietary === 'other' && <input name="dietaryNote" value={form.dietaryNote} onChange={onChange} placeholder={t('rsvp.dietOther')} className={`${inputCls} mt-2`} maxLength={200} />}
                        </div>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gold/25 p-3 hover:border-gold/50">
                          <input type="checkbox" checked={form.transport} onChange={(e) => set('transport')(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#1F4D3F]" />
                          <span>
                            <span className="block font-body text-sm text-ink">{t('rsvp.transportLabel')}</span>
                            <span className="block font-body text-xs text-ink/55">{t('rsvp.transportHint')}</span>
                          </span>
                        </label>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div>
                    <p className="font-body text-sm text-ink/80 mb-2">{t('rsvp.sideLabel')}</p>
                    <Chips name="side" value={form.side} onChange={set('side')} options={['groom', 'bride', 'both'].map((k) => [k, t(`rsvp.sides.${k}`)])} />
                  </div>

                  <div>
                    <label htmlFor="message" className="block font-body text-sm text-ink/80 mb-1">
                      {t('rsvp.messageLabel')}
                    </label>
                    <textarea id="message" name="message" rows={3} maxLength={1000} value={form.message} onChange={onChange} placeholder={t('rsvp.messagePlaceholder')} className={`${inputCls} resize-none`} />
                  </div>
                  <div className="rounded-xl border border-gold/40 bg-gold/5 p-3 sm:p-4 text-center">
                    <p className="font-body text-xs sm:text-sm text-ink/80 mb-2 font-medium">🎙️ {t('rsvp.voiceMessageLabel')}</p>
                    {audioBlob ? (
                      <div className="space-y-2 flex flex-col items-center">
                        <audio controls src={audioUrl} onPlay={pauseMusic} onPause={resumeMusic} onEnded={resumeMusic} className="w-full max-w-xs h-10 mt-1" />
                        <button type="button" onClick={deleteRecording} className="text-xs text-red-500 hover:underline pt-1">
                          {t('rsvp.recordDelete')}
                        </button>
                      </div>
                    ) : recording ? (
                      <button type="button" onClick={stopRecording} className="inline-flex items-center gap-2 rounded-full border border-red-500 bg-red-500 px-4 py-2 font-body text-xs sm:text-sm font-medium text-white hover:bg-red-600 transition-colors shadow-sm animate-pulse">
                        ⏹ {t('rsvp.recordStop')} ({fmt(seconds)})
                      </button>
                    ) : (
                      <button type="button" onClick={startRecording} className="inline-flex items-center gap-2 rounded-full border border-gold/60 bg-white px-4 py-2 font-body text-xs sm:text-sm font-medium text-gold hover:bg-gold/10 transition-colors shadow-sm">
                        <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
                        {t('rsvp.recordStart')}
                      </button>
                    )}
                  </div>
                  {(status === 'error' || errorMsg) && (
                    <p role="alert" className="text-xs sm:text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2 text-center">
                      {errorMsg || t('rsvp.error')}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={status === 'submitting' || recording}
                    className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-full border border-gold bg-gold px-5 sm:px-6 py-3 font-display text-sm tracking-wide text-white shadow-md hover:bg-goldLight hover:text-royal transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {status === 'submitting' ? t('rsvp.submitting') : existing ? t('rsvp.update') : t('rsvp.submit')}
                  </button>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <TornEdge color="#FBF8F3" />
    </section>
  )
}

const CONFETTI_COLORS = ['#D8BC86', '#C9A46A', '#FFFFFF', '#E9CFC4', '#4E8C76']
function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      i,
      x: (Math.random() - 0.5) * 420,
      y: -(120 + Math.random() * 220),
      r: Math.random() * 540 - 270,
      c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      w: 6 + Math.random() * 6,
    })),
  )
  return (
    <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3">
      {pieces.map((p) => (
        <motion.span
          key={p.i}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 260], opacity: [1, 1, 0], rotate: p.r }}
          transition={{ duration: 2.2, ease: 'easeOut', times: [0, 0.35, 1] }}
          className="absolute block rounded-[2px]"
          style={{ width: p.w, height: p.w * 0.45, background: p.c }}
        />
      ))}
    </div>
  )
}
