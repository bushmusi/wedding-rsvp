import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MotionConfig } from 'framer-motion'
import { config } from './config'
import Header from './components/Header'
import Envelope from './components/Envelope'
import ScrollProgress from './components/ScrollProgress'
import SectionNav from './components/SectionNav'
import Hero from './components/Hero'
import Welcome from './components/Welcome'
import Countdown from './components/Countdown'
import Schedule from './components/Schedule'
import Location from './components/Location'
import Telegram from './components/Telegram'
import Rsvp from './components/Rsvp'
import Gallery from './components/Gallery'
import Wishes from './components/Wishes'
import Footer from './components/Footer'
import Faq from './components/Faq'
import MusicPlayer, { startMusic } from './components/MusicPlayer'

export default function App() {
  const { i18n, t } = useTranslation()
  const [opened, setOpened] = useState(false)
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    document.documentElement.lang = i18n.language
    document.title = t('meta.title')
    const meta = document.querySelector('meta[name="description"]')
    if (meta) meta.setAttribute('content', t('meta.description'))
  }, [i18n.language, t])

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Header />
      {!opened && <Envelope onOpening={() => {
            startMusic() // inside the tap, so the browser allows sound
            setOpening(true)
          }} onOpen={() => setOpened(true)} />}
      <main
        id="main-content"
        className={`relative transition-opacity duration-700 ${opened ? 'opacity-100' : 'opacity-0 pointer-events-none h-0'}`}
        style={{ overflowX: 'hidden' }}
        aria-hidden={!opened}
      >
        {opening && (
          <>
            <Hero />
            <Welcome />
            <Countdown />
            <Schedule />
            <Location />
            <Telegram />
            <Rsvp />
            <Gallery />
            <Wishes />
            <Faq />
            <Footer />
          </>
        )}
      </main>
      {opened && (
        <>
          <ScrollProgress />
          <SectionNav />
        </>
      )}
      {(config.music?.youtube || config.music?.file) && <MusicPlayer show={opening} />}
    </MotionConfig>
  )
}
