import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config, ETH_MONTHS, AM_WEEKDAYS_SHORT } from '../config'
import { useEvent } from '../guest'
import TornEdge from './TornEdge'

function remaining(date) {
  const ms = Math.max(0, date.getTime() - Date.now())
  return {
    days: Math.floor(ms / 86400000),
    hours: Math.floor((ms / 3600000) % 24),
    minutes: Math.floor((ms / 60000) % 60),
    seconds: Math.floor((ms / 1000) % 60),
  }
}

export default function Countdown() {
  const { t, i18n } = useTranslation()
  const event = useEvent()
  const [time, setTime] = useState(() => remaining(event.date))

  useEffect(() => {
    setTime(remaining(event.date))
    const id = setInterval(() => setTime(remaining(event.date)), 1000)
    return () => clearInterval(id)
  }, [event.date])

  const units = [
    { value: time.days, label: t('countdown.days') },
    { value: time.hours, label: t('countdown.hours') },
    { value: time.minutes, label: t('countdown.minutes') },
    { value: time.seconds, label: t('countdown.seconds') },
  ]

  return (
    <>
      <style>{`
        .calendar-transparent-glass {
          position: relative; display: block; width: fit-content; max-width: 100%;
          margin: 0 auto; padding: 0; box-sizing: border-box; border-radius: 28px;
          overflow: hidden; isolation: isolate;
          background: linear-gradient(180deg, rgba(255,236,220,0.35) 0%, rgba(255,255,255,0.10) 50%, rgba(255,236,220,0.35) 100%);
          backdrop-filter: blur(2px) saturate(115%); -webkit-backdrop-filter: blur(2px) saturate(115%);
          border: none; outline: none; box-shadow: 0 10px 24px -8px rgba(0,0,0,0.12);
        }`}</style>
      <section
        className="relative -my-[1px] min-h-[840px] sm:min-h-[880px] flex flex-col justify-center px-4 sm:px-6 pt-12 sm:pt-16 pb-12 sm:pb-16 text-center overflow-hidden border-none outline-none"
        id="countdown"
        aria-label={t('countdown.title')}
      >
        <div className="absolute -top-[1px] inset-x-0 z-[48] pointer-events-none leading-[0]">
          <TornEdge flip color="#FBF8F3" />
        </div>
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <img src={config.countdownImage} alt="" aria-hidden="true" className="w-full h-full object-cover scale-105 blur-[6px] sm:blur-none select-none" style={{ objectPosition: '50% center' }} />
          <div
            className="absolute inset-x-0 top-[18%] bottom-[6%] sm:inset-0 overflow-hidden"
            style={{
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 88%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 14%, black 88%, transparent 100%)',
            }}
          >
            <img src={config.countdownImage} alt="" aria-hidden="true" className="w-full h-full object-cover select-none" style={{ objectPosition: '50% 55%' }} />
          </div>
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgba(255,250,242,0.22) 0%, rgba(255,255,255,0.02) 28%, rgba(255,255,255,0.02) 72%, rgba(255,250,242,0.25) 100%)' }}
            aria-hidden="true"
          />
        </div>
        <img src="/assets/Rightflower.webp" alt="" aria-hidden="true" className="absolute top-7 sm:top-2 right-0 w-[120px] sm:w-[145px] md:w-[165px] h-auto opacity-90 z-[50] flower-swing-right pointer-events-none" />
        <img src="/assets/Leftflower.webp" alt="" aria-hidden="true" className="absolute bottom-6 sm:bottom-4 left-0 w-[120px] sm:w-[145px] md:w-[165px] h-auto opacity-90 z-[50] flower-swing-left pointer-events-none" />

        <div className="relative z-[40] mx-auto w-full" style={{ maxWidth: '420px' }}>
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7 }}
            className="mt-2 sm:mt-6 font-script text-3xl sm:text-4xl lg:text-5xl text-[#10261F] relative z-[40] drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]"
          >
            {t('countdown.title')}
          </motion.h2>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="mt-4 sm:mt-6 grid grid-cols-4 gap-2.5 sm:gap-3.5 relative z-[40] px-1"
            role="timer"
            aria-live="polite"
          >
            {units.map((u, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1 * i }}
                className="relative flex flex-col items-center justify-center rounded-2xl py-3 sm:py-3.5 px-2 overflow-hidden transition-all duration-300 hover:-translate-y-1"
                style={{
                  background: 'linear-gradient(180deg, rgba(238, 228, 212, 0.78) 0%, rgba(198, 185, 166, 0.65) 100%)',
                  backdropFilter: 'blur(8px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(8px) saturate(140%)',
                  boxShadow: '0 10px 24px -6px rgba(0, 0, 0, 0.22)',
                }}
              >
                <Digits value={String(u.value).padStart(2, '0')} />
                <span className="relative z-10 mt-1 text-[0.6rem] sm:text-[0.7rem] uppercase tracking-[0.14em] text-[#10261F] font-extrabold">{u.label}</span>
              </motion.div>
            ))}
          </motion.div>
          <div className="mt-4 sm:mt-6 relative z-[40] w-full flex justify-center">
            <div className="calendar-transparent-glass w-[88%] sm:w-[90%]">
              <Calendar />
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-4 sm:mt-5 mx-auto block w-full max-w-[360px] rounded-2xl px-4 sm:px-6 py-2.5 sm:py-3 relative z-[40]"
            style={{
              background: 'linear-gradient(180deg, rgba(255, 252, 246, 0.94) 0%, rgba(247, 239, 226, 0.90) 100%)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              boxShadow: '0 12px 28px -6px rgba(0, 0, 0, 0.18)',
            }}
          >
            <p className="font-script text-[clamp(1.1rem,4.5vw,1.5rem)] leading-tight text-[#10261F] font-extrabold tracking-wide drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
              {i18n.language === 'am' ? event.dates.amLong : event.dates.enLong}
            </p>
          </motion.div>
          <AddToCalendar />
        </div>
        <div className="absolute -bottom-[1px] inset-x-0 z-[48] pointer-events-none leading-[0]">
          <TornEdge color="#FBF8F3" />
        </div>
      </section>
    </>
  )
}

