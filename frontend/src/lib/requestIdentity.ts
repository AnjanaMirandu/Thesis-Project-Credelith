import type { CredentialRequest } from './requests'
type Reference = {institution?:{code?:string}|null;programme?:{code?:string}|null}|null|undefined
// Keep in step with the server's requestIdentity; server validation remains
// authoritative, including concurrent submissions from different browser tabs.
export function requestIdentity(programme:string,reference:Reference) {
  if(reference?.institution?.code && reference.programme?.code)return JSON.stringify(['catalogue',reference.institution.code,reference.programme.code])
  const name=programme.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase()
  return JSON.stringify([reference?.institution?.code?'institution':'manual',reference?.institution?.code || '',name])
}
export function matchingPendingRequest(requests:CredentialRequest[],type:string,programme:string,reference:Reference) {
  if(!programme.trim())return undefined
  const identity=requestIdentity(programme,reference)
  return requests.find(request=>request.status==='pending' && request.request_type===type && requestIdentity(request.programme,request.catalogue_reference)===identity)
}
