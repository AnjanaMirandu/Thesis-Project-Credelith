import { useEffect, useState } from 'react'
import api, { errorMessage } from './api'
import { Credential, timestamp } from './workspace'
import { CredentialRequest } from './requests'
import {t} from './i18n'
import {formatDate} from './workspace'
import { readRequestWorkspace } from './requestRead'
import { useRefreshOnReturn } from './useRefreshOnReturn'

export type SharingPurpose = 'degree' | 'enrolment' | 'custom'
export const purposes: { id: SharingPurpose; title: string; detail: string; keys: string[]; required: string[] }[] = [
  { id:'degree', title:'Degree details', detail:'Degree, institution and qualification level', keys:['degree','university','qualificationLevel'], required:['degree'] },
  { id:'enrolment', title:'Enrolment details', detail:'Programme, status, study year and institution', keys:['programme','status','studyYear','university'], required:['programme','status'] },
  { id:'custom', title:'Choose individually', detail:'A selection tailored to your recipient', keys:[], required:[] },
]
export function sharingPurposeAvailable(payload: Record<string, unknown>, purpose: SharingPurpose) {
  if (purpose === 'degree' && payload.documentType === 'enrolment') return false
  return (purposes.find(option => option.id === purpose)?.required || []).every(key => typeof payload[key] === 'string' && (payload[key] as string).trim().length > 0)
}
export function presetSelection(payload: Record<string, unknown>, purpose: SharingPurpose) {
  const keys = sharingPurposeAvailable(payload, purpose) ? purposes.find(option => option.id === purpose)?.keys || [] : []
  return Object.fromEntries(Object.keys(payload).map(key => [key, keys.includes(key)]))
}
export function selectedDisclosures(payload: Record<string, unknown>, selection: Record<string, boolean>) {
  return Object.entries(payload).filter(([key]) => selection[key]).map(([attribute_name, value]) => ({ attribute_name, attribute_value: typeof value === 'object' ? JSON.stringify(value) : String(value) }))
}
export function selectedIdentityFields(disclosures:{attribute_name:string}[]) {
  const identity=new Set(['fullname','studentid','studentnumber','email','dateofbirth','personalcode','nationalid','passportnumber'])
  return disclosures.map(attribute=>attribute.attribute_name).filter(name=>identity.has(name.replace(/[^a-z]/gi,'').toLowerCase()))
}
export function sharingMessage(url:string,expiresAt:string,singleUse:boolean) {
  return t('Hello,\n\nPlease find the academic details I chose to share at:\n{url}\n\nThis link expires on {date}.',{url,date:formatDate(expiresAt,true)})
    +(singleUse?'\n'+t('This is a single-use link. Please open it only when you are ready to check the record.'):'')
    +'\n\n'+t('Please let me know if you need any further information.')
}
export type SharedLink = { id: string; credential_id: string; url: string; created_at: string; expires_at: string; cancelled_at: string | null; single_use: boolean; used: boolean; purpose: SharingPurpose; status: string; attributes: { attribute_name: string; attribute_value: string }[]; access_count: number; successful_checks: number; last_access_at: string | null }
export function currentLinkStatus(link: SharedLink, now = Date.now()) {
  if (link.cancelled_at) return 'cancelled'
  if (['revoked','credential_expired','unavailable'].includes(link.status)) return link.status
  if (timestamp(link.expires_at) <= now) return 'expired'
  if (link.single_use && link.used) return 'used'
  return link.status
}
export function sharingReceipt(link: SharedLink, now = new Date().toISOString()) {
  const createdAt = timestamp(link.created_at)
  return { type:'attribute-selection-receipt', version:1, receiptId:link.id, credentialId:link.credential_id,
    purpose:link.purpose, createdAt:Number.isFinite(createdAt) ? new Date(createdAt).toISOString() : link.created_at, expiresAt:link.expires_at, singleUse:link.single_use,
    cancelledAt:link.cancelled_at, status:currentLinkStatus(link, Date.parse(now)), exportedAt:now,
    selectedAttributes:link.attributes.map(attribute => ({ name:attribute.attribute_name, value:attribute.attribute_value })),
    scope:'Record of the attributes selected for a sharing link. Not a signed university credential or evidence of recipient identity.' }
}
export function useSharingLinks() {
  const [links, setLinks] = useState<SharedLink[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('')
    api.get('/api/verification/mine', {signal:controller.signal}).then(response => { if (!controller.signal.aborted) setLinks(response.data) })
      .catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure, 'Unable to load sharing links.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])
  return {links, loading, error, revision, refresh:() => setRevision(value => value + 1)}
}

export function useSharingAvailability() {
  const [credentials,setCredentials]=useState<Credential[]>([]),[requests,setRequests]=useState<CredentialRequest[]>([])
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[requestsUnavailable,setRequestsUnavailable]=useState(false),[revision,setRevision]=useState(0)
  useRefreshOnReturn(() => setRevision(value => value + 1))
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');setRequestsUnavailable(false)
    Promise.allSettled([api.get('/api/student/credentials',{signal:controller.signal}),readRequestWorkspace(controller.signal)]).then(([wallet,review])=>{
      if(controller.signal.aborted)return
      if(wallet.status==='fulfilled' && Array.isArray(wallet.value.data))setCredentials(wallet.value.data)
      else setError(wallet.status==='rejected'?errorMessage(wallet.reason,'Unable to load your issued documents.'):'Unable to load your issued documents.')
      if(review.status==='fulfilled')setRequests(review.value.requests)
      else {setRequests([]);setRequestsUnavailable(true)}
      setLoading(false)
    })
    return ()=>controller.abort()
  },[revision])
  return {credentials,requests,loading,error,requestsUnavailable,refresh:()=>setRevision(value=>value+1)}
}
