import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useEvent } from '../guest'
import TornEdge from './TornEdge'

export default function Location() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'am' ? 'am' : 'en'
  const { venues } = useEvent()
  const many = venues.length > 1
  return (
    <section id="location" className="relative bg-white px-4 sm:px-6 pt-12 sm:pt-16 pb-12 sm:pb-16 text-center overflow-visible z-[20]">
      <div className="relative z-[40] mx-auto w-full max-w-2xl">
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="font-script text-2xl sm:text-3xl lg:text-4xl text-gold relative z-[40]"
        >
          {t('location.title')}
        </motion.h2>
        <motion.svg
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          viewBox="0 0 320 125"
          className="mx-auto mt-4 sm:mt-6 w-full max-w-[220px] text-gold relative z-[40]"
          aria-hidden="true"
        >
          <path d="M160 12v15M154 18h12" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M145 45l15-18 15 18v35h-30zM151 80V61a9 9 0 0118 0v19" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="160" cy="51" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M42 88h236" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M42 88l-7-3 7 3-7 3M278 88l7-3-7 3 7 3M78 88c-10-2-12-8-5-11 7-3 12 4 8 9-4 5-11 5-16 1M242 88c10-2 12-8 5-11-7-3-12 4-8 9 4 5 11 5 16 1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.svg>
        {venues.map((v, i) => (
          <motion.div
            key={v.key}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className={i > 0 ? 'mt-12 sm:mt-14' : 'mt-2'}
          >
            {many && <p className="font-display text-[11px] sm:text-xs uppercase tracking-[0.3em] text-champagne relative z-[40]">{v.label[lang]}</p>}
            <p className="mt-1 font-display text-base sm:text-lg leading-snug text-ink/90 relative z-[40]">{v.name[lang]}</p>
            <p className="mt-0.5 font-body text-sm sm:text-base leading-snug text-ink/70 relative z-[40]">{v.address[lang]}</p>
            {v.mapsEmbed && (
              <iframe
                title={v.name[lang]}
                src={v.mapsEmbed}
                className="relative z-[30] mx-auto mt-4 w-full max-w-2xl h-[300px] sm:h-[380px] rounded-2xl border-2 border-gold/60 shadow-md"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            )}
            <div className="mt-4">
              {v.mapsLink ? (
                <a
                  href={v.mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full border border-gold bg-gold/10 hover:bg-gold hover:text-white text-gold font-body text-sm font-medium transition-all duration-300 shadow-sm relative z-[35]"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-[#EA4335] shrink-0" aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z" />
                  </svg>
                  <span>{t('location.openInMaps')}</span>
                </a>
              ) : (
                <p className="font-body text-sm italic text-ink/50">{t('location.noMap')}</p>
              )}
            </div>
          </motion.div>
        ))}
      </div>
      <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 translate-y-[95%] z-[48] pointer-events-none">
        <TornEdge color="#ffffff" inset={false} shadow={false} />
      </div>
    </section>
  )
}
