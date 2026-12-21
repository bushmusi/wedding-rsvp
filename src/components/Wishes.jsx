import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { fetchWishes, LOCAL_WISHES_KEY, readStoredWishes } from '../api'
import TornEdge from './TornEdge'

const REMOTE_WISHES_KEY = 'wedding_remote_wishes_cache'
const LONG_MESSAGE = 170 // characters before a card shows "Read more"
const MARQUEE_MIN = 4 // fewer wishes than this: show a static, centred row on desktop

const keyOf = (w) => `${w.name}::${w.message}`.toLowerCase()
const initialOf = (name) => (Array.from(String(name || '?').trim())[0] || '?').toUpperCase()

function Avatar({ name, small }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-emerald-900 font-display text-goldLight ${small ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-base'}`}
    >
      {initialOf(name)}
    </span>
  )
}

/** One wish. The message is clamped so all cards in a row stay a similar height. */
function WishCard({ w, onOpen, className = '' }) {
  const { t } = useTranslation()
  const long = String(w.message).length > LONG_MESSAGE
  return (
    <article className={`relative flex h-full flex-col rounded-2xl border border-gold/40 bg-white p-5 sm:p-6 text-left shadow-md ${className}`}>
      <span aria-hidden="true" className="pointer-events-none absolute right-4 top-2 select-none font-display text-6xl leading-none text-gold/15">
        ”
      </span>
      <header className="flex min-w-0 items-center gap-3 pr-6">
        <Avatar name={w.name} />
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-[#10261F] sm:text-lg" title={w.name}>
            {w.name}
          </h3>
          {w.date && <p className="font-body text-xs text-ink/55">{w.date}</p>}
        </div>
      </header>
      <p className="mt-4 line-clamp-6 whitespace-pre-line font-body text-[15px] italic leading-relaxed text-[#10261F] [overflow-wrap:anywhere] sm:text-base">“{w.message}”</p>
      <div className="mt-auto flex items-center justify-between pt-4">
        {long ? (
          <button type="button" onClick={() => onOpen(w)} className="font-display text-xs font-semibold uppercase tracking-wider text-gold hover:text-champagne">
            {t('wishes.readMore')} →
          </button>
        ) : (
          <span />
        )}
        <span className="text-sm text-gold" aria-hidden="true">
          ❧
        </span>
      </div>
    </article>
  )
}

/** Mobile: native swipe carousel with scroll-snap, one card centred at a time. */
function SwipeCarousel({ wishes, onOpen }) {
  const { t } = useTranslation()
  const ref = useRef(null)
  const [index, setIndex] = useState(0)
  const onScroll = () => {
    const el = ref.current
    if (!el || !el.firstElementChild) return
    const step = el.firstElementChild.getBoundingClientRect().width + 16
    setIndex(Math.min(wishes.length - 1, Math.max(0, Math.round(el.scrollLeft / step))))
  }
  const go = (i) => {
    const el = ref.current
    const card = el?.children[i]
    if (card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: 'smooth' })
  }
  const dots = wishes.length <= 8
  return (
    <div className="md:hidden">
      <div
        ref={ref}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overscroll-x-contain px-[7.5vw] py-4"
        aria-roledescription="carousel"
      >
        {wishes.map((w, i) => (
          <div key={`${w.id}-${i}`} className="w-[85vw] max-w-[360px] shrink-0 snap-center" aria-label={`${i + 1} / ${wishes.length}`}>
            <WishCard w={w} onOpen={onOpen} />
          </div>
        ))}
      </div>
      {wishes.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0} aria-label="Previous" className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-white text-gold disabled:opacity-30">
            ‹
          </button>
          {dots ? (
            <div className="flex gap-1.5">
              {wishes.map((_, i) => (
                <button key={i} type="button" onClick={() => go(i)} aria-label={`${i + 1}`} aria-current={i === index} className={`h-2 rounded-full transition-all ${i === index ? 'w-5 bg-gold' : 'w-2 bg-gold/25'}`} />
              ))}
            </div>
          ) : (
            <span className="min-w-[3.5rem] text-center font-body text-sm tabular-nums text-ink/70" aria-live="polite">
              {index + 1} / {wishes.length}
            </span>
          )}
          <button type="button" onClick={() => go(Math.min(wishes.length - 1, index + 1))} disabled={index === wishes.length - 1} aria-label="Next" className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-white text-gold disabled:opacity-30">
            ›
          </button>
        </div>
      )}
      {wishes.length > 1 && <p className="mt-2 font-body text-xs italic text-ink/50">{t('wishes.swipe')}</p>}
    </div>
  )
}

