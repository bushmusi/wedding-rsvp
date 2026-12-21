import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en'
import am from './locales/am'

let saved = null
try {
  saved = localStorage.getItem('wedding_language')
} catch {}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, am: { translation: am } },
  lng: saved || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18n
