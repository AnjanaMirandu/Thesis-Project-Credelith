import { EducationCatalogue, InstitutionEntry, ProgrammeEntry, normaliseSearch, isSupportedUniversity } from './education'
import insights from '../data/institution-insights.json'
import { t } from './i18n'
import admissions from '../data/admissions-guides.json'
import {inStudySubject,universityLocation} from './studySubjects'

export { insights }
export type StudyFilters = { query?:string; group?:string; level?:string; language?:string;related?:boolean;sort?:string;institution?:string;subject?:string;city?:string;duration?:string }
export type StudyProvider = { institution:InstitutionEntry; programmes:ProgrammeEntry[] }
const computingQueries=['computer science','computer sciences','computer studies','computing','informatics','informatika','kompiuteriu mokslai']
export function programmeMatch(p:ProgrammeEntry,query:string,related=true) {
  const words=normaliseSearch(query).split(/\s+/).filter(Boolean)
  if(!words.length)return {score:0,label:''}
  const title=normaliseSearch([p.name,p.nameLt,p.code].join(' '))
  if(words.every(word=>title.includes(word)))return {score:3,label:'Programme name matches your search'}
  const text=normaliseSearch([p.name,p.nameLt,p.code,p.field,p.fieldLt,p.subfield,p.subfieldLt,p.award,p.awardFamily,t(p.level),t(p.awardFamily)].filter(Boolean).join(' '))
  if(words.every(word=>text.includes(word)))return {score:2,label:'Matches the registered study field or qualification'}
  if(related && computingQueries.includes(normaliseSearch(query)) && /computing|informatics|informatik|software engineering|programu sistemas|programu sistemos|information systems/.test(text))return {score:1,label:'Related computing subject; review the programme details'}
  return null
}
export function admissionsGuide(code:string) {
  return (admissions.institutions as Record<string,{url:string;language:string;specialist?:boolean;notice?:string}>)[code] || null
}
export const admissionsCheckedOn=admissions.checkedOn
export function studyProviders(data:EducationCatalogue, filters:StudyFilters={}):StudyProvider[] {
  const {query='',group='all',level='all',language='all',related=true,sort='relevance',institution='all',subject='all',city='all',duration='all'}=filters
  const providers=new Map(data.institutions.filter(i=>isSupportedUniversity(i) && (group==='all'||i.group===group) && (institution==='all'||i.code===institution) && (city==='all'||universityLocation(i)===city)).map(i=>[i.code,{institution:i,programmes:[] as ProgrammeEntry[]}]))
  for(const p of data.programmes) {
    const provider=providers.get(p.institutionCode)
    if(!provider || p.studyType!=='University studies' || level!=='all' && p.level!==level || language!=='all' && !p.languages.includes(language) || !inStudySubject(p,subject) || duration!=='all' && p.duration!==duration)continue
    if(programmeMatch(p,query,related))provider.programmes.push(p)
  }
  const score=(p:ProgrammeEntry)=>sort==='relevance'?(programmeMatch(p,query,related)?.score||0):0
  return [...providers.values()].filter(p=>p.programmes.length).map(p=>({...p,programmes:p.programmes.sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)||a.code.localeCompare(b.code))})).sort((a,b)=>score(b.programmes[0])-score(a.programmes[0])||a.institution.name.localeCompare(b.institution.name,'lt'))
}
export function institutionInsight(code:string) {
  return (insights.profiles as Record<string,{en:string;lt:string;source:string}>)[code] || null
}
export function nationalRanking(code:string) {
  return (insights.nationalPositions as Record<string,{position:number;group:string}>)[code] || null
}
export function studyRequestLink(programme:ProgrammeEntry) {
  return `/student/requests?programme=${encodeURIComponent(programme.code)}&institution=${encodeURIComponent(programme.institutionCode)}`
}