/** Desktop: slow marquee with faded edges, or a centred row when there are only a few wishes. */
function DesktopWishes({ wishes, onOpen }) {
  const [paused, setPaused] = useState(false)
  if (wishes.length < MARQUEE_MIN) {
    return (
      <div className="mx-auto hidden max-w-6xl flex-wrap items-stretch justify-center gap-6 px-6 py-4 md:flex">
        {wishes.map((w, i) => (
          <div key={`${w.id}-${i}`} className="w-[340px]">
            <WishCard w={w} onOpen={onOpen} />
          </div>
        ))}
      </div>
    )
  }
  const track = [...wishes, ...wishes]
  return (
    <div
      className="wishes-marquee hidden w-full overflow-hidden md:block"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className={`wishes-track items-stretch py-4 ${paused ? 'wishes-track-paused' : ''}`} style={{ animationDuration: `${Math.max(40, wishes.length * 9)}s` }}>
        {track.map((w, i) => (
          <div key={`${w.id}-${i}`} className="mx-3 w-[320px] shrink-0 lg:w-[360px]" aria-hidden={i >= wishes.length || undefined}>
            <WishCard w={w} onOpen={onOpen} />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Wishes() {
  const { t } = useTranslation()
  const [remote, setRemote] = useState(() => readStoredWishes(REMOTE_WISHES_KEY))
  const [local, setLocal] = useState(() => readStoredWishes(LOCAL_WISHES_KEY))
  const [modalOpen, setModalOpen] = useState(false)
  const [focusKey, setFocusKey] = useState(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)

  const wishes = useMemo(() => {
    const seen = new Set()
    const out = []
    for (const w of [...local, ...remote]) {
      if (!w || !w.message) continue
      const k = keyOf(w)
      if (!seen.has(k)) {
        seen.add(k)
        out.push(w)
      }
    }
    return out
  }, [local, remote])

  const load = useCallback(async (attempt = 0) => {
    setLoading(true)
    try {
      const list = await fetchWishes()
      setRemote(list)
      // Drop locally cached wishes the server no longer shows (e.g. hidden by the couple)
      const serverKeys = new Set(list.map(keyOf))
      setLocal((l) => l.filter((w) => serverKeys.has(keyOf(w)) || Date.now() - (Number(w.id) || 0) < 60_000))
      try {
        localStorage.setItem(REMOTE_WISHES_KEY, JSON.stringify(list))
      } catch {}
      setLoading(false)
    } catch (err) {
      console.warn('Wishes fetch failed:', err.message)
      if (attempt < 1) {
        setTimeout(() => load(attempt + 1), 1500)
        return
      }
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const onNew = (e) => e.detail?.message && setLocal((l) => [e.detail, ...l])
    window.addEventListener('wedding-new-wish', onNew)
    return () => window.removeEventListener('wedding-new-wish', onNew)
  }, [load])

  // Modal: lock page scroll, close on Escape, scroll the chosen wish into view
  useEffect(() => {
    if (!modalOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && setModalOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOpen])
  useEffect(() => {
    if (!modalOpen || !focusKey) return
    const id = setTimeout(() => document.querySelector(`[data-wish="${CSS.escape(focusKey)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)
    return () => clearTimeout(id)
  }, [modalOpen, focusKey])

  const openModal = (w) => {
    setQuery('')
    setFocusKey(w ? keyOf(w) : null)
    setModalOpen(true)
    load()
  }

  const filtered = wishes.filter((w) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return String(w.name || '').toLowerCase().includes(q) || String(w.message || '').toLowerCase().includes(q)
  })

  const goToRsvp = () => {
    setModalOpen(false)
    const el = document.getElementById('rsvp')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
      const btn = el.querySelector('button[aria-controls="rsvp-panel"]')
      if (btn && btn.getAttribute('aria-expanded') === 'false') btn.click()
    }
  }

  return (
    <>
      <style>{`
        @keyframes wishesSlide { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        .wishes-track { display: flex; width: max-content; animation: wishesSlide 45s linear infinite; }
        .wishes-track-paused { animation-play-state: paused !important; }
        .wishes-marquee { -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
        .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .wishes-track { animation: none; width: auto; flex-wrap: wrap; justify-content: center; }
          .wishes-track > [aria-hidden="true"] { display: none; }
          .wishes-marquee { -webkit-mask-image: none; mask-image: none; }
        }
      `}</style>
      <section id="wishes" aria-label={t('wishes.title')} className="relative overflow-hidden bg-[#F4EEE6] pb-20 pt-16 text-center sm:pb-28 sm:pt-24">
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[min(700px,100%)] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(255, 255, 255, 0.9) 0%, rgba(245, 239, 230, 0.5) 50%, rgba(250, 248, 245, 0) 75%)', filter: 'blur(60px)', zIndex: 1 }}
          aria-hidden="true"
        />
        <div className="relative z-[30] mx-auto w-full max-w-5xl px-4 sm:px-6">
          <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7 }}>
            <span className="block font-script text-3xl tracking-wide text-gold drop-shadow-sm sm:text-4xl lg:text-5xl">{t('wishes.eyebrow')}</span>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-normal text-royal sm:text-3xl lg:text-4xl">{t('wishes.title')}</h2>
          </motion.div>
        </div>

        {wishes.length > 0 ? (
          <div className="relative z-10 mt-8 sm:mt-12">
            <SwipeCarousel wishes={wishes} onOpen={openModal} />
            <DesktopWishes wishes={wishes} onOpen={openModal} />
          </div>
        ) : (
          <div className="relative z-30 mx-auto mt-8 max-w-md px-4 sm:mt-10">
            <div className="rounded-2xl border border-gold/40 bg-white p-6 text-center shadow-sm sm:p-8">
              <span className="mb-2 block text-2xl text-gold">❧</span>
              <p className="font-body text-sm italic leading-relaxed text-ink/80 sm:text-base">{loading ? t('wishes.loading') : t('wishes.noWishesYet')}</p>
              <button
                type="button"
                onClick={goToRsvp}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 font-display text-xs uppercase tracking-wider text-white shadow-sm transition-all duration-300 hover:bg-goldLight hover:text-royal"
              >
                <span>{t('wishes.leaveAWish')}</span>
                <span>→</span>
              </button>
            </div>
          </div>
        )}

        {wishes.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.6, delay: 0.2 }} className="relative z-30 mt-8 px-4 sm:mt-10">
            <button
              type="button"
              onClick={() => openModal(null)}
              className="group inline-flex items-center gap-2.5 rounded-full border-2 border-gold/80 bg-transparent px-7 py-2.5 font-display text-xs uppercase tracking-widest text-gold shadow-sm transition-all duration-300 hover:border-gold hover:bg-gold hover:text-white hover:shadow-md active:scale-95 sm:px-9 sm:py-3 sm:text-sm"
            >
              <svg className="h-4 w-4 text-gold transition-colors group-hover:text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>
                {t('wishes.viewAll')} ({wishes.length})
              </span>
            </button>
          </motion.div>
        )}
        <TornEdge color="#10261F" />
      </section>

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wishes-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 60 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-gold/40 bg-[#F4EEE6] text-left shadow-2xl sm:h-auto sm:max-h-[88vh] sm:max-w-2xl sm:rounded-3xl"
            >
              <div className="relative shrink-0 border-b border-gold/20 bg-white/70 px-5 pb-4 pt-3 sm:px-8 sm:pb-6 sm:pt-7">
                <span aria-hidden="true" className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-ink/15 sm:hidden" />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block font-script text-2xl text-gold sm:text-3xl">{t('wishes.eyebrow')}</span>
                    <h3 id="wishes-modal-title" className="mt-0.5 font-display text-xl font-normal text-royal sm:text-2xl">
                      {t('wishes.modalTitle')}
                    </h3>
                    <p className="mt-1 hidden font-body text-sm italic text-ink/70 sm:block">{t('wishes.modalSubtitle')}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => load()} disabled={loading} aria-label={t('wishes.refresh')} title={t('wishes.refresh')} className="rounded-full p-2.5 text-ink/60 transition-all hover:bg-gold/15 hover:text-gold disabled:opacity-50">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 ${loading ? 'animate-spin text-gold' : ''}`}>
                        <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5" />
                      </svg>
                    </button>
                    <button type="button" onClick={() => setModalOpen(false)} aria-label={t('wishes.close')} className="rounded-full p-2.5 text-ink/60 transition-all hover:bg-gold/15 hover:text-gold">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="relative mt-3 sm:mt-4">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('wishes.searchPlaceholder')}
                    aria-label={t('wishes.searchPlaceholder')}
                    className="w-full rounded-full border border-gold/40 bg-white/90 px-4 py-2.5 pl-10 font-body text-base text-ink outline-none transition-colors placeholder:text-ink/40 focus:border-gold focus:ring-1 focus:ring-gold sm:text-sm"
                  />
                  <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:space-y-4 sm:p-8">
                {filtered.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="font-body text-sm text-ink/60">{query.trim() ? t('wishes.noWishesFound') : t('wishes.noWishesYet')}</p>
                  </div>
                ) : (
                  filtered.map((w, i) => {
                    const k = keyOf(w)
                    return (
                      <div
                        key={`modal-${w.id}-${i}`}
                        data-wish={k}
                        className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors sm:p-5 ${focusKey === k ? 'border-gold ring-2 ring-gold/30' : 'border-gold/30'}`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={w.name} small />
                          <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                            <h4 className="min-w-0 break-words font-display text-base font-semibold text-ink">{w.name}</h4>
                            {w.date && <span className="shrink-0 font-body text-xs text-ink/60">{w.date}</span>}
                          </div>
                        </div>
                        <p className="mt-2.5 whitespace-pre-line font-body text-[15px] italic leading-relaxed text-ink [overflow-wrap:anywhere] sm:text-base">“{w.message}”</p>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-gold/20 bg-white/80 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
                <span className="font-body text-xs text-ink/60">{t('wishes.totalWishes', { count: wishes.length })}</span>
                <button type="button" onClick={goToRsvp} className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wider text-gold transition-colors hover:text-champagne">
                  <span>{t('wishes.leaveAWish')}</span>
                  <span>→</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
