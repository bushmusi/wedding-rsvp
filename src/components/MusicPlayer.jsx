import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { config } from '../config'

const VOLUME = 40 // 0–100

/** Ask the player to start. Call it straight from a tap/click so browsers allow sound. */
export const startMusic = () => window.dispatchEvent(new CustomEvent('wedding-start-music'))

// Loads the YouTube IFrame API once.
let ytApi
function loadYouTubeApi() {
  if (ytApi) return ytApi
  ytApi = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev && prev()
      resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    document.head.appendChild(s)
  })
  return ytApi
}

/** One interface over a YouTube video or an audio file: play(), pause(), and a playing callback. */
function useSource(onPlaying) {
  const ref = useRef(null)
  const hostRef = useRef(null)
  const audioRef = useRef(null)
  const music = config.music || {}

  useEffect(() => {
    let disposed = false
    if (music.youtube) {
      let player
      let ready = false
      let wanted = false
      ref.current = {
        play: () => {
          wanted = true
          if (ready) player.playVideo()
        },
        pause: () => {
          wanted = false
          if (ready) player.pauseVideo()
        },
      }
      loadYouTubeApi().then((YT) => {
        if (disposed || !hostRef.current) return
        player = new YT.Player(hostRef.current, {
          videoId: music.youtube,
          width: 200,
          height: 200,
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3 },
          events: {
            onReady: () => {
              ready = true
              player.setVolume(VOLUME)
              if (wanted) player.playVideo()
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.PLAYING) onPlaying(true)
              else if (e.data === YT.PlayerState.PAUSED) onPlaying(false)
              else if (e.data === YT.PlayerState.ENDED) {
                player.seekTo(0, true) // loop
                player.playVideo()
              }
            },
            onError: () => onPlaying(false),
          },
        })
      })
      return () => {
        disposed = true
        try {
          player?.destroy()
        } catch {}
      }
    }
    if (music.file) {
      const audio = audioRef.current
      audio.volume = VOLUME / 100
      audio.loop = true
      const on = () => onPlaying(true)
      const off = () => onPlaying(false)
      audio.addEventListener('playing', on)
      audio.addEventListener('pause', off)
      ref.current = { play: () => audio.play().catch(off), pause: () => audio.pause() }
      return () => {
        audio.pause()
        audio.removeEventListener('playing', on)
        audio.removeEventListener('pause', off)
      }
    }
  }, [music.youtube, music.file, onPlaying])

  const el = music.youtube ? (
    // Kept on the page but invisible: only the sound is used.
    <div aria-hidden="true" style={{ position: 'fixed', left: 0, bottom: 0, width: 200, height: 200, opacity: 0, pointerEvents: 'none', zIndex: -1, overflow: 'hidden' }}>
      <div ref={hostRef} />
    </div>
  ) : (
    <audio ref={audioRef} preload="auto" src={music.file} />
  )
  return [ref, el]
}

/**
 * Background music. Mounted before the envelope opens so the song is loaded;
 * startMusic() (called on the envelope tap) starts it. A floating button pauses/plays.
 */
export default function MusicPlayer({ show }) {
  const [playing, setPlaying] = useState(false)
  const [source, el] = useSource(setPlaying)
  const pausedByUser = useRef(false)

  useEffect(() => {
    const start = () => {
      if (!pausedByUser.current) source.current?.play()
    }
    // If the browser blocked the first start, the guest's next tap starts it.
    const retry = () => {
      if (!pausedByUser.current && !playingRef.current) source.current?.play()
    }
    const pause = () => source.current?.pause()
    const resume = () => !pausedByUser.current && source.current?.play()
    window.addEventListener('wedding-start-music', start)
    window.addEventListener('wedding-pause-music', pause)
    window.addEventListener('wedding-resume-music', resume)
    let armed = false
    const arm = () => {
      if (armed) return
      armed = true
      document.addEventListener('pointerdown', retry, { once: true })
    }
    window.addEventListener('wedding-start-music', arm)
    return () => {
      window.removeEventListener('wedding-start-music', start)
      window.removeEventListener('wedding-start-music', arm)
      window.removeEventListener('wedding-pause-music', pause)
      window.removeEventListener('wedding-resume-music', resume)
      document.removeEventListener('pointerdown', retry)
    }
  }, [source])

  const playingRef = useRef(playing)
  playingRef.current = playing

  const toggle = (e) => {
    e.stopPropagation()
    if (playing) {
      pausedByUser.current = true
      source.current?.pause()
      setPlaying(false)
    } else {
      pausedByUser.current = false
      source.current?.play()
    }
  }

  return (
    <>
      {el}
      <AnimatePresence>
        {show && (
          <motion.button
            key="music-btn"
            type="button"
            initial={{ opacity: 0, scale: 0.7, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: 20 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            onClick={toggle}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={playing ? 'Pause music' : 'Play music'}
            title={playing ? 'Pause music' : 'Play music'}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.93 }}
            style={{
              position: 'fixed',
              bottom: '1.5rem',
              right: '1.5rem',
              zIndex: 9999,
              width: '3rem',
              height: '3rem',
              borderRadius: '50%',
              border: '1.5px solid rgba(201,162,39,0.6)',
              background: 'rgba(251,248,240,0.88)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              boxShadow: '0 4px 20px rgba(100,70,10,0.18)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#7C4F12',
            }}
          >
            {playing ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="5" y="4" width="4" height="16" rx="1.2" />
                <rect x="15" y="4" width="4" height="16" rx="1.2" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7z" />
              </svg>
            )}
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {show && playing && (
          <motion.div
            key="music-pulse"
            initial={{ opacity: 0, scale: 1 }}
            animate={{ opacity: [0, 0.55, 0], scale: [1, 1.45, 1] }}
            transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
            style={{ position: 'fixed', bottom: '1.35rem', right: '1.35rem', width: '3.3rem', height: '3.3rem', borderRadius: '50%', border: '1.5px solid rgba(201,162,39,0.55)', zIndex: 9998, pointerEvents: 'none' }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
