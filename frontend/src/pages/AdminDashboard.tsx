import { t, useLanguage } from '../lib/i18n'
import { FormEvent, useState } from 'react'
import {useSearchParams} from 'react-router-dom'
import api, { errorMessage } from '../lib/api'
import { credentialCounts, credentialTitle, formatDate, newest, useNow, useWorkspaceData } from '../lib/workspace'
import { EmptyState, Icon, LoadState, Metric, RefreshButton, StatusBadge, WorkspaceHeader } from '../components/WorkspaceUI'
import AdminCredentialsList from '../components/AdminCredentialsList'
import IssueCredentialForm from '../components/IssueCredentialForm'
import DocumentRequestsList from '../components/DocumentRequestsList'
import { CredentialRequest, requestTitles, useCredentialRequests } from '../lib/requests'
import RequestCatalogueReference from '../components/RequestCatalogueReference'
import SharingApprovals from '../components/SharingApprovals'
import AdminSharingLinks from '../components/AdminSharingLinks'
import AdminAudit from '../components/AdminAudit'

type Section = 'overview' | 'students' | 'issue' | 'records' | 'requests' | 'approvals' | 'links' | 'audit' | 'access'
export default function AdminDashboard() {
  useLanguage()
  const { students, credentials, loading, error, loadedAt, refresh, revision } = useWorkspaceData('admin')
  const [params,setParams]=useSearchParams()
  const sections:Section[]=['requests','approvals','links','issue','records','students','audit','access','overview']
  const section=sections.includes(params.get('section') as Section)?params.get('section') as Section:'requests'
  const setSection=(value:Section)=>setParams({section:value})
  const requestData = useCredentialRequests()
  const [reviewing,setReviewing] = useState<CredentialRequest|null>(null)
  const refreshAll = () => {refresh();requestData.refresh()}
  const [search, setSearch] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [studentPassword, setStudentPassword] = useState('')
  const [studentName, setStudentName] = useState('')
  const [studentError, setStudentError] = useState('')
  const [studentSuccess, setStudentSuccess] = useState('')
  const [creatingStudent, setCreatingStudent] = useState(false)
  const now = useNow()
  const counts = credentialCounts(credentials, now)
  const holders = new Set(credentials.map(credential => credential.user_id)).size
  const recent = newest(credentials, credential => credential.issued_at).slice(0, 5)
  const filteredStudents = students.filter(student => student.email.toLowerCase().includes(search.trim().toLowerCase()))
  async function createStudent(event: FormEvent) {
    event.preventDefault(); setCreatingStudent(true); setStudentError(''); setStudentSuccess('')
    try {
      await api.post('/api/admin/students', { email: studentEmail, password: studentPassword, name: studentName })
      setStudentEmail(''); setStudentPassword(''); setStudentName(''); setStudentSuccess('Student account created.'); refresh()
    } catch (failure) { setStudentError(errorMessage(failure, 'Unable to create student.')) }
    finally { setCreatingStudent(false) }
  }
  return <div className="workspace">
    <WorkspaceHeader eyebrow={t("Administration")} title={t('Administration centre')} description={t('Review documents, manage optional sharing approvals and control platform access.')}><RefreshButton loading={loading||requestData.loading} onClick={refreshAll}/><button className="primary-link" onClick={() => {setReviewing(null);setSection('issue')}}>{t("Issue credential") + " "}<Icon name="arrow"/></button></WorkspaceHeader>
    <div className="section-navigation admin-section-navigation" aria-label={t("Administration sections")}>{sections.map(value => <button key={value} aria-pressed={section === value} onClick={() => {setSection(value);if(value==='issue')setReviewing(null)}}>{({ overview: t("Record summary"), students: t("Student accounts"), issue: t("Issue credential"), records: t("Credential records"), requests:t('Document requests'),approvals:t('Sharing approvals'),links:t('Sharing links'),audit:t('Activity log'),access:t('Access permissions') })[value]}</button>)}</div>
    <LoadState loading={loading} error={t(error)} retry={refresh}/>
    {!loading && !error && <>
      {section==='approvals' && <SharingApprovals admin revision={revision}/>}
      {section==='links' && <AdminSharingLinks key={revision}/>}
      {section==='audit' && <AdminAudit key={revision}/>}
      {section==='access' && <section className="workspace-panel access-permissions"><p className="eyebrow">{t('Access permissions')}</p><h2>{t('Who can do what')}</h2><div className="access-role-grid"><article><span className="record-icon"><Icon name="shield"/></span><h3>{t('Administrator')}</h3><p>{t('Review and issue documents, decline requests, approve optional sharing requests, cancel links, create student accounts and revoke credentials.')}</p></article><article><span className="record-icon"><Icon name="people"/></span><h3>{t('Student')}</h3><p>{t('Request academic documents, manage their own wallet, create sharing links without administrator approval and withdraw optional approval requests.')}</p></article><article><span className="record-icon"><Icon name="record"/></span><h3>{t('Recipient')}</h3><p>{t('Open a valid sharing link and view only the selected details. No access to student accounts or other records.')}</p></article></div><p className="notice">{t('Administrator access is assigned to existing authorised accounts. Student registration cannot grant administrator permissions.')}</p></section>}
      {section==='requests' && <section className="workspace-panel"><div className="panel-heading"><div><p className="eyebrow">{t('Student services')}</p><h2>{t('Review document requests')}</h2></div>{!requestData.loading && !requestData.error && <span className="result-count">{t('Awaiting review: {count}',{count:requestData.requests.filter(request=>request.status==='pending').length})}</span>}</div><p className="panel-footnote">{t('Student-submitted information must be checked against academic records before a document is issued.')}</p><LoadState loading={requestData.loading} error={requestData.error} retry={requestData.refresh}/>{!requestData.loading && !requestData.error && <DocumentRequestsList requests={requestData.requests} admin onChanged={requestData.refresh} onReview={request=>{setReviewing(request);setSection('issue')}}/>}</section>}
      {section === 'overview' && <>
        <div className="metrics-grid"><Metric label={t("Student accounts")} value={students.length} detail={t('Credential holders: {count}',{count:holders})} icon="people"/><Metric label={t("Credentials issued")} value={credentials.length} detail={t("All issued academic records")} icon="record"/><Metric label={t("Active credentials")} value={counts.active} detail={t("Current and not revoked")} icon="shield" tone="teal"/><Metric label={t("Expiring soon")} value={counts.expiring} detail={t("Active records expiring within 30 days")} icon="clock" tone="amber"/></div>
        <div className="dashboard-columns"><section className="workspace-panel"><div className="panel-heading"><div><p className="eyebrow">{t("Institutional records")}</p><h2>{t("Recently issued")}</h2></div><button className="text-link" onClick={() => setSection('records')}>{t("All records") + " "}<span aria-hidden="true">→</span></button></div>{recent.length === 0 ? <EmptyState title={t("No credentials issued")}>{t("Issued academic records will appear here.")}</EmptyState> : <div className="record-list">{recent.map(credential => <div className="record-row" key={credential.id}><span className="record-icon"><Icon/></span><div className="record-copy"><strong>{credentialTitle(credential)}</strong><span>{students.find(student => student.id === credential.user_id)?.email || t("Student account")}</span><small>{t("Issued") + " "}{formatDate(credential.issued_at)}</small></div><StatusBadge credential={credential} now={now}/></div>)}</div>}</section>
          <section className="privacy-feature admin-feature"><div className="feature-icon"><Icon name="shield"/></div><p className="eyebrow">{t("Credential lifecycle")}</p><h2>{t("Records at a glance.")}</h2><dl className="summary-list"><div><dt>{t("Active")}</dt><dd>{counts.active}</dd></div><div><dt>{t("Expired")}</dt><dd>{counts.expired}</dd></div><div><dt>{t("Revoked")}</dt><dd>{counts.revoked}</dd></div>{counts.unknown > 0 && <div><dt>{t("Expiry requires review")}</dt><dd>{counts.unknown}</dd></div>}</dl><button onClick={() => setSection('records')}>{t("Manage credential records") + " "}<Icon name="arrow"/></button></section></div>
        <div className="admin-action-grid"><button onClick={() => setSection('students')}><span className="metric-icon"><Icon name="people"/></span><div><strong>{t("Student accounts")}</strong><span>{t("View accounts and register students")}</span></div><Icon name="arrow"/></button><button onClick={() => setSection('issue')}><span className="metric-icon"><Icon name="record"/></span><div><strong>{t("Issue a credential")}</strong><span>{t("Create an academic record for a student")}</span></div><Icon name="arrow"/></button></div>
      </>}
      {section === 'students' && <div className="dashboard-columns"><section className="workspace-panel"><div className="panel-heading"><div><p className="eyebrow">{t("Directory")}</p><h2>{t("Student accounts")}</h2></div><span className="result-count" role="status">{t('{shown} of {total} accounts',{shown:filteredStudents.length,total:students.length})}</span></div><div className="search-field directory-search"><Icon name="search"/><input type="search" aria-label={t("Search student accounts")} placeholder={t("Search email address")} value={search} onChange={event => setSearch(event.target.value)}/></div>{filteredStudents.length === 0 ? <EmptyState title={students.length ? t("No matching students") : t("No student accounts")}/> : <div className="student-directory">{filteredStudents.map(student => <div className="student-row" key={student.id}><span className="student-avatar" aria-hidden="true">{student.email.slice(0, 1).toUpperCase()}</span><div><strong>{student.email}</strong><span>{t("Joined") + " "}{formatDate(student.created_at)}</span></div><span className="student-record-count">{t('Records: {count}',{count:credentials.filter(credential => credential.user_id === student.id).length})}</span></div>)}</div>}</section>
        <section className="workspace-panel compact-panel"><p className="eyebrow">{t("Account management")}</p><h2>{t("Create student account")}</h2><form onSubmit={createStudent} className="workspace-form"><div><label htmlFor="admin-student-name">{t("Student name")}</label><input id="admin-student-name" autoComplete="name" value={studentName} onChange={event => setStudentName(event.target.value)}/></div><div><label htmlFor="admin-student-email">{t("Email address")}</label><input id="admin-student-email" type="email" required autoComplete="off" value={studentEmail} onChange={event => setStudentEmail(event.target.value)}/></div><div><label htmlFor="admin-student-password">{t("Password")}</label><input id="admin-student-password" type="password" required minLength={8} autoComplete="new-password" value={studentPassword} onChange={event => setStudentPassword(event.target.value)}/><small>{t("At least 8 characters.")}</small></div>{studentError && <p role="alert" className="notice notice-error">{t(studentError)}</p>}{studentSuccess && <p role="status" className="success-message">{t(studentSuccess)}</p>}<button className="primary-link" disabled={creatingStudent}>{creatingStudent ? t("Creating…") : t("Create student account")}</button></form></section></div>}
      {section === 'issue' && <section className="workspace-panel issue-panel"><div className="panel-heading"><div><p className="eyebrow">{t("Academic records")}</p><h2>{t("Issue credential")}</h2></div><span className="record-icon"><Icon/></span></div>{reviewing && <div className="request-review-context"><strong>{t('Reviewing request')}: {t(requestTitles[reviewing.request_type])}</strong><p>{reviewing.student_email}</p>{reviewing.catalogue_reference && <RequestCatalogueReference reference={reviewing.catalogue_reference}/>}<p>{t('Catalogue details are suggestions for review, not evidence of a student’s qualification.')}</p>{reviewing.message && <p>{reviewing.message}</p>}<p>{t('Confirm or correct the supplied details before issuing. Submission creates a document and completes this request.')}</p><button className="text-link" onClick={()=>{setReviewing(null);setSection('requests')}}>{t('Return to requests')}</button></div>}<IssueCredentialForm key={reviewing?.id || 'manual'} credentialRequest={reviewing} refreshKey={revision} onIssued={()=>{setReviewing(null);refreshAll();if(reviewing)setSection('requests')}}/></section>}
      {section === 'records' && <section className="workspace-panel"><div className="panel-heading"><div><p className="eyebrow">{t("Credential lifecycle")}</p><h2>{t("Credential records")}</h2></div><span className="result-count">{t('Records: {count}',{count:credentials.length})}</span></div><AdminCredentialsList credentials={credentials} now={now} onRevoked={refresh}/></section>}
      <p className="updated-at">{t("Last refreshed") + " "}{formatDate(loadedAt, true)}</p>
    </>}
  </div>
}
