import { t, useLanguage } from '../lib/i18n'
import { useState } from 'react'
import api, { errorMessage } from '../lib/api'
import { credentialPayload } from '../lib/privacy'
import { Credential, credentialStatus, credentialTitle, formatDate, newest, text } from '../lib/workspace'
import { EmptyState, Icon, StatusBadge } from './WorkspaceUI'

export default function AdminCredentialsList({ credentials, now, onRevoked }: { credentials: Credential[]; now: number; onRevoked: () => void }) {
  useLanguage()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const filtered = newest(credentials, credential => credential.issued_at).filter(credential => (filter === 'all' || credentialStatus(credential, now) === filter) && `${credential.id} ${credential.user_id} ${Object.values(credentialPayload(credential)).map(value => text(value)).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()))
  async function revoke(id: string) {
    if (busy || !window.confirm(t('Revoke this credential? Existing verification links will no longer show its attributes.'))) return
    setBusy(id); setError('')
    try { await api.post('/api/revocation/revoke', { credentialId: id, reason: 'Revoked by administrator' }); onRevoked() }
    catch (failure) { setError(errorMessage(failure, 'Unable to revoke this credential.')) }
    finally { setBusy(null) }
  }
  return <div>
    <div className="workspace-toolbar"><div className="search-field"><Icon name="search"/><input type="search" aria-label={t("Search credential records")} placeholder={t("Search name, programme or reference")} value={search} onChange={event => setSearch(event.target.value)}/></div><label className="filter-label">{t("Status")}<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">{t("All statuses")}</option><option value="active">{t("Active")}</option><option value="expired">{t("Expired")}</option><option value="revoked">{t("Revoked")}</option><option value="unknown">{t("Check expiry")}</option></select></label><span className="result-count" role="status">{t('Results: {count}', {count:filtered.length})}</span></div>
    {error && <div role="alert" className="notice notice-error">{t(error)}</div>}
    {filtered.length === 0 ? <EmptyState title={credentials.length ? t("No matching records") : t("No credentials issued yet")}/> : <ul className="admin-record-list">{filtered.map(credential => <li key={credential.id}><div className="admin-record-copy"><strong>{text(credentialPayload(credential).fullName, t("Credential holder"))}</strong><p>{credentialTitle(credential)}{credentialPayload(credential).programme ? ` · ${text(credentialPayload(credential).programme)}` : ''}</p><small>{t("Issued") + " "}{formatDate(credential.issued_at)} · {credential.expires_at ? t('Expires {date}', {date:formatDate(credential.expires_at)}) : t("No expiry date")}</small><details><summary>{t("Record references")}</summary><dl><dt>{t("Credential")}</dt><dd>{credential.id}</dd><dt>{t("Student account")}</dt><dd>{credential.user_id}</dd></dl></details></div><div className="admin-record-actions"><StatusBadge credential={credential} now={now}/>{credentialStatus(credential, now) !== 'revoked' && <button className="danger-button" disabled={busy !== null} onClick={() => revoke(credential.id)}>{busy === credential.id ? t("Revoking…") : t("Revoke")}</button>}</div></li>)}</ul>}
  </div>
}
