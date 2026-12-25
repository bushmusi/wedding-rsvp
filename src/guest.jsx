import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getInvite, getPublicConfig } from './api'
import { eventFor } from './config'

const GuestContext = createContext(null)

/** Reads ?g=<code> from the URL, loads that personal invitation and the public RSVP settings. */
export function GuestProvider({ children }) {
  const [code] = useState(() => {
    // Personal links look like /abebe-kebede; older ones like /?g=abc123 still work
    const seg = decodeURIComponent(window.location.pathname.split('/')[1] || '')
    const c = /^[a-z0-9-]{2,60}$/i.test(seg) ? seg : new URLSearchParams(window.location.search).get('g') || ''
    return c.trim().toLowerCase().slice(0, 60)
  })
  const [invite, setInvite] = useState(null)
  const [inviteError, setInviteError] = useState(false)
  const [settings, setSettings] = useState(null)

  const refresh = useCallback(async () => {
    try {
      setSettings(await getPublicConfig())
    } catch {
      setSettings({ rsvpOpen: true, deadline: null, allowOpenRsvp: true, offline: true })
    }
    if (code) {
      try {
        setInvite(await getInvite(code))
        setInviteError(false)
      } catch {
        setInviteError(true)
      }
    }
  }, [code])

  useEffect(() => {
    refresh()
  }, [refresh])

  // The kind of guest decides the date, program and places shown (the general link shows the full program).
  // While a personal link is still loading we don't know the kind yet.
  const kindLoading = !!code && !invite && !inviteError
  // Church and lunch places can be changed in admin (settings.venues)
  const venues = settings?.venues
  const event = useMemo(() => eventFor(invite?.kind, venues), [invite?.kind, venues])

  return <GuestContext.Provider value={{ code, invite, inviteError, settings, refresh, event, kindLoading }}>{children}</GuestContext.Provider>
}

export const useGuest = () => useContext(GuestContext)
/** Date, program, places and calendar for this guest's kind of invitation. */
export const useEvent = () => useContext(GuestContext).event
