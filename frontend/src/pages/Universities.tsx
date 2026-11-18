import {Link,useSearchParams} from 'react-router-dom'
import {EducationCatalogue,useEducationCatalogue} from '../lib/education'
import {discoveryResults,discoveryUniversities} from '../lib/discovery'
import {universityLocation} from '../lib/studySubjects'
import {t,useLanguage} from '../lib/i18n'
import {EmptyState,LoadState,WorkspaceHeader} from '../components/WorkspaceUI'
import {StudyComparisonTray,UniversityCard} from '../components/StudyDiscoveryUI'
import {DecisionEvidenceNote} from '../components/UniversityDecisionInfo'

export function UniversitiesContent({data}:{data:EducationCatalogue}) {
  useLanguage();const [params,setParams]=useSearchParams(),query=params.get('q')||'',city=params.get('city')||'all'
  const all=discoveryUniversities(data),universities=discoveryUniversities(data,query,city),programmes=discoveryResults(data)
  function filter(key:string,value:string){const next=new URLSearchParams(params);value&&value!=='all'?next.set(key,value):next.delete(key);setParams(next,{replace:true})}
  return <div className="workspace portal-directory portal-has-comparison"><WorkspaceHeader eyebrow={t('Study in Lithuania')} title={t('Find your university')} description={t('Explore universities, specialist academies and the registered foreign university branch in Lithuania.')}><Link className="primary-link" to="/study-options">{t('Browse all programmes')}</Link></WorkspaceHeader><div className="portal-directory-search"><label htmlFor="university-query">{t('Search universities')}<input id="university-query" type="search" value={query} onChange={e=>filter('q',e.target.value)} placeholder={t('University name, abbreviation or location')}/></label><label htmlFor="university-city">{t('University location')}<select id="university-city" value={city} onChange={e=>filter('city',e.target.value)}><option value="all">{t('All university locations')}</option>{[...new Set(all.map(universityLocation))].sort().map(place=><option key={place} value={place}>{place}</option>)}</select></label></div><p role="status" aria-live="polite" className="portal-result-count">{t('{count} universities in this view',{count:universities.length})}</p><p className="study-note">{t('Location is the university’s registered location. Confirm the teaching campus with the university.')}</p>{universities.length?<div className="portal-university-grid">{universities.map(i=><UniversityCard key={i.code} institution={i} count={programmes.filter(row=>row.institution.code===i.code).length}/>)}</div>:<section className="workspace-panel"><EmptyState title={t('No matching universities')}/><button className="secondary-link" type="button" onClick={()=>setParams({})}>{t('Reset filters')}</button></section>}<div className="portal-directory-footnote"><p>{t('Dated reference catalogue')} · {data.metadata.retrievedOn}</p><Link className="text-link" to="/catalogue">{t('Full catalogue & provenance')} ↗</Link></div><DecisionEvidenceNote/><StudyComparisonTray data={data}/></div>
}
export default function Universities(){const {data,loading,error,retry}=useEducationCatalogue();return <><LoadState loading={loading} error={error} retry={retry}/>{data&&!error&&<UniversitiesContent data={data}/>}</>}
