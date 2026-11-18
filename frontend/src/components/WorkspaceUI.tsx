import { t, useLanguage } from '../lib/i18n'
import { ReactNode } from 'react'
import { Credential, credentialStatus } from '../lib/workspace'

export function Icon({ name = 'record' }: { name?: 'record' | 'shield' | 'activity' | 'people' | 'arrow' | 'clock' | 'refresh' | 'search' }) {
  const paths = {
    record: <><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,
    activity: <path d="M3 12h4l3-8 4 16 3-8h4"/>,
    people: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6M21 21v-3a6 6 0 0 0-3-5"/></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 8a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3"/></>,
    search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  }
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
export function WorkspaceHeader({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  useLanguage()
  return <header className="workspace-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="workspace-description">{description}</p></div><div className="heading-actions">{children}</div></header>
}
export function RefreshButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  useLanguage()
  return <button className="secondary-link refresh-button" onClick={onClick} disabled={loading}><Icon name="refresh"/>{loading ? t("Refreshing…") : t("Refresh")}</button>
}
export function Metric({ label, value, detail, icon, tone = 'indigo' }: { label: string; value: number | string; detail: string; icon: Parameters<typeof Icon>[0]['name']; tone?: 'indigo' | 'teal' | 'amber' | 'rose' }) {
  useLanguage()
  return <div className={`metric-card tone-${tone}`}><div className="metric-top"><span>{t(label)}</span><span className="metric-icon"><Icon name={icon}/></span></div><strong>{value}</strong><p>{t(detail)}</p></div>
}
export function LoadState({ loading, error, retry }: { loading: boolean; error: string; retry: () => void }) {
  useLanguage()
  if (error) return <div role="alert" className="workspace-error"><div><strong>{t("Workspace unavailable")}</strong><p>{t(error)}</p></div><button className="secondary-link" onClick={retry}>{t("Try again")}</button></div>
  if (loading) return <div className="loading-workspace" role="status"><span className="loading-dot"/>{t("Loading your records…")}</div>
  return null
}
export function StatusBadge({ credential, now }: { credential: Credential; now?: number }) {
  useLanguage()
  const state = credentialStatus(credential, now)
  return <span className={`status-badge status-${state}`}><span/>{t(state === 'unknown' ? 'Check expiry' : state[0].toUpperCase() + state.slice(1))}</span>
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  useLanguage()
  return <div className="workspace-empty"><span className="empty-icon"><Icon name="record"/></span><h3>{title}</h3>{children && <p>{children}</p>}</div>
}
