import { t, useLanguage } from '../lib/i18n'
import React, { useState, useEffect } from 'react'
import axios from '../lib/api'
import { CredentialRequest } from '../lib/requests'

type IssueCredentialFormProps = {
  onIssued?: () => void
  refreshKey?: number
  credentialRequest?: CredentialRequest | null
}

export default function IssueCredentialForm({ onIssued, refreshKey = 0, credentialRequest }: IssueCredentialFormProps){
  useLanguage()
  const [users, setUsers] = useState<any[]>([])
  const [selectedUser, setSelectedUser] = useState(credentialRequest?.user_id || '')
  const [fullName, setFullName] = useState(credentialRequest?.full_name || '')
  const [programme, setProgramme] = useState(credentialRequest?.programme || '')
  const referencedInstitution = credentialRequest?.catalogue_reference?.institution
  const [institutionName, setInstitutionName] = useState(referencedInstitution?.alias?.trim() || referencedInstitution?.name || '')
  const [studentId, setStudentId] = useState(credentialRequest?.student_number || '')
  const [degree, setDegree] = useState(credentialRequest?.request_type==='degree' ? credentialRequest.catalogue_reference?.programme?.award || '' : '')
  const [studyYear, setStudyYear] = useState<number|''>('')
  const [graduationYear, setGraduationYear] = useState<number|''>('')
  const [qualificationLevel,setQualificationLevel] = useState(credentialRequest?.request_type==='degree' && credentialRequest.catalogue_reference?.programme?.eqf ? `EQF ${credentialRequest.catalogue_reference.programme.eqf}` : '')
  const [status, setStatus] = useState('Active')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const enrolment = credentialRequest?.request_type === 'enrolment'

  useEffect(()=>{
    if (credentialRequest) return
    const token = localStorage.getItem('ppdacv.token')
    if (!token) return

    axios.get('/api/admin/students', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => {
        const students = r.data || []
        setUsers(students)
        if (students.length > 0 && !students.some((student: any) => student.id === selectedUser)) {
          setSelectedUser(students[0].id)
        }
      })
      .catch(() => {
        setUsers([])
      })
  },[refreshKey,credentialRequest])

  async function submit(e:React.FormEvent){
    e.preventDefault()
    if (!selectedUser) {
      setError('Select a student before issuing a credential.')
      return
    }

    try {
      setSubmitting(true)
      const token = localStorage.getItem('ppdacv.token')
      const payload = {
        fullName,
        programme,
        status,
        ...(studyYear ? {studyYear} : {}),
        ...(studentId.trim() ? {studentId} : {}),
        ...(enrolment ? {documentType:'enrolment',documentTitle:'Enrolment confirmation'} : {degree,graduationYear,...(qualificationLevel ? {qualificationLevel} : {})})
      }
      await axios.post('/api/issue/credential', { userId: selectedUser, payload, institutionName, ...(credentialRequest ? {requestId:credentialRequest.id} : {}) }, { headers: { Authorization: `Bearer ${token}` } })
      setError(null)
      setSuccess('Credential issued successfully.')
      onIssued?.()
    } catch (e: any) {
      setSuccess(null)
      setError(e.response?.data?.error ?? 'Unable to issue credential.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="issue-selectedUser" className="mb-1 block text-sm font-medium text-slate-700">{t("Student")}</label>
        <select id="issue-selectedUser" required disabled={!!credentialRequest} value={selectedUser} onChange={e=>setSelectedUser(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white">
          {credentialRequest ? <option value={credentialRequest.user_id}>{credentialRequest.student_email}</option> : users.length === 0 ? <option value="">{t("No students found")}</option> : users.map(u => <option key={u.id} value={u.id}>{u.email}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="issue-fullName" className="mb-1 block text-sm font-medium text-slate-700">{t("Full name")}</label>
        <input id="issue-fullName" required value={fullName} onChange={e=>setFullName(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white" />
      </div>
      <div>
        <label htmlFor="issue-programme" className="mb-1 block text-sm font-medium text-slate-700">{t("Programme")}</label>
        <input id="issue-programme" required value={programme} onChange={e=>setProgramme(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white" />
      </div>
      <div>
        <label htmlFor="issue-institution" className="mb-1 block text-sm font-medium text-slate-700">{t('University')}</label>
        <input id="issue-institution" required maxLength={300} readOnly={!!referencedInstitution} value={institutionName} onChange={event=>setInstitutionName(event.target.value)} aria-describedby="issue-institution-help" className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white" />
        <small id="issue-institution-help">{t(referencedInstitution ? 'University selected in this document request.' : 'Enter the real university named in the academic record.')}</small>
      </div>
      <div>
        <label htmlFor="issue-studentId" className="mb-1 block text-sm font-medium text-slate-700">{t("Student ID")}</label>
        <input id="issue-studentId" value={studentId} onChange={e=>setStudentId(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white" />
      </div>
      {!enrolment && <div>
        <label htmlFor="issue-degree" className="mb-1 block text-sm font-medium text-slate-700">{t('Awarded qualification')}</label>
        <input id="issue-degree" required value={degree} onChange={e=>setDegree(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white" />
      </div>}
      <div>
        <label htmlFor="issue-studyYear" className="mb-1 block text-sm font-medium text-slate-700">{t("Study year")}</label>
        <select id="issue-studyYear" required={enrolment} value={studyYear} aria-describedby="study-year-help" onChange={e=>setStudyYear(e.target.value ? Number(e.target.value) : '')} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3"><option value="">{t('Select study year')}</option>{[1,2,3,4,5,6,7,8].map(year=><option key={year} value={year}>{t('Year {year}',{year})}</option>)}</select><small id="study-year-help">{t('Choose the student’s current year in the programme. Year 1 means the first year of study.')}</small>
      </div>
      <div>
        <label htmlFor="issue-status" className="mb-1 block text-sm font-medium text-slate-700">{t("Status")}</label>
        <select id="issue-status" required value={status} onChange={e=>setStatus(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 outline-none transition focus:border-blue-500 focus:bg-white">
          <option value="Active">{t("Active")}</option>
          <option value="Graduated">{t("Graduated")}</option>
          <option value="Suspended">{t("Suspended")}</option>
        </select>
      </div>
      {!enrolment && <><div><label htmlFor="issue-graduation-year" className="mb-1 block text-sm font-medium text-slate-700">{t("Graduation year")}</label><input id="issue-graduation-year" type="number" min="1900" max="2200" required value={graduationYear} onChange={e=>setGraduationYear(e.target.value ? Number(e.target.value) : '')} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3" /></div><div><label htmlFor="issue-level" className="mb-1 block text-sm font-medium text-slate-700">{t('Qualification level')}</label><select id="issue-level" value={qualificationLevel} onChange={event=>setQualificationLevel(event.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3"><option value="">{t('Not specified')}</option>{[4,5,6,7,8].map(level=><option key={level} value={`EQF ${level}`}>{t('Level {level}',{level})}</option>)}</select></div></>}
      {error && <div role="alert" className="mb-2 text-sm text-red-600">{t(error)}</div>}
      {success && <div role="status" className="mb-2 text-sm text-emerald-700">{t(success)}</div>}
      <button disabled={submitting || !selectedUser} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300">
        {submitting ? t("Issuing...") : t("Issue credential")}
      </button>
    </form>
  )
}
