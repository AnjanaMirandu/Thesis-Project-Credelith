import { InstitutionEntry, ProgrammeEntry } from './education'

// Browsing groups over the published registry fields; these are not new qualifications.
export const studySubjects = [
  {id:'computing',label:'Computer science & IT',fields:['Information and Communication Technologies (ICT‘s)']},
  {id:'business',label:'Business & management',fields:['Business and administration']},
  {id:'engineering',label:'Engineering & technology',fields:['Engineering and engineering trades','Manufacturing and processing','Architecture and construction']},
  {id:'health',label:'Medicine & health',fields:['Health','Veterinary','Welfare','Hygiene and occupational health services']},
  {id:'arts',label:'Arts & design',fields:['Arts']},
  {id:'society',label:'Social sciences & law',fields:['Social and behavioural sciences','Law','Journalism and information']},
  {id:'sciences',label:'Natural sciences & mathematics',fields:['Physical sciences','Mathematics and statistics','Biological and related sciences','Environment']},
  {id:'humanities',label:'Humanities & languages',fields:['Languages','Humanities (except languages)']},
  {id:'education',label:'Education & teaching',fields:['Education']},
  {id:'agriculture',label:'Agriculture',fields:['Agriculture']},
  {id:'services',label:'Services & personal development',fields:['Transport services','Security services','Personal services','Personal skills and development']},
] as const
export function inStudySubject(programme:ProgrammeEntry,subject:string) {
  if(subject==='all')return true
  const area=studySubjects.find(item=>item.id===subject)
  return !!area && (area.fields as readonly string[]).includes(programme.field?.trim()||'')
}
const places:Record<string,string>={'Vilniaus m.':'Vilnius','Kauno m.':'Kaunas','Klaipėdos m.':'Klaipėda'}
export function universityLocation(institution:InstitutionEntry) {return places[institution.locality]||institution.locality||institution.municipality}
export function programmePath(programme:ProgrammeEntry) {return `/programmes/${encodeURIComponent(programme.institutionCode)}/${encodeURIComponent(programme.code)}`}
export function universityName(institution:InstitutionEntry,language:string) {return language==='en'&&institution.alias?institution.alias:institution.name}
