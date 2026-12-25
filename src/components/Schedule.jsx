import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import TornEdge from './TornEdge'
import { useEvent } from '../guest'

const ROSE = 52

export default function Schedule() {
  const { t, i18n } = useTranslation()
  const { schedule } = useEvent()
  const items = i18n.language === 'am' ? schedule.am : schedule.en
  const listRef = useRef(null)
  const firstRef = useRef(null)
  const lastRef = useRef(null)
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(0)

  const measure = useCallback(() => {
    if (!listRef.current || !firstRef.current || !lastRef.current) return
    const center = (el) => {
      const a = el.getBoundingClientRect()
      const b = listRef.current.getBoundingClientRect()
      return a.top + a.height / 2 - b.top
    }
    setStart(center(firstRef.current) - ROSE / 2)
    setEnd(center(lastRef.current) - ROSE / 2)
  }, [])

  useLayoutEffect(() => {
    measure()
    document.fonts?.ready?.then(measure)
    let ro
    if (typeof ResizeObserver !== 'undefined' && listRef.current) {
      ro = new ResizeObserver(() => measure())
      ro.observe(listRef.current)
    }
    window.addEventListener('resize', measure)
    return () => {
      ro && ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [items.length, measure])

  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 0.7', 'end 0.5'] })
  const smooth = useSpring(scrollYProgress, { stiffness: 100, damping: 25, restDelta: 0.001 })
  const y = useTransform(smooth, [0, 1], [start, end], { clamp: true })
  const lineTop = start > 0 ? `${start + ROSE / 2}px` : '0px'
  const lineBottom = end > 0 && listRef.current ? `${Math.max(0, listRef.current.offsetHeight - (end + ROSE / 2))}px` : '0px'

  return (
    <section className="relative bg-[#FBF8F3] px-4 sm:px-6 pt-10 sm:pt-12 pb-28 sm:pb-32 text-center">
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.7 }}
        className="mt-2 font-script text-3xl sm:text-4xl lg:text-5xl relative z-[40]"
        style={{ color: '#1F4D3F', textShadow: '0 1px 2px rgba(201,164,106,0.15)' }}
      >
        <span aria-hidden="true">❧ </span>
        {t('schedule.title')}
        <span aria-hidden="true"> ❧</span>
      </motion.h2>

      <div className="relative z-[40] mx-auto mt-6 sm:mt-8 w-full" style={{ maxWidth: 'clamp(320px, 55vw, 520px)' }}>
        <div
          className="absolute"
          aria-hidden="true"
          style={{
            left: 'calc(35% + 0.75rem + 8px)',
            transform: 'translateX(-50%)',
            top: lineTop,
            bottom: lineBottom,
            width: '1px',
            background: start > 0 ? 'rgba(201,164,106,0.55)' : 'linear-gradient(to bottom, transparent, rgba(201,164,106,0.55) 8%, rgba(201,164,106,0.55) 92%, transparent)',
          }}
        />
        <ol ref={listRef} style={{ position: 'relative', listStyle: 'none', margin: 0, padding: 0 }}>
          <motion.div
            aria-hidden="true"
            style={{ position: 'absolute', left: 'calc(35% + 0.75rem + 8px)', top: 0, x: '-50%', y, width: ROSE, height: ROSE, zIndex: 30, pointerEvents: 'none' }}
          >
            <img
              src="/assets/schedule-rose.webp"
              alt=""
              draggable="false"
              style={{ width: '100%', height: '100%', objectFit: 'contain', mixBlendMode: 'multiply', filter: 'drop-shadow(0 4px 10px rgba(120,60,60,0.22))' }}
            />
          </motion.div>
          {items.map((item, i) => {
            const time = typeof item.time === 'string' && !item.time.includes('\n') ? item.time.replace(/^(\d{1,2}:\d{2})\s+(.+)$/, '$1\n$2') : item.time
            return (
              <li key={i} style={{ position: 'relative', display: 'grid', gridTemplateColumns: '35% auto 1fr', alignItems: 'center', gap: '0.75rem', padding: '1.25rem 0' }}>
                <motion.span
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.6, delay: i * 0.1 }}
                  className="font-display text-right"
                  style={{ fontSize: 'clamp(1.4rem, 3vw, 1.8rem)', color: '#2D2D2D', fontWeight: 500, whiteSpace: 'pre-line', lineHeight: 1.25 }}
                >
                  {time}
                </motion.span>
                <motion.span
                  ref={i === 0 ? firstRef : i === items.length - 1 ? lastRef : null}
                  initial={{ opacity: 0, scale: 0.6 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  aria-hidden="true"
                  style={{ position: 'relative', zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16, flexShrink: 0 }}
                >
                  <span style={{ display: 'block', width: 9, height: 9, background: '#C9A46A', transform: 'rotate(45deg)', boxShadow: '0 0 0 2px rgba(201,164,106,0.3)' }} />
                </motion.span>
                <motion.span
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.6, delay: i * 0.1 }}
                  className="font-body text-left"
                  style={{ fontSize: 'clamp(1.3rem, 2.5vw, 1.5rem)', color: '#2D2D2D', lineHeight: 1.35 }}
                >
                  {item.label}
                </motion.span>
              </li>
            )
          })}
        </ol>
      </div>
      <TornEdge color="#FFFFFF" height="4.5rem" />
    </section>
  )
}
