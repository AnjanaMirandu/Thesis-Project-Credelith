import {useEffect,useState} from 'react'
import api,{errorMessage} from '../lib/api'
import {t,useLanguage} from '../lib/i18n'
import {formatDate} from '../lib/workspace'
import {EmptyState,LoadState,RefreshButton} from './WorkspaceUI'
type Event={id:string;actor_email:string;action:string;target_type:string;target_id:string;note:string;created_at:string}
export default function AdminAudit(){
  useLanguage();const [events,setEvents]=useState<Event[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0)
  const refresh=()=>setRevision(value=>value+1)
  useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');api.get('/api/admin/audit',{signal:controller.signal}).then(({data})=>{if(!controller.signal.aborted)setEvents(data)}).catch(failure=>{if(!controller.signal.aborted)setError(errorMessage(failure,'Unable to load administrator activity.'))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});return()=>controller.abort()},[revision])
  return <section className="workspace-panel approval-panel"><div className="panel-heading"><div><p className="eyebrow">{t('Accountability')}</p><h2>{t('Administrator activity')}</h2></div><RefreshButton loading={loading} onClick={refresh}/></div><p className="panel-footnote">{t('The latest 250 recorded actions. Activity is recorded from the introduction of this feature.')}</p><LoadState loading={loading} error={t(error)} retry={refresh}/>{!loading&&!error&&(!events.length?<EmptyState title={t('No administrator actions recorded yet')}/>:<ol className="approval-list admin-audit-list">{events.map(event=><li className="approval-card" key={event.id}><strong>{t(({sharing_approved:'Sharing link approved and issued',sharing_declined:'Sharing request declined',link_cancelled:'Sharing link cancelled',credential_issued:'Credential issued',credential_revoked:'Credential revoked',student_created:'Student account created',document_declined:'Document request declined'})[event.action]||event.action)}</strong><p>{event.actor_email} · {formatDate(event.created_at,true)}</p><p className="receipt-reference">{t('Reference')}: {event.target_id}</p>{event.note && <p>{event.note}</p>}</li>)}</ol>)}</section>
}
