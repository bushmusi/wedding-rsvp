import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'
import TornEdge from './TornEdge'

const AUTOPLAY_MS = 5500
const RESUME_MS = 4000
const variants = {
  enter: (dir) => ({ x: dir > 0 ? '100%' : '-100%', opacity: 0, scale: 0.95 }),
  center: { zIndex: 1, x: 0, opacity: 1, scale: 1, transition: { x: { type: 'spring', stiffness: 280, damping: 30 }, opacity: { duration: 0.45 }, scale: { duration: 0.45 } } },
  exit: (dir) => ({ zIndex: 0, x: dir < 0 ? '100%' : '-100%', opacity: 0, scale: 0.95, transition: { x: { type: 'spring', stiffness: 280, damping: 30 }, opacity: { duration: 0.35 } } }),
}

const navBtn =
  'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-parchment/85 hover:bg-parchment text-gold shadow-lg border border-gold/50 flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95'

export default function Gallery() {
  const { t } = useTranslation()
  const images = config.gallery.map((item, i) => {
    const { src, fit = false } = typeof item === 'string' ? { src: item } : item
    return { id: i, src, fit, alt: `${t('gallery.title')} ${i + 1}` }
  })
  const [[page, dir], setPage] = useState([0, 0])
  const [hovered, setHovered] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const [lightbox, setLightbox] = useState(null)
  const resumeRef = useRef(null)
  const n = images.length
  const index = ((page % n) + n) % n
  const current = images[index]

  const paginate = useCallback((d) => setPage(([p]) => [p + d, d]), [])
  const goTo = useCallback(
    (target) =>
      setPage(([p]) => {
        const cur = ((p % n) + n) % n
        if (target === cur) return [p, 0]
        return [p + (target - cur), target > cur ? 1 : -1]
      }),
    [n],
  )
  const pauseBriefly = useCallback(() => {
    setInteracted(true)
    if (resumeRef.current) clearTimeout(resumeRef.current)
    resumeRef.current = setTimeout(() => setInteracted(false), RESUME_MS)
  }, [])

  const autoplay = !hovered && !interacted && !lightbox
  useEffect(() => {
    if (!autoplay || n < 2) return
    const id = setInterval(() => paginate(1), AUTOPLAY_MS)
    return () => clearInterval(id)
  }, [autoplay, paginate, n])
  useEffect(() => {
    const onVis = () => (document.hidden ? setInteracted(true) : pauseBriefly())
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pauseBriefly])
  useEffect(() => () => resumeRef.current && clearTimeout(resumeRef.current), [])

  if (n === 0) return null

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') (pauseBriefly(), paginate(-1))
    else if (e.key === 'ArrowRight') (pauseBriefly(), paginate(1))
    else if (e.key === 'Escape' && lightbox) setLightbox(null)
  }
  const onDragEnd = (_, { offset, velocity }) => {
    pauseBriefly()
    const power = Math.abs(offset.x) * velocity.x
    if (offset.x < -45 || power < -200) paginate(1)
    else if (offset.x > 45 || power > 200) paginate(-1)
  }

  return (
    <section
      id="gallery"
      aria-label={t('gallery.title')}
      onKeyDown={onKeyDown}
      tabIndex={0}
      className="relative bg-[#FBF8F3] px-4 sm:px-6 pt-16 sm:pt-20 pb-24 sm:pb-28 text-center outline-none select-none overflow-hidden"
    >
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] pointer-events-none rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(220, 226, 235, 0.35) 45%, rgba(248, 249, 250, 0) 75%)', filter: 'blur(50px)', zIndex: 1 }}
        aria-hidden="true"
      />
      <div className="relative z-[40] mx-auto w-full max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7 }}>
          <h2 className="font-script text-3xl sm:text-4xl lg:text-5xl text-gold tracking-wide" style={{ textShadow: '0 1px 2px rgba(201, 164, 106, 0.15)' }}>
            <span aria-hidden="true" className="opacity-80">
              ❧{' '}
            </span>
            {t('gallery.title')}
            <span aria-hidden="true" className="opacity-80">
              {' '}❧
            </span>
          </h2>
          <p className="mt-2 font-body italic text-sm sm:text-base text-ink/75 max-w-md mx-auto">{t('gallery.subtitle')}</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="relative mt-8 sm:mt-10 mx-auto w-full max-w-2xl"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => {
            setHovered(false)
            pauseBriefly()
          }}
          onTouchStart={pauseBriefly}
        >
          <div className="relative rounded-2xl overflow-hidden shadow-xl border border-gold/40">
            <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-neutral-100">
              <AnimatePresence initial={false} custom={dir}>
                <motion.div
                  key={index}
                  custom={dir}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.4}
                  onDragStart={pauseBriefly}
                  onDragEnd={onDragEnd}
                  className="absolute inset-0 cursor-grab active:cursor-grabbing flex items-center justify-center"
                >
                  <img src={current.src} alt={current.alt} loading="lazy" className={`h-full w-full select-none pointer-events-none ${current.fit ? 'object-contain' : 'object-cover'}`} />
                </motion.div>
              </AnimatePresence>
              <button
                type="button"
                onClick={() => setLightbox(current)}
                aria-label={t('gallery.viewFullscreen')}
                className="absolute top-3 left-3 z-10 p-2 rounded-full bg-parchment/80 hover:bg-parchment text-gold shadow border border-gold/40 hover:scale-110 active:scale-95 transition-all duration-200"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                </svg>
              </button>
              <button type="button" onClick={() => (pauseBriefly(), paginate(-1))} aria-label={t('gallery.prev')} className={`${navBtn} left-2 sm:left-3`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-4 h-4 sm:w-5 sm:h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>
              <button type="button" onClick={() => (pauseBriefly(), paginate(1))} aria-label={t('gallery.next')} className={`${navBtn} right-2 sm:right-3`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-4 h-4 sm:w-5 sm:h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <div className="flex items-center gap-1.5 sm:gap-2" role="tablist">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={t('gallery.goToSlide', { index: i + 1 })}
                  onClick={() => (pauseBriefly(), goTo(i))}
                  className={`relative transition-all duration-300 rounded-full ${i === index ? 'w-6 sm:w-8 h-2 sm:h-2.5 bg-gold border border-goldLight' : 'w-2 sm:w-2.5 h-2 sm:h-2.5 bg-gold/40 hover:bg-gold/70'}`}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-center items-center gap-2 sm:gap-3 overflow-x-auto py-1 px-2 no-scrollbar">
            {images.map((img, i) => {
              const active = i === index
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => (pauseBriefly(), goTo(i))}
                  aria-label={t('gallery.goToSlide', { index: i + 1 })}
                  className={`relative rounded-lg overflow-hidden transition-all duration-200 flex-shrink-0 ${
                    active ? 'w-14 sm:w-16 h-10 sm:h-12 ring-2 ring-gold scale-105 shadow-md' : 'w-12 sm:w-14 h-9 sm:h-10 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={img.src} alt="" aria-hidden="true" loading="lazy" className="w-full h-full object-cover" />
                  {active && <div className="absolute inset-0 bg-gold/15 border border-gold" />}
                </button>
              )
            })}
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md cursor-zoom-out"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl max-h-[90vh] rounded-2xl overflow-hidden border-2 border-gold/60 shadow-2xl bg-white cursor-default"
            >
              <img src={lightbox.src} alt={lightbox.alt} className="w-full h-auto max-h-[80vh] object-contain" />
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label={t('gallery.closeFullscreen')}
                className="absolute top-4 right-4 p-2 rounded-full bg-gold text-white hover:bg-goldLight hover:text-royal border border-gold/50 shadow-lg transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <TornEdge color="#F4EEE6" />
    </section>
  )
}
