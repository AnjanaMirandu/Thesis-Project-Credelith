import type {CredentialRequest} from './requests'
import {Credential,credentialStatus,timestamp} from './workspace'

export function documentRequestUpdates(requests:CredentialRequest[],credentials:Credential[],userId:string,now=Date.now()) {
  return requests.filter(request=>request.user_id===userId && (
    request.status==='declined' || request.status==='fulfilled' && credentials.some(credential=>
      credential.id===request.credential_id && credential.user_id===userId && credentialStatus(credential,now)==='active')
  )).sort((a,b)=>(timestamp(b.resolved_at||b.created_at)||0)-(timestamp(a.resolved_at||a.created_at)||0))
}

export function requestUpdateKey(request:CredentialRequest) {
  return JSON.stringify([request.id,request.status,request.resolved_at,request.credential_id])
}

export function readDismissedUpdates(value:string|null):string[] {
  try {const parsed=JSON.parse(value||'[]');return Array.isArray(parsed)?parsed.filter((key:unknown):key is string=>typeof key==='string').slice(-100):[]}
  catch {return []}
}
