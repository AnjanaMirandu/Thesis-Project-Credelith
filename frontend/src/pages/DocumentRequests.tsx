import { FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../lib/api'
import { t, useLanguage } from '../lib/i18n'
import { requestTitles, useCredentialRequests } from '../lib/requests'
import { Icon, LoadState, RefreshButton, WorkspaceHeader } from '../components/WorkspaceUI'
import DocumentRequestsList from '../components/DocumentRequestsList'
import { useEducationCatalogue } from '../lib/education'
import { CatalogueChoice, initialRequestChoice, resolveRequestChoice } from '../lib/requestCatalogue'
import RequestCataloguePicker from '../components/RequestCataloguePicker'
import { matchingPendingRequest } from '../lib/requestIdentity'

export default function DocumentRequests() {
  const language=useLanguage()
  const {requests,issuer,loading,error,refresh}=useCredentialRequests()
  const catalogue=useEducationCatalogue()
  const [params]=useSearchParams()
  const [entryMode,setEntryMode]=useState<'catalogue'|'manual'>('catalogue')
  const [catalogueChoice,setCatalogueChoice]=useState<CatalogueChoice>({institutionCode:params.get('institution') || '',programmeCode:params.get('programme') || ''})
  const effectiveChoice=initialRequestChoice(catalogue.data,catalogueChoice)
  const selection=resolveRequestChoice(catalogue.data,effectiveChoice)
  const [requestType,setRequestType]=useState<'enrolment'|'degree'>(()=>params.get('type') === 'degree' ? 'degree' : 'enrolment'),[fullName,setFullName]=useState(''),[studentNumber,setStudentNumber]=useState(''),[programme,setProgramme]=useState(''),[message,setMessage]=useState('')
  const [submitting,setSubmitting]=useState(false),[submitError,setSubmitError]=useState(''),[success,setSuccess]=useState(false)
  const requestedProgramme=entryMode==='catalogue' ? selection?.programme?.nameLt || '' : programme.trim()
  const duplicate=matchingPendingRequest(requests,requestType,requestedProgramme,entryMode==='catalogue'?selection:null)
  const alreadyPending=!!duplicate
  function changeEntryMode(mode:'catalogue'|'manual') {
    if(mode===entryMode)return
    if(mode==='manual' && selection?.programme)setProgramme(selection.programme.nameLt)
    setCatalogueChoice({...effectiveChoice,programmeCode:''});setEntryMode(mode);setSubmitError('');setSuccess(false)
  }
  async function submit(event:FormEvent) {
    event.preventDefault();if(submitting||alreadyPending||!issuer||!requestedProgramme)return
    setSubmitting(true);setSubmitError('');setSuccess(false)
    try {await api.post('/api/requests',{requestType,fullName,studentNumber,programme:requestedProgramme,message,...(entryMode==='catalogue' && selection?.institution && selection.programme ? {catalogueSelection:{institutionCode:selection.institution.code,programmeCode:selection.programme.code}} : {})});setSuccess(true);setMessage('');refresh()}
    catch(failure){setSubmitError(errorMessage(failure,'Unable to submit your document request.'))}
    finally{setSubmitting(false)}
  }
  return <div className="workspace document-requests-page"><WorkspaceHeader eyebrow={t('Student services')} title={t('Document requests')} description={t('Request an academic document and follow its review status.')}><Link className="secondary-link" to="/student/credentials">{t('My issued credentials')}</Link><RefreshButton loading={loading} onClick={refresh}/></WorkspaceHeader>
    <LoadState loading={loading} error={error} retry={refresh}/>
    {!loading && !error && <div className="request-centre-layout"><section className="workspace-panel"><p className="eyebrow">{t('New request')}</p><h2>{t('Request a document')}</h2><p className="request-issuer">{t('Reviewing institution')}: <strong>{issuer?.name || t('Not configured')}</strong></p><p className="panel-footnote">{t('Requests are reviewed by this platform’s administrator. A request does not establish that you hold a qualification.')}</p>
      {entryMode==='catalogue' && selection?.programme && <div className="request-selection-summary" role="status"><Icon name="record"/><div><span>{t('Programme already selected')}</span><strong>{language==='lt'?selection.programme.nameLt:selection.programme.name}</strong><p>{language==='en' && selection.institution.alias?selection.institution.alias:selection.institution.name}</p></div></div>}
      <form className="workspace-form" onSubmit={submit}><fieldset disabled={submitting||!issuer}>
        <p className="request-catalogue-hint">{t('You can have requests for several programmes in progress. Only identical pending requests are blocked.')}</p>
        <label htmlFor="request-type">{t('Document type')}<select id="request-type" value={requestType} onChange={event=>{setRequestType(event.target.value as 'enrolment'|'degree');setSuccess(false);setSubmitError('')}}>{Object.entries(requestTitles).map(([value,title])=><option key={value} value={value}>{t(title)}</option>)}</select></label>
        <div className="request-entry-mode" role="group" aria-label={t('Programme entry method')}><button type="button" aria-pressed={entryMode==='catalogue'} onClick={()=>changeEntryMode('catalogue')}>{t('Choose from catalogue')}</button><button type="button" aria-pressed={entryMode==='manual'} onClick={()=>changeEntryMode('manual')}>{t('Enter manually')}</button></div>
        {entryMode==='catalogue' && (catalogue.loading ? <p role="status" className="request-catalogue-hint">{t('Loading programme catalogue…')}</p> : catalogue.error ? <div role="status" className="request-reference-note"><p>{t('The catalogue is unavailable. You can enter your programme manually.')}</p><button type="button" className="text-link" onClick={catalogue.retry}>{t('Try again')}</button></div> : catalogue.data && <RequestCataloguePicker data={catalogue.data} value={effectiveChoice} onChange={setCatalogueChoice}/>)}
        {entryMode==='manual' && <label htmlFor="request-programme">{t('Programme')}<input id="request-programme" required maxLength={300} value={programme} onChange={event=>setProgramme(event.target.value)}/></label>}
        <Link className="text-link request-catalogue-browse" to="/catalogue?view=programmes" target="_blank" rel="noopener noreferrer">{t('Browse programme catalogue')} ↗</Link>
        <label htmlFor="request-name">{t('Full name')}<input id="request-name" autoComplete="name" required maxLength={200} value={fullName} onChange={event=>setFullName(event.target.value)}/></label>
        <label htmlFor="request-student-number">{t('Student ID (optional)')}<input id="request-student-number" maxLength={100} value={studentNumber} onChange={event=>setStudentNumber(event.target.value)}/></label>
        <label htmlFor="request-message">{t('Additional information (optional)')}<textarea id="request-message" maxLength={2000} rows={4} value={message} onChange={event=>setMessage(event.target.value)}/></label>
        {duplicate && <p className="notice" role="status">{t('A request for this programme and document type is already awaiting review. You can request a different programme.')} <a className="text-link" href={`#document-request-${duplicate.id}`}>{t('View pending request')}</a></p>}
        {submitError && <p role="alert" className="notice notice-error">{t(submitError)}</p>}{success && <p role="status" className="success-message">{t('Request submitted. You can follow the response in your requests.')}</p>}
        <button className="primary-link" disabled={submitting||alreadyPending||!issuer||!requestedProgramme}>{t(submitting?'Submitting…':'Submit request')}</button>
      </fieldset></form>
    </section><section className="workspace-panel"><p className="eyebrow">{t('Request history')}</p><h2>{t('Your requests')}</h2><DocumentRequestsList requests={requests} onChanged={refresh}/></section></div>}
  </div>
}
