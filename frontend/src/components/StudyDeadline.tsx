import {useId,useState} from 'react'
import type {PlanEntry} from '../lib/studyPlan'
import {deadlineCalendar,deadlineDays} from '../lib/studyDeadline'
import {admissionsGuide} from '../lib/studyOptions'
import {formatDate,useNow} from '../lib/workspace'
import {t,useLanguage} from '../lib/i18n'

export default function StudyDeadline({entry,programme,university,onChange}:{entry:PlanEntry;programme:string;university:string;onChange:(value:string)=>void}) {
  useLanguage()
  const id=useId(),now=useNow(),[error,setError]=useState('')
  const days=entry.deadline?deadlineDays(entry.deadline,new Date(now)):null
  function download(){
    try {
      const calendar=deadlineCalendar(entry,programme,university,admissionsGuide(entry.institutionCode)?.url||'')
      const url=URL.createObjectURL(new Blob([calendar],{type:'text/calendar;charset=utf-8'})),anchor=document.createElement('a')
      anchor.href=url;anchor.download=`credelith-deadline-${entry.programmeCode.replace(/[^a-z0-9_-]/gi,'_')}.ics`;anchor.click()
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);setError('')
    }catch {setError('Unable to download the reminder. Check your saved date and try again.')}
  }
  return <div className="study-deadline">
    <label htmlFor={id}>{t('My application deadline')}<input id={id} type="date" min="2000-01-01" max="2100-12-31" value={entry.deadline||''} aria-describedby={id+'-help'} onChange={event=>{onChange(event.target.value);setError('')}}/></label>
    <p className="study-note" id={id+'-help'}>{t('Enter the date you checked on the university website. This is your personal reminder; confirm the exact cutoff time with the university.')}</p>
    {entry.deadline&&days!==null&&<><p className={`deadline-status${days<0?' deadline-passed':days<=7?' deadline-soon':''}`} role="status">{formatDate(entry.deadline)} · {t(days<0?'Saved deadline has passed':days===0?'Saved deadline is today':'Days until saved deadline: {days}',{days})}</p>
      <div className="study-deadline-actions"><button type="button" className="secondary-link" onClick={download}>{t('Download calendar reminder')}</button><button type="button" className="text-link" onClick={()=>onChange('')}>{t('Clear date')}</button></div>
      <p className="study-note">{t('Import the .ics file into your calendar. It includes a reminder one day before your saved date.')}</p></>}
    {error&&<p className="notice notice-error" role="alert">{t(error)}</p>}
  </div>
}
