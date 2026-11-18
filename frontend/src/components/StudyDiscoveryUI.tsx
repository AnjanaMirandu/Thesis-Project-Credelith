import {Link} from 'react-router-dom'
import {EducationCatalogue,InstitutionEntry,ProgrammeEntry} from '../lib/education'
import {t,useLanguage} from '../lib/i18n'
import {programmePath,universityLocation,universityName} from '../lib/studySubjects'
import {admissionsGuide,programmeMatch} from '../lib/studyOptions'
import {useStudyPlan,PLAN_LIMIT} from '../lib/studyPlan'
import {useStudyComparison} from '../lib/StudyWorkspace'
import {Icon} from './WorkspaceUI'
import InstitutionInsight from './InstitutionInsight'
import {DecisionSummary} from './UniversityDecisionInfo'

export function ProgrammeFacts({programme:p}:{programme:ProgrammeEntry}) {
  useLanguage()
  return <dl className="study-facts"><div><dt>{t('Qualification family')}</dt><dd>{t(p.level)}{p.eqf?` · EQF ${p.eqf}`:''}</dd></div><div><dt>{t('Credits')}</dt><dd>{p.credits?`${p.credits} ECTS`:t('Not supplied')}</dd></div><div><dt>{t('Published duration')}</dt><dd>{p.duration?t(p.duration):t('Not supplied')}</dd></div><div><dt>{t('Published language track')}</dt><dd>{p.languages.length?p.languages.map(item=>t(item)).join(', '):t('Not supplied')}</dd></div><div><dt>{t('Faculty / academic unit')}</dt><dd>{p.faculty?t(p.faculty):t('Not verified for this programme')}</dd></div><div><dt>{t('Exact awarded qualification')}</dt><dd>{p.award||t('Not supplied by register')}</dd></div></dl>
}
export function ProgrammeChoices({programme,plan,comparison}:{programme:ProgrammeEntry;plan:ReturnType<typeof useStudyPlan>;comparison:ReturnType<typeof useStudyComparison>}) {
  useLanguage();const saved=plan.entries.some(p=>p.programmeCode===programme.code&&p.institutionCode===programme.institutionCode),selected=comparison.has(programme)
  return <div className="portal-choice-actions"><button type="button" className="secondary-link study-save-button" disabled={!plan.ready||!saved&&plan.entries.length>=PLAN_LIMIT} aria-pressed={saved} onClick={()=>plan.toggle(programme.code,programme.institutionCode)}><Icon name="record"/>{t(saved?'Saved to study plan':'Save to study plan')}</button><button type="button" className="secondary-link" disabled={!selected&&comparison.full} aria-pressed={selected} onClick={()=>comparison.toggle(programme)}>{t(selected?'Remove from comparison':'Compare programme')}</button></div>
}
export function UniversityCard({institution:i,count}:{institution:InstitutionEntry;count:number}) {
  const language=useLanguage()
  return <article className="portal-university-card"><span className="portal-university-mark" aria-hidden="true">{universityName(i,language).split(/\s+/).slice(0,2).map(word=>word[0]).join('')}</span><p className="eyebrow">{universityLocation(i)} · {t('Lithuania')}</p><h3><Link to={`/universities/${i.code}`}>{universityName(i,language)}</Link></h3><p>{t('{count} programmes in this catalogue',{count})}</p><DecisionSummary code={i.code}/><Link className="text-link" to={`/universities/${i.code}`}>{t('Explore university')} <Icon name="arrow"/></Link></article>
}
export function StudyComparisonTray({data}:{data:EducationCatalogue}) {
  const language=useLanguage(),comparison=useStudyComparison(data)
  if(!comparison.selected.length)return null
  return <aside className="portal-comparison-tray" aria-label={t('Programme comparison')}><div><strong>{t('Your comparison')} · {comparison.selected.length}/3</strong><p>{comparison.selected.map(p=>language==='lt'?p.nameLt:p.name).join(' · ')}</p></div><Link className="primary-link" to="/study-options#study-comparison">{t('Compare selected')}</Link><button type="button" className="text-link" onClick={comparison.clear}>{t('Clear comparison')}</button></aside>
}
export function ProgrammeCard({programme:p,institution:i,plan,comparison,query='',related=true}:{programme:ProgrammeEntry;institution:InstitutionEntry;plan:ReturnType<typeof useStudyPlan>;comparison:ReturnType<typeof useStudyComparison>;query?:string;related?:boolean}) {
  const language=useLanguage(),guide=admissionsGuide(i.code),match=programmeMatch(p,query,related)
  return <article className="portal-programme-card" data-programme={p.code}><div className="portal-card-heading"><span className="portal-degree-label">{t(p.level)}</span><span className="study-state-code">{p.code}</span></div><h2><Link to={programmePath(p)}>{language==='lt'?p.nameLt:p.name}</Link></h2><Link className="portal-provider-link" to={`/universities/${i.code}`}>{universityName(i,language)}</Link><p className="portal-location">{universityLocation(i)} · {t('Lithuania')} <span>{t('University location')}</span></p>{match?.label&&<p className="study-match-reason">{t(match.label)}</p>}<dl className="portal-quick-facts"><div><dt>{t('Published duration')}</dt><dd>{p.duration?t(p.duration):t('Not supplied')}</dd></div><div><dt>{t('Credits')}</dt><dd>{p.credits?`${p.credits} ECTS`:t('Not supplied')}</dd></div><div><dt>{t('Published language track')}</dt><dd>{p.languages.length?p.languages.map(l=>t(l)).join(', '):t('Not supplied')}</dd></div></dl><DecisionSummary code={i.code} programme={p}/><ProgrammeChoices programme={p} plan={plan} comparison={comparison}/><div className="portal-card-footer"><Link className="primary-link" to={programmePath(p)}>{t('View programme')} <Icon name="arrow"/></Link>{guide&&<a className="text-link" href={guide.url} target="_blank" rel="noopener noreferrer">{t('Official admissions guide')} ↗</a>}</div><details className="portal-card-context"><summary>{t('About this university')}</summary><InstitutionInsight code={i.code}/></details></article>
}
