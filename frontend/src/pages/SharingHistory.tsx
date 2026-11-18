import { t, useLanguage } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { credentialTitle, fieldName, formatDate, newest, useWorkspaceData } from '../lib/workspace'
import { EmptyState, Icon, LoadState, RefreshButton, WorkspaceHeader } from '../components/WorkspaceUI'

export default function SharingHistory() {
  useLanguage()
  const { credentials, history, loading, error, refresh } = useWorkspaceData('student')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const titles = new Map(credentials.map(credential => [credential.id, credentialTitle(credential)]))
  const filtered = newest(history, event => event.created_at).filter(event => (filter === 'all' || event.verification_status === filter) && `${titles.get(event.credential_id) || ''} ${event.credential_id} ${event.verifier} ${(event.attributes || []).map(fieldName).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()))
  return <div className="workspace">
    <WorkspaceHeader eyebrow={t("Verification log")} title={t("Activity")} description={t("A chronological record of access checks and the information disclosed.")}><RefreshButton loading={loading} onClick={refresh}/></WorkspaceHeader>
    <LoadState loading={loading} error={t(error)} retry={refresh}/>
    {!loading && !error && <>
      <section className="workspace-panel history-panel"><div className="workspace-toolbar"><div className="search-field"><Icon name="search"/><input type="search" aria-label={t("Search sharing history")} placeholder={t("Search credentials, sources or attributes")} value={search} onChange={event => setSearch(event.target.value)}/></div><label className="filter-label">{t("Result")}<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">{t("All checks")}</option><option value="valid">{t("Successful")}</option><option value="invalid">{t("Unsuccessful")}</option></select></label><span className="result-count" role="status">{t('Events: {count}',{count:filtered.length})}</span></div>
        {filtered.length === 0 ? <EmptyState title={history.length ? t("No matching activity") : t("No sharing activity yet")}>{history.length ? t("Try another search or result filter.") : t("Checks appear here when a verification link is accessed.")}</EmptyState> : <div className="history-list">{filtered.map(event => <article key={event.id} className="history-event"><div className="history-event-heading"><div><Link to={`/student/credentials/${event.credential_id}`}>{titles.get(event.credential_id) || t("Academic credential")}</Link><time dateTime={event.created_at}>{formatDate(event.created_at, true)}</time></div><span className={`status-badge status-${event.verification_status === 'valid' ? 'active' : 'revoked'}`}><span/>{event.verification_status === 'valid' ? t("Successful") : t("Unsuccessful")}</span></div><dl className="event-details"><div><dt>{t("Request source")}</dt><dd>{event.verifier || t("Not recorded")}</dd></div><div><dt>{t("Attributes disclosed")}</dt><dd>{event.verification_status === 'valid' ? event.attributes_shared : 0}</dd></div><div><dt>{t("Credential reference")}</dt><dd className="record-reference">{event.credential_id}</dd></div></dl>{event.verification_status === 'valid' && !!event.attributes?.length && <ul className="attribute-tags">{event.attributes.map(attribute => <li className="attribute-disclosed" key={attribute}>{fieldName(attribute)}</li>)}</ul>}</article>)}</div>}
        <p className="panel-footnote">{t("Request sources are recorded identifiers, not verified organisation identities. Times are shown in your local timezone using a 24-hour clock.")}</p>
      </section>
    </>}
  </div>
}
