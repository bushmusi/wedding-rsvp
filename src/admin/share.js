import i18n from '../i18n'
import { config, dates, formatDay } from '../config'

export const inviteLink = (code) => `${window.location.origin}/${code}`

/** Ethiopian numbers → international format for WhatsApp (09xxxxxxxx → 2519xxxxxxxx). */
export function intlPhone(phone) {
  let d = String(phone || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length === 10 && d.startsWith('0')) d = `251${d.slice(1)}`
  else if (d.length === 9 && (d.startsWith('9') || d.startsWith('7'))) d = `251${d}`
  return d
}

export function messageFor(invite, kind, deadline) {
  const lang = invite.lang === 'en' ? 'en' : 'am'
  const t = i18n.getFixedT(lang)
  const couple = lang === 'am' ? `${config.partner1.am} እና ${config.partner2.am}` : `${config.partner1.en} & ${config.partner2.en}`
  return t(`remind.${kind}`, {
    name: invite.name,
    couple,
    date: lang === 'am' ? dates.amLong : dates.enLong,
    deadline: formatDay(deadline, lang) || '—',
    link: inviteLink(invite.code),
    interpolation: { escapeValue: false },
  })
}

export function shareTargets(invite, kind, deadline) {
  const text = messageFor(invite, kind, deadline)
  const phone = intlPhone(invite.phone)
  const link = inviteLink(invite.code)
  return {
    text,
    whatsapp: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text.replace(link, '').trim())}`,
    sms: invite.phone ? `sms:${String(invite.phone).replace(/[^\d+]/g, '')}?&body=${encodeURIComponent(text)}` : null,
  }
}
