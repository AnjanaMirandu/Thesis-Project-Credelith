import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import type {CredentialRequest} from '../lib/requests'
import type {Credential} from '../lib/workspace'
import {useSession} from '../lib/session'
import {readRequestWorkspace} from '../lib/requestRead'
import {documentRequestUpdates,readDismissedUpdates,requestUpdateKey} from '../lib/requestUpdates'
import {t,useLanguage} from '../lib/i18n'

export default function RequestUpdates({credentials,revision,refreshWallet}:{credentials:Credential[];revision:number;refreshWallet:()=>void}) {
  useLanguage()
  const {user}=useSession()
  const userId=user?.role==='student'?user.id:''
  const refreshRef=useRef(refreshWallet)
  refreshRef.current=refreshWallet
  const [snapshot,setSnapshot]=useState<{userId:string;requests:CredentialRequest[]}|null>(null)
  const [dismissed,setDismissed]=useState<{userId:string;keys:string[]}>({userId:'',keys:[]})
  const [error,setError]=useState(false),[retry,setRetry]=useState(0)
  useEffect(()=>{
    if(!userId){setSnapshot(null);return}
    const controller=new AbortController()
    let running=false
    const storageKey='credelith.request-updates.v1:'+userId
    try {setDismissed({userId,keys:readDismissedUpdates(sessionStorage.getItem(storageKey))})}
    catch {setDismissed({userId,keys:[]})}
    async function check(){
      if(running||controller.signal.aborted)return
      running=true
      try {const data=await readRequestWorkspace(controller.signal);if(!controller.signal.aborted){setSnapshot({userId,requests:data.requests});setError(false)}}
      catch {if(!controller.signal.aborted)setError(true)}
      finally {running=false}
    }
    void check()
    const focused=()=>refreshRef.current()
    window.addEventListener('focus',focused)
    return ()=>{controller.abort();window.removeEventListener('focus',focused)}
  },[userId,revision,retry])
  if(!userId)return null
  const updates=snapshot?.userId===userId?documentRequestUpdates(snapshot.requests,credentials,userId):[]
  const keys=dismissed.userId===userId?dismissed.keys:[]
  const visible=updates.filter(request=>!keys.includes(requestUpdateKey(request)))
  function dismiss(){
    const next=[...new Set([...keys,...visible.map(requestUpdateKey)])].slice(-100)
    setDismissed({userId,keys:next})
    try {sessionStorage.setItem('credelith.request-updates.v1:'+userId,JSON.stringify(next))}catch {/* Dismissal still works for this visit. */}
  }
  if(error)return <p className="notice request-updates-error">{t('Document updates could not be checked.')} <button className="text-link" onClick={()=>setRetry(value=>value+1)}>{t('Try again')}</button></p>
  if(!visible.length)return null
  return <section className="workspace-panel request-updates" aria-label={t('Document request updates')}>
    <div className="student-tools-heading"><h2>{t('Document request updates')}</h2><button className="text-link" onClick={dismiss}>{t('Dismiss updates')}</button></div>
    <div role="status">{visible.slice(0,5).map(request=><article key={request.id}>
      <div><strong>{t(request.status==='fulfilled'?'Your document is ready in your wallet.':'A document request was declined.')}</strong><p>{request.programme}</p></div>
      <Link className="secondary-link" to={request.status==='fulfilled'?`/student/credentials/${encodeURIComponent(request.credential_id!)}`:'/student/requests'}>{t(request.status==='fulfilled'?'Open document':'View decision')}</Link>
    </article>)}</div>
    {visible.length>5&&<Link className="text-link" to="/student/requests">{t('View all document requests')}</Link>}
  </section>
}
