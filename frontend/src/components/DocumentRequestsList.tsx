import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../lib/api'
import { t, useLanguage } from '../lib/i18n'
import { CredentialRequest, requestStatuses, requestTitles } from '../lib/requests'
import { formatDate } from '../lib/workspace'
import { EmptyState } from './WorkspaceUI'
import RequestCatalogueReference from './RequestCatalogueReference'

export default function DocumentRequestsList({requests,admin=false,onReview,onChanged}:{requests:CredentialRequest[];admin?:boolean;onReview?:(request:CredentialRequest)=>void;onChanged:()=>void}) {
  const language=useLanguage()
  const [busy,setBusy]=useState<string|null>(null),[error,setError]=useState(''),[declining,setDeclining]=useState<string|null>(null),[note,setNote]=useState('')
  async function act(request:CredentialRequest,action:'cancel'|'decline') {
    if(busy)return
    if(action==='cancel' && !window.confirm(t('Cancel this document request?')))return
    setBusy(request.id);setError('')
    try {await api.post(`/api/requests/${encodeURIComponent(request.id)}/${action}`,{note:action==='decline'?note:undefined});setDeclining(null);setNote('');onChanged()}
    catch(failure){setError(errorMessage(failure,'Unable to update this document request.'))}
    finally{setBusy(null)}
  }
  return <div className="document-request-list">
    {error && <p className="notice notice-error" role="alert">{t(error)}</p>}
    {!requests.length ? <EmptyState title={t(admin?'No document requests':'No requests yet')}>{t(admin?'Student requests will appear here for review.':'Your submitted requests and review responses will appear here.')}</EmptyState> : requests.map(request=><article className="document-request-card" id={`document-request-${request.id}`} key={request.id}>
      <div className="document-request-heading"><div><p className="eyebrow">{t(requestTitles[request.request_type])}</p><h3>{request.catalogue_reference?.programme ? language==='lt' ? request.catalogue_reference.programme.nameLt : request.catalogue_reference.programme.name : request.programme}</h3>{admin && <p>{request.student_email}</p>}</div><span className={`status-badge status-${request.status==='fulfilled'?'active':request.status==='pending'?'unknown':request.status==='declined'?'revoked':'expired'}`}><span/>{t(requestStatuses[request.status])}</span></div>
      {request.catalogue_reference && <RequestCatalogueReference reference={request.catalogue_reference}/>}
      <dl className="document-request-facts"><div><dt>{t('Full name')}</dt><dd>{request.full_name}</dd></div>{request.student_number && <div><dt>{t('Student ID')}</dt><dd>{request.student_number}</dd></div>}<div><dt>{t('Submitted')}</dt><dd>{formatDate(request.created_at,true)}</dd></div>{request.resolved_at && <div><dt>{t('Last decision')}</dt><dd>{formatDate(request.resolved_at,true)}</dd></div>}</dl>
      {request.message && <p className="document-request-message">{request.message}</p>}
      {request.admin_note && <div className="document-review-note"><strong>{t('Administrator response')}</strong><p>{request.admin_note}</p></div>}
      <div className="document-request-actions">{request.status==='pending' && (admin ? <><button className="primary-link" onClick={()=>onReview?.(request)} disabled={!!busy}>{t('Review and issue')}</button><button className="secondary-link" disabled={!!busy} onClick={()=>{setDeclining(request.id);setNote('')}}>{t('Decline with response')}</button></> : <button className="secondary-link" disabled={!!busy} onClick={()=>act(request,'cancel')}>{t(busy===request.id?'Cancelling…':'Cancel request')}</button>)}{request.status==='fulfilled' && request.credential_id && !admin && <Link className="primary-link" to={`/student/credentials/${request.credential_id}`}>{t('Open issued document')}</Link>}</div>
      {declining===request.id && <form className="document-decline-form" onSubmit={event=>{event.preventDefault();act(request,'decline')}}><label htmlFor={`review-note-${request.id}`}>{t('Review response')}<textarea id={`review-note-${request.id}`} required maxLength={1000} value={note} onChange={event=>setNote(event.target.value)}/></label><div><button className="danger-button" disabled={!!busy}>{t('Confirm decline')}</button><button className="text-link" type="button" onClick={()=>setDeclining(null)}>{t('Keep request open')}</button></div></form>}
    </article>)}
  </div>
}
