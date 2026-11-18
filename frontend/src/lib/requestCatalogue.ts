import { EducationCatalogue, filterInstitutions, filterProgrammes, InstitutionEntry, ProgrammeEntry } from './education'

export type CatalogueChoice={institutionCode:string;programmeCode:string}
export function requestInstitutions(data:EducationCatalogue,query='',group='all') {
  return filterInstitutions(data,query,group,'all',true)
}
export function programmeBelongsToInstitution(programme:ProgrammeEntry,institution:InstitutionEntry) {
  return institution.group==='university' && programme.studyType==='University studies' && programme.institutionCode===institution.code
}
export function requestProgrammes(data:EducationCatalogue,institutionCode:string,query='',faculty='all',level='all') {
  const institution=requestInstitutions(data).find(entry=>entry.code===institutionCode)
  if(!institution)return []
  return filterProgrammes(data,query,'all',level,faculty).filter(record=>programmeBelongsToInstitution(record,institution))
}
export function resolveRequestChoice(data:EducationCatalogue|null,choice:CatalogueChoice) {
  if(!data)return null
  const institution=requestInstitutions(data).find(entry=>entry.code===choice.institutionCode)
  if(!institution)return null
  const programme=data.programmes.find(record=>record.code===choice.programmeCode && programmeBelongsToInstitution(record,institution)) || null
  return {institution,programme}
}
export function initialRequestChoice(data:EducationCatalogue|null,choice:CatalogueChoice):CatalogueChoice {
  if(choice.institutionCode || !data)return choice
  const programme=data.programmes.find(record=>record.code===choice.programmeCode)
  return programme && programme.studyType==='University studies' && requestInstitutions(data).some(i=>i.code===programme.institutionCode) ? {...choice,institutionCode:programme.institutionCode} : choice
}
