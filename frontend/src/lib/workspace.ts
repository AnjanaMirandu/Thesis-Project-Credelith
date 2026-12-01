import { useEffect, useState } from 'react'
import api, { errorMessage } from './api'
import { credentialPayload } from './privacy'
import { locale, t } from './i18n'
import { useRefreshOnReturn } from './useRefreshOnReturn'

export type Credential = { id: string; user_id: string; payload_json: string; issued_at: string; expires_at: string | null; revoked: number | boolean }
export type HistoryEvent = { id: string; credential_id: string; verifier: string; verification_status: string; attributes_shared: number; attributes?: string[]; created_at: string }
export type Student = { id: string; email: string; role: string; created_at: string }
export type CredentialStatus = 'active' | 'expired' | 'revoked' | 'unknown'

// SQLite timestamps are UTC even when they do not contain a timezone suffix.
export function timestamp(value?: string | null): number {
  if (!value) return NaN
  const normalized = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(?:\.\d+)?$/.test(value) ? value.replace(' ', 'T') + 'Z' : value
  return Date.parse(normalized)
}
export function formatDate(value?: string | null, time = false): string {
  const date = timestamp(value)
  if (!Number.isFinite(date)) return t('Not available')
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric', ...(!time && /^\d{4}-\d\d-\d\d$/.test(value || '') ? { timeZone:'UTC' } : {}), ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } as const : {}) }).format(date)
}
export function credentialStatus(credential: Credential, now = Date.now()): CredentialStatus {
  if (credential.revoked === true || Number(credential.revoked) === 1) return 'revoked'
  if (!credential.expires_at) return 'active'
  const expiry = timestamp(credential.expires_at)
  return !Number.isFinite(expiry) ? 'unknown' : expiry <= now ? 'expired' : 'active'
}
export function credentialCounts(credentials: Credential[], now = Date.now()) {
  const counts = { active: 0, expired: 0, revoked: 0, unknown: 0, expiring: 0 }
  for (const credential of credentials) {
    const state = credentialStatus(credential, now)
    counts[state]++
    if (state === 'active' && timestamp(credential.expires_at) <= now + 30 * 86400000) counts.expiring++
  }
  return counts
}
export function text(value: unknown, fallback = ''): string { return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback }
export function credentialTitle(credential: Credential): string {
  const payload = credentialPayload(credential)
  return payload.documentType === 'enrolment' ? t('Enrolment confirmation') : text(payload.documentTitle) || text(payload.degree) || text(payload.programme) || t('Academic credential')
}
export function fieldName(value: string): string {
  const fields: Record<string, string> = { fullName:'Full name', studentId:'Student ID', programme:'Programme', degree:'Degree', studyYear:'Study year', graduationYear:'Graduation year', qualificationLevel:'Qualification level', university:'Institution', status:'Status', email:'Email address', documentType:'Document type', documentTitle:'Document title' }
  return t(fields[value] || value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()))
}
export function newest<T>(records: T[], getDate: (record: T) => string): T[] {
  return [...records].sort((a, b) => (timestamp(getDate(b)) || 0) - (timestamp(getDate(a)) || 0))
}
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer) }, [])
  return now
}
export function useWorkspaceData(role: 'student' | 'admin') {
  const [data, setData] = useState<{ credentials: Credential[]; history: HistoryEvent[]; students: Student[] }>({ credentials: [], history: [], students: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedAt, setLoadedAt] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  useRefreshOnReturn(() => setRevision(value => value + 1))
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    const endpoints = role === 'admin' ? ['/api/admin/credentials', '/api/admin/students'] : ['/api/student/credentials', '/api/history/me']
    Promise.all(endpoints.map(endpoint => api.get(endpoint, { signal: controller.signal })))
      .then(([credentials, other]) => {
        if (controller.signal.aborted) return
        setData({ credentials: credentials.data, history: role === 'student' ? other.data : [], students: role === 'admin' ? other.data : [] })
        setLoadedAt(new Date().toISOString())
      })
      .catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure, 'Unable to load your workspace. Please try again.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [role, revision])
  return { ...data, loading, error, loadedAt, refresh: () => setRevision(value => value + 1), revision }
}