function Calendar() {
  const { t, i18n } = useTranslation()
  const isAm = i18n.language === 'am'
  const { date: weddingDate, eth: ethDate, kind } = useEvent()

  let title, weekdays, daysInMonth, offset, highlight
  if (isAm) {
    title = `${ETH_MONTHS[ethDate.month - 1]} ${ethDate.year}`
    weekdays = AM_WEEKDAYS_SHORT
    daysInMonth = ethDate.month === 13 ? (ethDate.year % 4 === 3 ? 6 : 5) : 30
    offset = (((weddingDate.getDay() - (ethDate.day - 1)) % 7) + 7) % 7
    highlight = ethDate.day
  } else {
    title = weddingDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    daysInMonth = new Date(weddingDate.getFullYear(), weddingDate.getMonth() + 1, 0).getDate()
    offset = new Date(weddingDate.getFullYear(), weddingDate.getMonth(), 1).getDay()
    highlight = weddingDate.getDate()
  }
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  return (
    <div className="w-full flex flex-col items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="relative w-full max-w-[360px] sm:max-w-[400px] rounded-[32px] p-6 sm:p-8 text-center select-none overflow-hidden"
        style={{
          background: 'rgba(255, 255, 255, 0.45)',
          backdropFilter: 'blur(16px) saturate(190%)',
          WebkitBackdropFilter: 'blur(16px) saturate(190%)',
          boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.25), 0 0 30px rgba(201, 164, 106, 0.2)',
        }}
      >
        <div
          className="absolute inset-x-0 top-0 h-32 pointer-events-none rounded-t-[32px]"
          style={{ background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0.02) 85%, transparent 100%)' }}
          aria-hidden="true"
        />
        <div className="relative z-10">
          <h3 className="font-display text-2xl sm:text-3xl text-[#10261F] font-bold tracking-wide drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">{title}</h3>
          <p className="mt-1 font-script text-2xl sm:text-3xl text-[#1F4D3F] tracking-wide font-extrabold drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]">{t('calendar.saveTheDate')}</p>
        </div>
        <div className="relative z-10 grid grid-cols-7 gap-1 mt-6 sm:mt-7 text-center">
          {weekdays.map((d) => (
            <div key={d} className="font-sans text-[11px] sm:text-xs font-extrabold text-[#183E33] tracking-wider uppercase py-1 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
              {d}
            </div>
          ))}
        </div>
        <div className="relative z-10 grid grid-cols-7 gap-y-2 gap-x-1 mt-2 text-center items-center">
          {cells.map((d, i) =>
            d === null ? (
              <div key={`empty-${i}`} className="h-9 sm:h-10" />
            ) : d === highlight ? (
              <div key={`day-${d}`} className="relative flex items-center justify-center h-10 sm:h-11">
                <motion.div
                  animate={{
                    scale: [1, 1.05, 1],
                    filter: [
                      'drop-shadow(0 4px 10px rgba(31, 77, 63, 0.4))',
                      'drop-shadow(0 6px 14px rgba(31, 77, 63, 0.6))',
                      'drop-shadow(0 4px 10px rgba(31, 77, 63, 0.4))',
                    ],
                  }}
                  transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
                  className="relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 cursor-pointer group"
                  title={kind === 'lunch' ? t('calendar.ourLunch') : t('calendar.ourDay')}
                >
                  <svg viewBox="0 0 44 40" className="w-full h-full" aria-hidden="true">
                    <defs>
                      <linearGradient id="goldHeartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#4E8C76" />
                        <stop offset="28%" stopColor="#2E6553" />
                        <stop offset="68%" stopColor="#1F4D3F" />
                        <stop offset="100%" stopColor="#10261F" />
                      </linearGradient>
                      <radialGradient id="goldHeartRadial" cx="35%" cy="30%" r="60%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
                        <stop offset="100%" stopColor="#C5A059" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M22 36 C22 36 4.5 23 4.5 12 C4.5 6 9 2 14.5 2 C18 2 20.8 3.8 22 6.5 C23.2 3.8 26 2 29.5 2 C35 2 39.5 6 39.5 12 C39.5 23 22 36 22 36 Z"
                      fill="url(#goldHeartGrad)"
                      stroke="#D8BC86"
                      strokeWidth="1"
                    />
                    <path d="M22 35 C22 35 6 22.5 6 12 C6 7.5 9.5 4 14.5 4" fill="none" stroke="url(#goldHeartRadial)" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-white text-base sm:text-lg drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.7)] -mt-0.5">{d}</span>
                  <motion.div
                    animate={{ scale: [1, 1.25, 1], rotate: [0, 6, 0] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 flex items-center justify-center"
                  >
                    <svg viewBox="0 0 24 24" className="w-full h-full text-[#E03B52] fill-current drop-shadow-sm">
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                  </motion.div>
                </motion.div>
              </div>
            ) : (
              <div
                key={`day-${d}`}
                className="flex items-center justify-center h-10 sm:h-11 font-display text-sm sm:text-base font-bold text-[#10261F] hover:text-[#C9A46A] transition-colors drop-shadow-[0_1px_1px_rgba(255,255,255,0.95)]"
              >
                {d}
              </div>
            ),
          )}
        </div>
        <div className="relative z-10 mt-6 sm:mt-7 flex items-center justify-center gap-3">
          <div className="h-[1px] w-12 bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
          <span className="text-gold text-xs">✨ 💍 ✨</span>
          <div className="h-[1px] w-12 bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
        </div>
      </motion.div>
    </div>
  )
}

