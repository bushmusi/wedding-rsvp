import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { config } from '../config'
import { useGuest } from '../guest'
import TornEdge from './TornEdge'

const TelegramIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
)

/** Guests send their photos to the couple through the Telegram bot only. */
export default function Telegram() {
  const { t } = useTranslation()
  const { settings, event, kindLoading } = useGuest()
  const bot = settings?.telegramBot || config.telegramHandle
  // Not shown to lunch guests (and not until we know which kind of guest this is)
  if (!bot || !event.photos || kindLoading) return null
  const link = `https://t.me/${bot}`
  const steps = [t('telegram.step1', { bot }), t('telegram.step2'), t('telegram.step3')]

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
        <p className="mx-auto mb-8 max-w-md font-body text-base leading-relaxed text-ink/80 sm:text-lg">{t('telegram.request')}</p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="rounded-2xl border border-gold/25 bg-white p-5 text-left shadow-sm sm:p-7"
        >
          <h3 className="mb-4 text-center font-display text-lg text-emerald-900 sm:text-xl">{t('telegram.howTitle')}</h3>
          <ol className="space-y-3">
            {steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-800 font-display text-sm text-white">{i + 1}</span>
                <span className="pt-0.5 font-body text-base leading-snug text-ink/85">{step}</span>
              </li>
            ))}
          </ol>

          <div className="mt-6 text-center">
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#2A9FD8] px-6 py-3 font-display text-base text-white shadow-md transition-colors hover:bg-[#2388BA]"
            >
              <TelegramIcon className="h-5 w-5" />
              {t('telegram.button', { bot })}
            </a>
          </div>

          <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 font-body text-sm leading-relaxed text-emerald-900">{t('telegram.tip')}</p>
          <p className="mt-3 text-center font-body text-sm text-ink/60">{t('telegram.note')}</p>
        </motion.div>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 right-0 z-[48] translate-y-[95%]">
        <TornEdge color="#FBF8F3" inset={false} shadow={false} />
      </div>
    </section>
  )
}
