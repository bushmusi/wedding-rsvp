import { useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'

export default function Footer() {
  const { t, i18n } = useTranslation()
  const dev = config.developer
  const devName = dev && (i18n.language === 'am' ? dev.name.am : dev.name.en)
  const socials = [
    ['Instagram', config.instagram],
    ['Facebook', config.facebook],
  ].filter(([, href]) => href)

  return (
    <footer className="relative bg-[#10261F] px-4 sm:px-6 pt-24 sm:pt-32 pb-28 sm:pb-28 text-center text-white overflow-visible">
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.8 }}>
        <p className="mx-auto max-w-sm font-body italic text-sm sm:text-base text-white/90 relative z-[40]">{t('footer.verse')}</p>
        {config.contactEmail && (
          <div className="mt-6 sm:mt-8 relative z-[40]">
            <p className="font-display text-xs sm:text-sm uppercase tracking-widest text-goldLight">{t('footer.contactTitle')}</p>
            <a href={`mailto:${config.contactEmail}`} className="mt-1 inline-block font-body text-sm sm:text-base underline text-white/80 hover:text-goldLight transition-colors">
              {config.contactEmail}
            </a>
          </div>
        )}
        {socials.length > 0 && (
          <div className="mt-4 sm:mt-6 flex justify-center gap-4 relative z-[40]" aria-label={t('footer.social')}>
            {socials.map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="text-xs sm:text-sm font-body text-white/70 hover:text-goldLight transition-colors">
                {label}
              </a>
            ))}
          </div>
        )}
        <ShareButton />
        <p className="mt-6 sm:mt-8 text-[0.65rem] sm:text-xs font-body text-white/50 relative z-[40]">{t('footer.copyright')}</p>
        {dev && (
          <p className="mt-2 text-[0.65rem] sm:text-xs font-body text-white/50 relative z-[40]">
            {t('footer.madeBy')} {devName}
            {dev.telegram && (
              <>
                {' · '}
                <a href={`https://t.me/${dev.telegram}`} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-2 hover:text-goldLight transition-colors">
                  Telegram @{dev.telegram}
                </a>
              </>
            )}
          </p>
        )}
      </motion.div>
    </footer>
  )
}

function ShareButton() {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const data = { title: t('meta.title'), text: t('share.text'), url: window.location.href }
    if (navigator.share) {
      try {
        await navigator.share(data)
      } catch {}
      return
    }
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }
  return (
    <div className="mt-8 relative z-[40]">
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-2 rounded-full border border-goldLight/50 px-6 py-2.5 font-display text-sm tracking-wide text-goldLight hover:bg-goldLight hover:text-emerald-900 transition-colors"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
        </svg>
        {copied ? t('share.copied') : t('share.button')}
      </button>
    </div>
  )
}
