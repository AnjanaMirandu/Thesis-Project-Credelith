import { Link } from 'react-router-dom'
import { t } from '../lib/i18n'
import { credentialPayload } from '../lib/privacy'
import { sharingPurposeAvailable, SharingPurpose } from '../lib/sharing'
import { Credential, credentialStatus, credentialTitle, text } from '../lib/workspace'

export default function SharingPurposeRecovery({ credentials, purpose, now }: { credentials: Credential[]; purpose: Exclude<SharingPurpose, 'custom'>; now: number }) {
  const degree = purpose === 'degree'
  const available = credentials.filter(record => credentialStatus(record, now) === 'active' && sharingPurposeAvailable(credentialPayload(record), purpose))
  return <section className="sharing-purpose-recovery" id="sharing-purpose-recovery" aria-label={t(degree ? 'Choose an issued qualification record' : 'Choose an issued enrolment record')}>
    <h3>{t(degree ? 'Choose an issued qualification record' : 'Choose an issued enrolment record')}</h3>
    <p role="status">{t(degree ? 'This document has no awarded degree to share. Select an issued qualification record below, or request one for administrator review.' : 'This document has no complete enrolment details. Select another issued record below, or request an enrolment confirmation.')}</p>
    {available.length ? <div className="sharing-purpose-records">{available.map(record => {
      const payload = credentialPayload(record)
      return <Link key={record.id} className="secondary-link sharing-purpose-record" to={`/student/credentials/${encodeURIComponent(record.id)}?purpose=${purpose}`}>
        <strong>{credentialTitle(record)}</strong><span>{[text(payload.programme, ''), text(payload.university, '')].filter(Boolean).join(' · ')}</span>
        <small>{t(degree ? 'Use this qualification record' : 'Use this enrolment record')}</small>
      </Link>
    })}</div> : <p>{t(degree ? 'Your wallet has no active qualification record yet.' : 'Your wallet has no active enrolment record yet.')}</p>}
    <Link className={available.length ? 'text-link' : 'primary-link'} to={`/student/requests?type=${purpose}`}>{t(degree ? 'Request a qualification record' : 'Request an enrolment confirmation')}</Link>
  </section>
}
