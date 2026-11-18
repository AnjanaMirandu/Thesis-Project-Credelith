import { useSyncExternalStore } from 'react'
import lithuanian from '../data/translations-lt.json'
import discoveryLithuanian from '../data/discovery-lt.json'
import decisionLithuanian from '../data/university-decisions-lt.json'
import studentToolsLithuanian from '../data/student-tools-lt.json'

export type Language = 'en' | 'lt'
export const LANGUAGE_KEY = 'ppdacv.language'
const translations: Record<string, string> = {...lithuanian,...discoveryLithuanian,...decisionLithuanian,...studentToolsLithuanian}
let language: Language = 'en'
const listeners = new Set<() => void>()
export function getLanguage(): Language { return language }
export function locale(): string { return language === 'lt' ? 'lt-LT' : 'en-GB' }
// Translate interface text only. Credential values, identifiers and reference
// source titles remain original records, never rewritten by the language switch.
export function t(source: string, values: Record<string, string | number> = {}): string {
  const template = language === 'lt' ? translations[source] || source : source
  return template.replace(/\{(\w+)\}/g, (match, name) => Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match)
}
function updateDocument() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = language
  document.title = t('Credelith | Academic credentials, personal control')
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('Credelith helps you manage academic credentials, choose which details to share, and verify shared records.'))
}
export function setLanguage(value: Language) {
  if (value !== 'en' && value !== 'lt') return
  language = value
  try { localStorage.setItem(LANGUAGE_KEY, value) } catch { /* Language still works when storage is unavailable. */ }
  updateDocument()
  listeners.forEach(listener => listener())
}
export function initializeLanguage() {
  let saved: string | null = null
  try { saved = localStorage.getItem(LANGUAGE_KEY) } catch { /* Use browser preference. */ }
  const browserLanguages = typeof navigator === 'undefined' ? [] : navigator.languages || [navigator.language]
  language = saved === 'lt' || saved === 'en' ? saved : browserLanguages[0]?.toLowerCase().startsWith('lt') ? 'lt' : 'en'
  updateDocument()
}
export function useLanguage(): Language {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, getLanguage, getLanguage)
}
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== LANGUAGE_KEY) return
  if (event.newValue === 'en' || event.newValue === 'lt') { language = event.newValue; updateDocument(); listeners.forEach(listener => listener()) }
})