/** Each digit slides up when it changes. */
function Digits({ value }) {
  return (
    <span className="relative z-10 flex font-display text-2xl sm:text-3xl md:text-4xl font-bold tabular-nums text-[#10261F] tracking-wide overflow-hidden h-[1.2em] leading-[1.2em]">
      {value.split('').map((d, i) => (
        <span key={i} className="relative inline-block w-[0.62em] text-center">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={d}
              initial={{ y: '-100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="inline-block"
            >
              {d}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

function AddToCalendar() {
  const { googleCalendarLink, downloadIcs } = useEvent()
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="relative z-[40] mt-4 flex flex-col items-center">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full bg-emerald-900 px-5 py-2.5 font-display text-sm tracking-wide text-ivory shadow-lg hover:bg-gold transition-colors"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M8 2v3M16 2v3M3.5 9h17M12 12.5v5M9.5 15h5M5 4.5h14A1.5 1.5 0 0 1 20.5 6v13A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5z" />
        </svg>
        {t('calendar.add')}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="mt-2 flex gap-2 rounded-2xl bg-white/90 p-1.5 shadow-xl backdrop-blur"
          >
            <a href={googleCalendarLink} target="_blank" rel="noopener noreferrer" className="rounded-xl px-4 py-2 font-body text-sm text-emerald-900 hover:bg-emerald-50">
              {t('calendar.google')}
            </a>
            <button type="button" onClick={downloadIcs} className="rounded-xl px-4 py-2 font-body text-sm text-emerald-900 hover:bg-emerald-50">
              {t('calendar.ics')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
