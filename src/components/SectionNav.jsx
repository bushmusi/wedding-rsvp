import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'

const ICONS = {
  hero: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  countdown: 'M8 2v3M16 2v3M3.5 9h17M5 4.5h14A1.5 1.5 0 0 1 20.5 6v13A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5z',
  location: 'M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  rsvp: 'M4 6h16v12H4zM4 7l8 6 8-6',
  gallery: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4 3-3L20 15M15.5 9a1 1 0 1 0 0-.01',
  faq: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17v.01',
}
const SECTIONS = ['hero', 'countdown', 'location', 'rsvp', 'gallery', 'faq']

/** Floating pill navigation that appears after the hero and tracks the visible section. */
export default function SectionNav() {
  const { t } = useTranslation()
  const [active, setActive] = useState('hero')
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > window.innerHeight * 0.6)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id)
      el && io.observe(el)
    })
    return () => {
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          aria-label="Sections"
          initial={{ y: 80, opacity: 0, x: '-50%' }}
          animate={{ y: 0, opacity: 1, x: '-50%' }}
          exit={{ y: 80, opacity: 0, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          className="fixed bottom-4 sm:bottom-6 left-1/2 z-[55] flex items-center gap-1 rounded-full bg-emerald-900/90 backdrop-blur-md px-2 py-1.5 shadow-[0_10px_30px_-8px_rgba(16,38,31,0.55)] ring-1 ring-goldLight/30"
        >
          {SECTIONS.map((id) => {
            const on = active === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}
                aria-label={t(`nav.${id}`)}
                aria-current={on ? 'true' : undefined}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-display tracking-wide transition-colors ${on ? 'text-emerald-900' : 'text-ivory/75 hover:text-ivory'}`}
              >
                {on && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-goldLight" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                <svg viewBox="0 0 24 24" className="relative w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={ICONS[id]} />
                </svg>
                <span className={`relative ${on ? 'hidden sm:inline' : 'hidden'}`}>{t(`nav.${id}`)}</span>
              </button>
            )
          })}
        </motion.nav>
      )}
    </AnimatePresence>
  )
}
