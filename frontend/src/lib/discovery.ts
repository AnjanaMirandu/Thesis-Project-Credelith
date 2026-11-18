import {EducationCatalogue,isSupportedUniversity,normaliseSearch} from './education'
import {getLanguage} from './i18n'
import {programmeMatch,studyProviders,StudyFilters} from './studyOptions'
import {universityLocation,universityName} from './studySubjects'

export function discoveryResults(data:EducationCatalogue,filters:StudyFilters={}) {
  const language=getLanguage(),query=filters.query||''
  return studyProviders(data,filters).flatMap(row=>row.programmes.map(programme=>({programme,institution:row.institution}))).sort((a,b)=>
    (filters.sort==='alphabetical'?0:(programmeMatch(b.programme,query,filters.related)?.score||0)-(programmeMatch(a.programme,query,filters.related)?.score||0)) ||
    (language==='lt'?a.programme.nameLt:a.programme.name).localeCompare(language==='lt'?b.programme.nameLt:b.programme.name,language==='lt'?'lt':'en') || a.institution.code.localeCompare(b.institution.code))
}
export function discoveryUniversities(data:EducationCatalogue,query='',city='all') {
  const words=normaliseSearch(query).split(/\s+/).filter(Boolean)
  return data.institutions.filter(isSupportedUniversity).filter(i=>(city==='all'||universityLocation(i)===city)&&words.every(word=>normaliseSearch([i.name,i.alias,i.code,universityLocation(i)].join(' ')).includes(word))).sort((a,b)=>universityName(a,getLanguage()).localeCompare(universityName(b,getLanguage())))
}
export function discoveryRecord(data:EducationCatalogue,institutionCode:string,programmeCode:string) {
  const institution=data.institutions.find(i=>i.code===institutionCode&&isSupportedUniversity(i))
  const programme=data.programmes.find(p=>p.institutionCode===institutionCode&&p.code===programmeCode&&p.studyType==='University studies')
  return institution&&programme?{institution,programme}:null
}
