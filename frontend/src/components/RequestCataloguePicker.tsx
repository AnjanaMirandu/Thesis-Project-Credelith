import { useMemo, useState } from 'react'
import { EducationCatalogue, institutionAcademicUnits } from '../lib/education'
import { CatalogueChoice, requestInstitutions, requestProgrammes, resolveRequestChoice } from '../lib/requestCatalogue'
import { t, useLanguage } from '../lib/i18n'
import { programmeSource } from '../lib/catalogueLinks'
import { studyProviders } from '../lib/studyOptions'
import InstitutionInsight from './InstitutionInsight'

export default function RequestCataloguePicker({data,value,onChange,manual=false}:{data:EducationCatalogue;value:CatalogueChoice;onChange:(choice:CatalogueChoice)=>void;manual?:boolean}) {
  const language=useLanguage()
  const [courseSearch,setCourseSearch]=useState('')
  const [institutionSearch,setInstitutionSearch]=useState(''),[programmeSearch,setProgrammeSearch]=useState(''),[faculty,setFaculty]=useState('all'),[level,setLevel]=useState('all')
  const options=useMemo(()=>requestInstitutions(data,institutionSearch),[data,institutionSearch])
  const selection=resolveRequestChoice(data,value), institution=selection?.institution, programme=selection?.programme
  const source=programme ? programmeSource(programme.code,programme.institutionCode) : null
  const units=useMemo(()=>institutionAcademicUnits(data,institution?.code || ''),[data,institution?.code,language])
  const allProgrammes=useMemo(()=>requestProgrammes(data,institution?.code || ''),[data,institution?.code])
  const programmes=useMemo(()=>requestProgrammes(data,institution?.code || '',programmeSearch,faculty,level),[data,institution?.code,programmeSearch,faculty,level,language])
  const levels=[...new Set(allProgrammes.map(record=>record.level))].sort((a,b)=>t(a).localeCompare(t(b)))
  const globalProviders=useMemo(()=>studyProviders(data,{query:courseSearch}),[data,courseSearch,language])
  function changeInstitution(code:string) {
    onChange({institutionCode:code,programmeCode:''})
    setProgrammeSearch('');setFaculty('all');setLevel('all')
  }
  function resetInstitutionSearch(query:string) {
    setInstitutionSearch(query);onChange({institutionCode:'',programmeCode:''});setProgrammeSearch('');setFaculty('all');setLevel('all')
  }
  return <div className="request-catalogue-picker">
    {!manual && <>
      <div className="request-programme-first-intro">{t('Start with your programme. Choose its university from the matching results.')}<br/><a href={`/student/study-options${courseSearch?`?q=${encodeURIComponent(courseSearch)}`:''}`}>{t('Compare institutions, rankings & study options')} ↗</a></div>
      <label htmlFor="request-course-search">{t('Search for a degree or course first')}<input id="request-course-search" type="search" value={courseSearch} placeholder={t('Programme name, subject or state code')} onChange={event=>{setCourseSearch(event.target.value);onChange({institutionCode:'',programmeCode:''});setFaculty('all');setLevel('all')}}/></label>
      {courseSearch.trim() && <><p className="request-catalogue-hint" role="status">{t('{programmes} programmes at {institutions} institutions',{programmes:globalProviders.reduce((n,p)=>n+p.programmes.length,0),institutions:globalProviders.length})}</p><div className="request-global-programmes">{globalProviders.slice(0,6).map(provider=><div key={provider.institution.code}><strong>{language==='en' && provider.institution.alias?provider.institution.alias:provider.institution.name}</strong>{provider.programmes.slice(0,3).map(record=><button type="button" key={record.code} aria-pressed={programme?.code===record.code} onClick={()=>{onChange({institutionCode:provider.institution.code,programmeCode:record.code});setProgrammeSearch('');setFaculty('all');setLevel('all')}}><strong>{language==='lt'?record.nameLt:record.name}</strong><span>{t(record.level)} · {record.code}</span></button>)}</div>)}</div>{!globalProviders.length && <p className="request-catalogue-hint">{t('No matching programmes')}</p>}{globalProviders.length>0 && <a href={`/student/study-options?q=${encodeURIComponent(courseSearch)}`}>{t('See all matches and compare institutions')} ↗</a>}</>}
    </>}
    <details className="request-institution-alternative" open={manual || undefined}><summary>{t('Or choose a university')}</summary>
    <div className="request-university-search"><label htmlFor="request-institution-search">{t('Find your institution')}<input id="request-institution-search" type="search" value={institutionSearch} placeholder={t('Name, abbreviation or registry code')} onChange={event=>resetInstitutionSearch(event.target.value)}/></label></div>
    <label htmlFor="request-institution">{t(manual?'Institution (optional)':'Your institution')}<select id="request-institution" required={!manual} value={institution?.code || ''} onChange={event=>changeInstitution(event.target.value)}><option value="">{t('Choose an institution')}</option>{options.map(entry=><option key={entry.code} value={entry.code}>{language==='en' && entry.alias ? entry.alias : entry.name}</option>)}</select></label>
    {!options.length && <p className="request-catalogue-hint" role="status">{t('No matching institutions. Try another name or institution type.')}</p>}
    </details>
    {institution && <><p className="request-catalogue-hint">{t('Your institution')}: <strong>{language==='en' && institution.alias?institution.alias:institution.name}</strong></p><InstitutionInsight code={institution.code}/></>}
    {!manual && institution && <>

      <label htmlFor="request-programme-search">{t('Find your programme')}<input id="request-programme-search" type="search" disabled={!institution} value={programmeSearch} placeholder={t('Programme name or state code')} onChange={event=>{setProgrammeSearch(event.target.value);onChange({...value,programmeCode:''})}}/></label>
      <details className="request-programme-filters"><summary>{t('Filter by faculty or qualification level')}</summary><div><label htmlFor="request-reference-faculty">{t('Faculty / academic unit')}<select id="request-reference-faculty" value={faculty} disabled={!institution || !units.length} onChange={event=>{setFaculty(event.target.value);onChange({...value,programmeCode:''})}}><option value="all">{t('All faculties / unspecified')}</option>{units.map(unit=><option key={unit.name} value={unit.name}>{t(unit.name)}</option>)}</select></label><label htmlFor="request-reference-level">{t('Qualification family')}<select id="request-reference-level" value={level} disabled={!institution} onChange={event=>{setLevel(event.target.value);onChange({...value,programmeCode:''})}}><option value="all">{t('All qualification families')}</option>{levels.map(item=><option key={item} value={item}>{t(item)}</option>)}</select></label></div></details>
      <label htmlFor="request-programme-choice">{t('Programme')}<select id="request-programme-choice" required disabled={!institution || !programmes.length} value={programme?.code || ''} onChange={event=>onChange({...value,programmeCode:event.target.value})}><option value="">{t(!institution?'Select an institution first':'Choose a programme')}</option>{programmes.map(record=><option key={record.code} value={record.code}>{language==='lt'?record.nameLt:record.name} · {t(record.level)} · {record.code}</option>)}</select></label>
      {institution && !programmes.length && <p className="request-catalogue-hint" role="status">{t('No programmes match this selection. Clear the filters or enter the programme manually.')}</p>}
      {programme && <div className="request-programme-details"><p className="eyebrow">{t('Details from the catalogue')}</p><dl><div><dt>{t('Programme state code')}</dt><dd>{programme.code}</dd></div><div><dt>{t('Faculty / academic unit')}</dt><dd>{programme.faculty?t(programme.faculty):t('Not verified for this programme')}</dd></div><div><dt>{t('Qualification family')}</dt><dd>{t(programme.level)}</dd></div><div><dt>{t('Qualification level')}</dt><dd>{programme.eqf?t('Level {level}',{level:programme.eqf}):t('Programme-specific / not assigned')}</dd></div><div><dt>{t('Exact awarded qualification')}</dt><dd>{programme.award || t('Not supplied by register')}</dd></div></dl><a href={source!.href} target="_blank" rel="noopener noreferrer">{t(source!.label)} ↗</a></div>}
    </>}
    <p className="request-catalogue-hint">{t('Selecting a catalogue institution does not send the request to that institution. Your platform administrator reviews it.')}</p>
    <p className="request-catalogue-hint">{t('National registry data')}: {t('State Data Agency / National Agency for Education')} · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · <a href="/catalogue?view=programmes" target="_blank" rel="noopener noreferrer">{t('Sources & coverage')}</a></p>
  </div>
}
