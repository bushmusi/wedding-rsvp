import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'
import { useEvent } from '../guest'

/** Accordion FAQ; one answer open at a time. */
export default function Faq() {
  const { t } = useTranslation()
  const { kind } = useEvent()
  const items = [{ q: t('faq.arriveQ'), a: t(`faq.arrive.${kind}`) }, ...(t('faq.items', { returnObjects: true }) || [])]
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="relative bg-[#F4EEE6] px-4 sm:px-6 pt-16 sm:pt-20 pb-8 text-center">
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.7 }}>
        <p className="font-display text-[11px] sm:text-xs uppercase tracking-[0.35em] text-champagne">{t('faq.eyebrow')}</p>
        <h2 className="mt-2 font-script text-3xl sm:text-4xl lg:text-5xl text-gold">{t('faq.title')}</h2>
      </motion.div>
      <div className="relative z-[40] mx-auto mt-8 max-w-2xl space-y-3 text-left">
        {items.map((it, i) => {
          const isOpen = open === i
          return (
            <div key={i} className={`overflow-hidden rounded-2xl border bg-white transition-colors ${isOpen ? 'border-gold/50 shadow-md' : 'border-gold/15'}`}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? -1 : i)}
                aria-expanded={isOpen}
                aria-controls={`faq-${i}`}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="font-display text-lg text-emerald-900">{it.q}</span>
                <motion.span animate={{ rotate: isOpen ? 45 : 0 }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-gold text-lg leading-none" aria-hidden="true">
                  +
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}>
                    <p className="px-5 pb-5 font-body text-ink/75 leading-relaxed">{it.a}</p>
                    {it.call && config.dayContact?.phone && (
                      <a
                        href={`tel:${config.dayContact.phone}`}
                        className="mx-5 mb-5 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2 font-display text-sm text-white hover:bg-emerald-900 transition-colors"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
                        </svg>
                        {it.call} {config.dayContact.phone}
                      </a>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
    </section>
  )
}
