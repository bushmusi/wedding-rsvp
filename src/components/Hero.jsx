import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'
import { useEvent } from '../guest'
import TornEdge from './TornEdge'

export default function Hero() {
  const { t, i18n } = useTranslation()
  const { kind, dates } = useEvent()
  const eyebrow = kind === 'lunch' ? t('hero.eyebrow_lunch') : t('hero.eyebrow')
  return (
    <section
      id="hero"
      aria-label={eyebrow}
      className="relative flex flex-col justify-end items-center min-h-screen px-4 sm:px-6 pb-16 sm:pb-20 bg-white overflow-hidden select-none"
    >
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none flex justify-center items-center">
        <img src={config.heroImage} alt="" aria-hidden="true" className="hidden md:block absolute inset-0 w-full h-full object-cover blur-3xl scale-110 opacity-60 brightness-75 select-none" />
        <motion.img
          src={config.heroImage}
          alt={t('meta.title')}
          initial={{ scale: 1.12 }}
          animate={{ scale: 1 }}
          transition={{ duration: 18, ease: 'easeOut' }}
          className="w-full h-full object-cover object-[50%_20%] md:object-contain select-none relative z-[1]"
        />
        <div className="absolute inset-x-0 top-0 h-28 z-[2]" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 100%)' }} aria-hidden="true" />
        <div
          className="absolute inset-x-0 bottom-0 top-[40%] z-[2]"
          style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(8,28,22,0.3) 25%, rgba(8,28,22,0.68) 65%, rgba(8,28,22,0.92) 100%)' }}
          aria-hidden="true"
        />
      </div>


      <div className="relative z-[30] w-full flex flex-col items-center text-center max-w-lg mt-auto">
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="font-display text-xs sm:text-[13px] font-bold tracking-[0.3em] uppercase text-[#F3E5C8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
        >
          {eyebrow}
        </motion.p>
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-1 font-display italic text-sm sm:text-base tracking-[0.08em] text-white/90 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
        >
          {i18n.language === 'am' ? dates.amShort : dates.enShort}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.3 }}
          className="mt-2 sm:mt-3 font-script text-[46px] sm:text-6xl md:text-7xl leading-[1.14] text-[#F3E3BF] whitespace-pre-line"
          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95), 0 4px 24px rgba(0,0,0,0.85), 0 0 35px rgba(216,188,134,0.35)' }}
        >
          {t('hero.names')}
        </motion.h1>
        <motion.button
          type="button"
          onClick={() => document.getElementById('welcome')?.scrollIntoView({ behavior: 'smooth' })}
          className="mt-3 sm:mt-4 inline-flex flex-col items-center gap-1 text-white/90 hover:text-white transition-colors drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
          animate={{ y: [0, 5, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
        >
          <span className="font-script text-lg sm:text-xl text-[#F5ECD7]">{t('hero.scrollDown')}</span>
          <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#F5ECD7]" aria-hidden="true">
            <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
        </motion.button>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, delay: 0.35 }}
          className="mt-4 sm:mt-5 max-w-md text-center font-body italic text-[14px] sm:text-[15.5px] leading-relaxed text-white/95 whitespace-pre-line px-2 font-medium"
          style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.95), 0 0 15px rgba(0,0,0,0.8)' }}
        >
          {t('hero.verse')}
        </motion.p>
      </div>
      <TornEdge color="#FBF8F3" />
    </section>
  )
}
