import {useContext,useEffect,useState} from 'react'
import {EducationCatalogue,isSupportedUniversity} from './education'
import {StudyWorkspaceContext} from './StudyWorkspace'
import {validDeadline} from './studyDeadline'

export const STUDY_PLAN_KEY='credelith.study-plan.v1'
export const planStatuses={researching:'Researching',preparing:'Preparing application',submitted:'Application submitted',offer:'Offer received',closed:'No longer pursuing'} as const
export type PlanStatus=keyof typeof planStatuses
export type PlanEntry={institutionCode:string;programmeCode:string;status:PlanStatus;deadline?:string}
export const PLAN_LIMIT=12
export function decodeStudyPlan(value:unknown,data:EducationCatalogue):PlanEntry[] {
  if(!value || typeof value!=='object' || (value as any).version!==1 || !Array.isArray((value as any).entries))return []
  const universities=new Set(data.institutions.filter(isSupportedUniversity).map(i=>i.code)),programmes=new Map(data.programmes.filter(p=>p.studyType==='University studies'&&universities.has(p.institutionCode)).map(p=>[p.code,p.institutionCode])),seen=new Set<string>()
  const result:PlanEntry[]=[]
  for(const entry of (value as any).entries){
    if(!entry || typeof entry.programmeCode!=='string' || typeof entry.institutionCode!=='string' || typeof entry.status!=='string' || programmes.get(entry.programmeCode)!==entry.institutionCode || !Object.prototype.hasOwnProperty.call(planStatuses,entry.status) || seen.has(entry.programmeCode))continue
    seen.add(entry.programmeCode);result.push({institutionCode:entry.institutionCode,programmeCode:entry.programmeCode,status:entry.status,...(validDeadline(entry.deadline)?{deadline:entry.deadline}:{})})
    if(result.length===PLAN_LIMIT)break
  }
  return result
}
export function serialiseStudyPlan(entries:PlanEntry[],data:EducationCatalogue) {
  return JSON.stringify({version:1,entries:decodeStudyPlan({version:1,entries},data)})
}
export function useStudyPlan(data:EducationCatalogue) {
  const shared=useContext(StudyWorkspaceContext)
  const localEntries=useState<PlanEntry[]>([]),localRemember=useState(false),localReady=useState(false),localError=useState('')
  const [entries,setEntries]=shared?.entries||localEntries,[remember,setRemember]=shared?.remember||localRemember,[ready,setReady]=shared?.ready||localReady,[storageError,setStorageError]=shared?.storageError||localError
  useEffect(()=>{
    if(ready)return
    try {const saved=localStorage.getItem(STUDY_PLAN_KEY);if(saved){const value=JSON.parse(saved);if(value.version!==1)throw Error('Unsupported saved plan');setEntries(decodeStudyPlan(value,data));setRemember(true)}}
    catch {setStorageError('Saved browser data could not be read. You can still plan in this open page.')}
    setReady(true)
  },[data,ready])
  useEffect(()=>{if(ready&&remember){try{localStorage.setItem(STUDY_PLAN_KEY,serialiseStudyPlan(entries,data));setStorageError('')}catch{setStorageError('Your browser could not save this plan. Keep this page open or try another browser setting.')}}},[ready,remember,entries,data])
  function persistence(enabled:boolean){setStorageError('');setRemember(enabled);if(!enabled){try{localStorage.removeItem(STUDY_PLAN_KEY)}catch{setStorageError('Saved browser data could not be removed. Clear this site’s browser data on a shared device.')}}}
  function toggle(programmeCode:string,institutionCode:string){setEntries(current=>current.some(entry=>entry.programmeCode===programmeCode)?current.filter(entry=>entry.programmeCode!==programmeCode):current.length<PLAN_LIMIT?decodeStudyPlan({version:1,entries:[...current,{programmeCode,institutionCode,status:'researching'}]},data):current)}
  function status(programmeCode:string,status:PlanStatus){setEntries(current=>decodeStudyPlan({version:1,entries:current.map(entry=>entry.programmeCode===programmeCode?{...entry,status}:entry)},data))}
  function deadline(programmeCode:string,value:string){setEntries(current=>decodeStudyPlan({version:1,entries:current.map(entry=>entry.programmeCode===programmeCode?{...entry,deadline:value}:entry)},data))}
  function clear(){setEntries([]);persistence(false)}
  return {entries:decodeStudyPlan({version:1,entries},data),remember,ready,storageError,persistence,toggle,status,deadline,clear}
}
