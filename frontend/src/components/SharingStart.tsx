import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {t, useLanguage} from '../lib/i18n'
import {Credential, credentialStatus, credentialTitle, text} from '../lib/workspace'
import {credentialPayload} from '../lib/privacy'
import {CredentialRequest} from '../lib/requests'
import {Icon} from './WorkspaceUI'

export default function SharingStart({credentials, requests, requestsUnavailable=false, now=Date.now()}: {credentials:Credential[];requests:CredentialRequest[];requestsUnavailable?:boolean;now?:number}) {
  useLanguage()
  const available=credentials.filter(credential=>credentialStatus(credential,now)==='active' && Object.keys(credentialPayload(credential)).length>0)
  const [choice,setChoice]=useState('')
  const selected=available.find(credential=>credential.id===choice) || available[0]
  useEffect(()=>{if(choice && !available.some(credential=>credential.id===choice))setChoice('')},[credentials,choice,now])
  const pending=requests.filter(request=>request.status==='pending')
  if(selected)return <div className="sharing-start-content"><span className="record-icon"><Icon name="shield"/></span><div className="sharing-start-main"><h2>{t('Choose an issued document to share')}</h2><p>{t('Next, choose the details your recipient can see and create your link.')}</p><label htmlFor="share-credential-choice">{t('Issued document')}<select id="share-credential-choice" value={selected.id} onChange={event=>setChoice(event.target.value)}>{available.map(credential=><option key={credential.id} value={credential.id}>{credentialTitle(credential)} · {text(credentialPayload(credential).programme)} · {text(credentialPayload(credential).university)}</option>)}</select></label><Link className="primary-link" to={`/student/credentials/${encodeURIComponent(selected.id)}`}>{t('Choose details and create link')}<Icon name="arrow"/></Link></div></div>
  const awaiting=!requestsUnavailable && pending.length>0
  return <div className="sharing-start-content"><span className="record-icon"><Icon name={awaiting?'clock':'record'}/></span><div className="sharing-start-main"><h2>{t(awaiting?'Your document is awaiting review':credentials.length?'No documents are available to share':'An issued document is needed first')}</h2><p>{t(awaiting?'A submitted request is not an issued document. Your platform administrator must review your records and issue the document before you can create a sharing link.':credentials.length?'Your documents are expired, revoked or have no shareable details. Open your wallet to review them, or request a replacement.':'Request an academic document for administrator review. When it is issued to your wallet, you can choose its details and create a sharing link here.')}</p>{awaiting && <p className="sharing-review-count">{t('Awaiting review: {count}',{count:pending.length})}</p>}{requestsUnavailable && <p className="notice" role="status">{t('Request status could not be checked. Open your requests to check the latest decision.')}</p>}<div className="sharing-start-actions"><Link className="primary-link" to={awaiting?'/student/requests':credentials.length?'/student/credentials':'/student/requests'}>{t(awaiting?'View my requests':credentials.length?'Review my documents':'Request a document')}<Icon name="arrow"/></Link>{awaiting && <Link className="secondary-link" to="/student/credentials">{t('My issued credentials')}</Link>}</div><p className="sharing-start-note">{t('Catalogue entries describe study programmes; they are not credentials issued to your account.')}</p></div></div>
}
