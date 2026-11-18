import { useEffect, useState } from 'react'
import { errorMessage } from './api'
import { ProgrammeEntry } from './education'
import { readRequestWorkspace } from './requestRead'

export type CatalogueReference={
  version:1;retrievedOn:string;relation:'institution-programme'|'national-curriculum'|'institution-only';
  institution:{code:string;name:string;alias:string;group:string;source:string};
  programme:Pick<ProgrammeEntry,'code'|'name'|'nameLt'|'level'|'awardFamily'|'eqf'|'faculty'|'award'|'source'|'facultySource'|'awardSource'|'levelSource'>|null
}

export type CredentialRequest = {
  id:string; user_id:string; student_email:string; request_type:'degree'|'enrolment'; full_name:string; student_number:string; programme:string; message:string;
  status:'pending'|'fulfilled'|'declined'|'cancelled'; admin_note:string|null; credential_id:string|null; created_at:string; resolved_at:string|null
  catalogue_reference?:CatalogueReference|null
}
export const requestTitles = {degree:'Qualification record',enrolment:'Enrolment confirmation'}
export const requestStatuses = {pending:'Awaiting review',fulfilled:'Issued',declined:'Declined',cancelled:'Cancelled'}
export function useCredentialRequests() {
  const [requests,setRequests] = useState<CredentialRequest[]>([])
  const [issuer,setIssuer] = useState<{id:string;name:string}|null>(null)
  const [loading,setLoading] = useState(true), [error,setError] = useState(''), [revision,setRevision] = useState(0)
  useEffect(()=>{
    const controller = new AbortController();setLoading(true);setError('')
    readRequestWorkspace(controller.signal).then(data=>{
      if (!controller.signal.aborted) {setRequests(data.requests);setIssuer(data.issuer)}
    }).catch(failure=>{if(!controller.signal.aborted)setError(errorMessage(failure,'Unable to load document requests.'))})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[revision])
  return {requests,issuer,loading,error,refresh:()=>setRevision(current=>current+1)}
}
