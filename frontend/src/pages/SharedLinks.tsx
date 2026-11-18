import { t, useLanguage } from '../lib/i18n'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../lib/api'
import { fieldName, formatDate, useNow } from '../lib/workspace'
import { currentLinkStatus, purposes, SharedLink, sharingReceipt, useSharingLinks, useSharingAvailability } from '../lib/sharing'
import { EmptyState, Icon, LoadState, RefreshButton, WorkspaceHeader } from '../components/WorkspaceUI'
import RecipientPreview from '../components/RecipientPreview'
import SharingStart from '../components/SharingStart'
import SharingApprovals from '../components/SharingApprovals'
import {printRecordSummary} from '../lib/recordSummary'
import SharingMessage from '../components/SharingMessage'

const statusLabels: Record<string, string> = { active:'Active', cancelled:'Cancelled', expired:'Link expired', used:'Used', revoked:'Credential revoked', credential_expired:'Credential expired', unavailable:'Unavailable' }
export default function SharedLinks() {
  useLanguage()
  const { links, loading, error, refresh, revision } = useSharingLinks()
  const availability=useSharingAvailability()
  const [params] = useSearchParams()
  const [approvalsOpen,setApprovalsOpen]=useState(params.get('review')==='approvals')
  const [expanded, setExpanded] = useState<string | null>(params.get('receipt')), [query, setQuery] = useState(''), [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState<string | null>(null), [actionError, setActionError] = useState(''), [message, setMessage] = useState('')
  const now = useNow()
  const filtered = links.filter(link => (filter === 'all' || currentLinkStatus(link, now) === filter) && `${link.id} ${t(purposes.find(p=>p.id===link.purpose)?.title || 'Custom selection')} ${link.purpose} ${link.attributes.map(attribute => fieldName(attribute.attribute_name)).join(' ')}`.toLowerCase().includes(query.toLowerCase().trim()))
  async function cancel(link: SharedLink) {
    if (busy || !window.confirm(t('Cancel this sharing link? Its recipient will no longer be able to access the selected attributes.'))) return
    setBusy(link.id); setActionError(''); setMessage('')
    try { await api.post(`/api/verification/cancel/${encodeURIComponent(link.id)}`, {}); setMessage('Sharing link cancelled. Your credential and other links are unchanged.'); refresh() }
    catch (failure) { setActionError(errorMessage(failure, 'Unable to cancel this sharing link.')) }
    finally { setBusy(null) }
  }
  function download(link: SharedLink) {
    const file = new Blob([JSON.stringify(sharingReceipt(link), null, 2)], {type:'application/json'})
    const url = URL.createObjectURL(file), anchor = document.createElement('a')
    anchor.href = url; anchor.download = `sharing-receipt-${link.id}.json`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function printSummary(link:SharedLink) {
    try {printRecordSummary(link);setActionError('')}
    catch {setActionError('Unable to open the summary. Allow pop-ups for Credelith and try again.')}
  }
  return <div className="workspace shared-links-page"><WorkspaceHeader eyebrow={t("Your sharing permissions")} title={t("Shared links")} description={t("Review the exact information selected for each link and control its availability.")}><RefreshButton loading={loading||availability.loading} onClick={()=>{refresh();availability.refresh()}}/><a className="primary-link" href="#new-sharing-link">{t("Share a credential") + " "}<Icon name="arrow"/></a></WorkspaceHeader>
    <section className="workspace-panel sharing-start" id="new-sharing-link" aria-label={t('Create a sharing link')}><LoadState loading={availability.loading} error={t(availability.error)} retry={availability.refresh}/>{!availability.loading && !availability.error && <SharingStart credentials={availability.credentials} requests={availability.requests} requestsUnavailable={availability.requestsUnavailable} now={now}/>}</section>
    <details className="optional-approval-section" open={approvalsOpen} onToggle={event=>setApprovalsOpen(event.currentTarget.open)}><summary>{t('Administrator review (optional)')}</summary>{approvalsOpen && <SharingApprovals revision={revision}/>}</details>
    <LoadState loading={loading} error={t(error)} retry={refresh}/>{actionError && <p role="alert" className="notice notice-error">{t(actionError)}</p>}{message && <p role="status" className="success-message">{t(message)}</p>}
    {!loading && !error && <><div className="workspace-toolbar"><div className="search-field"><Icon name="search"/><input type="search" aria-label={t("Search shared links")} placeholder={t("Search purpose, attributes or receipt reference")} value={query} onChange={event => setQuery(event.target.value)}/></div><label className="filter-label">{t("Availability")}<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">{t("All links")}</option>{Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label><span className="result-count" role="status">{t('Links: {count}',{count:filtered.length})}</span></div>
      {!filtered.length ? <div className="workspace-panel sharing-empty-state"><EmptyState title={links.length ? t("No matching links") : t("Nothing shared yet")}>{links.length ? t("Try another search or availability filter.") : t('Links you create will appear here with their selected details and expiry.')}</EmptyState></div> : <div className="sharing-link-list">{filtered.map(link => {
        const state = currentLinkStatus(link, now), open = expanded === link.id
        return <article key={link.id} className="shared-link-card"><div className="shared-link-heading"><span className="record-icon"><Icon name="shield"/></span><div><p className="eyebrow">{t(purposes.find(purpose => purpose.id === link.purpose)?.title || 'Custom selection')}</p><h2>{t('Selected attributes: {count}',{count:link.attributes.length})}</h2><p>{t("Created") + " "}{formatDate(link.created_at, true)}</p></div><span className={`status-badge status-${state === 'active' ? 'active' : state === 'cancelled' || state === 'revoked' ? 'revoked' : 'expired'}`}><span/>{t(statusLabels[state] || 'Unavailable')}</span></div><ul className="attribute-tags">{link.attributes.map(attribute => <li className="attribute-disclosed" key={attribute.attribute_name}>{fieldName(attribute.attribute_name)}</li>)}</ul><dl className="shared-link-details"><div><dt>{t("Expires")}</dt><dd>{formatDate(link.expires_at, true)}</dd></div><div><dt>{t("Access")}</dt><dd>{link.single_use ? t("Single use") : t("Until expiry")}</dd></div><div><dt>{t("Recorded checks")}</dt><dd>{t('{checks} checks · {successful} successful',{checks:link.access_count,successful:link.successful_checks})}</dd></div></dl>
          <div className="shared-link-actions"><button className="text-link" aria-expanded={open} aria-controls={`receipt-${link.id}`} onClick={() => setExpanded(open ? null : link.id)}>{open ? t("Close receipt") : t("View selection receipt")}</button><div>{state === 'active' && <><button className="secondary-link" onClick={async () => { try { await navigator.clipboard.writeText(window.location.origin + link.url); setMessage('Sharing link copied.'); setActionError('') } catch { setActionError('Unable to copy automatically. The link is available in its receipt.') } }}>{t("Copy link")}</button><button className="danger-button" disabled={busy !== null} onClick={() => cancel(link)}>{busy === link.id ? t("Cancelling…") : t("Cancel link")}</button></>}<button className="secondary-link" onClick={() => download(link)}>{t("Download receipt")}</button><button className="secondary-link" onClick={() => printSummary(link)}>{t("Print summary / Save as PDF")}</button></div></div>
          {open && <div id={`receipt-${link.id}`} className="selection-receipt"><div><p className="eyebrow">{t("Selection receipt")}</p><h3>{t("Original sharing selection")}</h3><p className="receipt-reference">{t("Reference") + " "}{link.id}</p><p>{t("This records the exact attributes selected when the link was created. It is not a signed university credential.")}</p><dl><div><dt>{t("Credential reference")}</dt><dd>{link.credential_id}</dd></div><div><dt>{t("Last recorded check")}</dt><dd>{link.last_access_at ? formatDate(link.last_access_at, true) : t("No checks recorded")}</dd></div>{link.cancelled_at && <div><dt>{t("Cancelled")}</dt><dd>{formatDate(link.cancelled_at, true)}</dd></div>}</dl><label className="receipt-url-label">{t("Sharing link")}<input readOnly value={window.location.origin + link.url} onFocus={event => event.target.select()}/></label></div><RecipientPreview disclosures={link.attributes}/>{state==='active'&&<SharingMessage key={link.id} url={window.location.origin+link.url} expiresAt={link.expires_at} singleUse={link.single_use}/>}</div>}
        </article>
      })}</div>}<p className="panel-footnote sharing-footnote">{t("Expired, cancelled and used links remain in your records. Cancelling a link stops future access; it cannot remove information a recipient has already saved.")}</p>
    </>}
  </div>
}
