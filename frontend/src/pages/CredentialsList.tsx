import { t, useLanguage } from '../lib/i18n'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { credentialPayload } from '../lib/privacy'
import { credentialStatus, credentialTitle, formatDate, newest, text, timestamp, useNow, useWorkspaceData } from '../lib/workspace'
import { EmptyState, Icon, LoadState, RefreshButton, StatusBadge, WorkspaceHeader } from '../components/WorkspaceUI'
import RequestUpdates from '../components/RequestUpdates'

export function WalletEmptyState() {
  useLanguage()
  return <section className="workspace-panel wallet-empty-action"><span className="record-icon"><Icon name="record"/></span><h2>{t('Request your first academic document')}</h2><p>{t('Your wallet is ready. Submit a document request for administrator review. Issued documents can then be shared with the details you choose.')}</p><div><Link className="primary-link" to="/student/requests">{t('Request a document')}<Icon name="arrow"/></Link><Link className="secondary-link" to="/catalogue">{t('Explore qualification catalogue ↗')}</Link></div></section>
}
export default function CredentialsList() {
  useLanguage()
  const { credentials, loading, error, refresh, revision } = useWorkspaceData('student')
  const [search, setSearch] = useState('')
  const [params, setParams] = useSearchParams()
  const allowed = ['all', 'active', 'expired', 'revoked', 'expiring', 'unknown']
  const status = allowed.includes(params.get('status') || '') ? params.get('status')! : 'all'
  const now = useNow()
  const filtered = newest(credentials, credential => credential.issued_at).filter(credential => {
    const state = credentialStatus(credential, now)
    const matchesStatus = status === 'all' || status === state || status === 'expiring' && state === 'active' && timestamp(credential.expires_at) <= now + 30 * 86400000
    return matchesStatus && Object.values(credentialPayload(credential)).map(value => text(value)).join(' ').toLowerCase().includes(search.trim().toLowerCase())
  })
  return <div className="workspace wallet-page">
    <WorkspaceHeader eyebrow={t("Personal credential wallet")} title={t("Your records. Your choice.")} description={t("A collection of your academic credentials, ready to share on your terms.")}><Link className="primary-link" to="/student/requests">{t('Request a document')}</Link><Link className="secondary-link" to="/student/links">{t("Shared links") + " "}<Icon name="arrow"/></Link><RefreshButton loading={loading} onClick={refresh}/></WorkspaceHeader>
    {!loading && !error && credentials.length>0 && <div className="wallet-introduction"><span className="wallet-seal"><Icon name="shield"/></span><div><strong>{t("Share the qualification. Choose the details.")}</strong><p>{t("Your full record stays in your wallet. Each sharing link includes only the attributes you select.")}</p></div><Link className="text-link" to="/student/privacy">{t("Privacy overview") + " "}<Icon name="arrow"/></Link></div>}
    <LoadState loading={loading} error={t(error)} retry={refresh}/>
    {!loading&&!error&&<RequestUpdates credentials={credentials} revision={revision} refreshWallet={refresh}/>}
    <section className="study-discovery-link"><div><strong>{t('Have a course in mind?')}</strong><p>{t('Find the institutions that offer it, review published rankings and compare your options.')}</p></div><Link className="secondary-link" to="/student/study-options">{t('Explore programmes')}</Link></section>
    {!loading && !error && (credentials.length===0 ? <WalletEmptyState/> : <>
      <div className="workspace-toolbar"><div className="search-field"><Icon name="search"/><input aria-label={t("Search credentials")} type="search" placeholder={t("Search degree, programme or name")} value={search} onChange={event => setSearch(event.target.value)}/></div><label className="filter-label">{t("Status")}<select value={status} onChange={event => { const next = new URLSearchParams(params); next.set('status', event.target.value); setParams(next) }}>{allowed.map(value => <option key={value} value={value}>{value === 'expiring' ? t("Expiring within 30 days") : value === 'all' ? t("All statuses") : value === 'unknown' ? t("Check expiry") : t(value[0].toUpperCase() + value.slice(1))}</option>)}</select></label><span className="result-count" role="status">{t('{shown} of {total} records', {shown:filtered.length,total:credentials.length})}</span></div>
      <div className="collection-caption"><span>{t("My issued credentials")}</span><Link to={`/catalogue${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`}>{t("Search public qualifications") + " "}<span aria-hidden="true">↗</span></Link></div>
      {filtered.length === 0 ? <div className="workspace-panel"><EmptyState title={credentials.length ? t("No matching credentials") : t("No credentials yet")}>{credentials.length ? t("Try another search or status filter.") : t("Academic records will appear here once issued to your account.")}</EmptyState></div> : <div className="credential-grid wallet-collection">{filtered.map(credential => {
        const payload = credentialPayload(credential)
        return <article className="credential-card wallet-credential" key={credential.id}><div className="credential-card-top"><span className="record-icon"><Icon/></span><StatusBadge credential={credential} now={now}/></div><p className="credential-issuer">{text(payload.university, t("Issuing institution"))}</p><p className="eyebrow">{t("Academic credential")}</p><h2>{credentialTitle(credential)}</h2><p className="credential-programme">{text(payload.programme) || t("Academic record")}</p><dl className="credential-metadata"><div><dt>{t("Holder")}</dt><dd>{text(payload.fullName, t("Not specified"))}</dd></div><div><dt>{t("Issued")}</dt><dd>{formatDate(credential.issued_at)}</dd></div><div><dt>{t("Expires")}</dt><dd>{credential.expires_at ? formatDate(credential.expires_at) : t("No expiry date")}</dd></div></dl><Link className="credential-open" to={`/student/credentials/${credential.id}`}>{credentialStatus(credential, now) === 'active' ? t("Choose what to share") : t("Review credential")} <Icon name="arrow"/></Link></article>
      })}</div>}
    </>)}
  </div>
}
