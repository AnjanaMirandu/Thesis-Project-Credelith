import api from './api'
import type { CredentialRequest } from './requests'

export type RequestWorkspace = { requests:CredentialRequest[];issuer:{id:string;name:string}|null }
function aborted() { return new DOMException('The request was cancelled.','AbortError') }
function pause(milliseconds:number,signal:AbortSignal) {
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted)return reject(aborted())
    const cancel=()=>{clearTimeout(timer);reject(aborted())}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},milliseconds)
    signal.addEventListener('abort',cancel,{once:true})
  })
}
export async function readRequestWorkspace(signal:AbortSignal,read=()=>api.get('/api/requests',{signal}),wait=(milliseconds:number)=>pause(milliseconds,signal)):Promise<RequestWorkspace> {
  for(let attempt=0;attempt<3;attempt++) {
    if(signal.aborted)throw aborted()
    try {
      const {data}=await read()
      if(!Array.isArray(data?.requests)||!(data.issuer===null||typeof data.issuer?.id==='string'&&typeof data.issuer?.name==='string')) {
        throw new Error('The document service returned an unexpected response. Please refresh and try again.')
      }
      if(signal.aborted)throw aborted()
      return data
    }catch(error:any) {
      if(signal.aborted)throw aborted()
      const status=error.response?.status
      const transient=[500,502,503,504].includes(status)||!error.response&&['ERR_NETWORK','ECONNABORTED','ETIMEDOUT'].includes(error.code)
      if(!transient||attempt===2)throw error
      await wait(attempt===0?500:1500)
    }
  }
  throw new Error('Unable to load document requests.')
}
