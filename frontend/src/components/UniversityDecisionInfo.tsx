import {Link} from 'react-router-dom'
import {EducationCatalogue,ProgrammeEntry} from '../lib/education'
import {decisionCheckedOn,feeAmount,feePeriod,feeSource,rankName,TuitionFee,tuitionOptions,tuitionSummary,universityDecision} from '../lib/universityDecisions'
import {locale,t,useLanguage} from '../lib/i18n'
import {programmePath} from '../lib/studySubjects'

export function UniversityMeasures({code}:{code:string}) {
  useLanguage();const record=universityDecision(code),rank=record?.globalRank,rating=record?.rating
  return <dl className="decision-measures">
    <div><dt>{t('Global university ranking')}</dt>{rank?<><dd className="decision-value">#{rank.rank}</dd><span>{rankName(rank)} {rank.edition}</span><a href={rank.source} target="_blank" rel="noopener noreferrer">{t('Ranking source')} ↗</a></>:<><dd className="decision-unavailable">{t('Global rank not verified')}</dd><span>{t('No verified overall position in this collection')}</span></>}</div>
    <div><dt>{t('Student review rating')}</dt>{rating&&rating.score!==null?<><dd className="decision-value"><span className="decision-star" aria-hidden="true">★</span> {new Intl.NumberFormat(locale(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(rating.score)}<span className="decision-scale"> / {rating.scale}</span></dd><span>{t('Studyportals · {count} reported reviews',{count:rating.reviewCount})}</span>{rating.reviewCount<10&&<span className="decision-small-sample">{t('Small review sample')}</span>}<a href={rating.source} target="_blank" rel="noopener noreferrer">{t('Read publisher reviews')} ↗</a></>:rating?.reviewCount===0?<><dd className="decision-unavailable">{t('No published reviews')}</dd><a href={rating.source} target="_blank" rel="noopener noreferrer">{t('Review source')} ↗</a></>:<dd className="decision-unavailable">{t('Student rating not verified')}</dd>}</div>
    <div className="decision-observed"><dt>{t('Evidence reviewed')}</dt><dd>{decisionCheckedOn}</dd><span>{t('Rankings and student opinions measure different things.')}</span></div>
  </dl>
}

function FeeScope({fee,programme}:{fee:TuitionFee;programme?:ProgrammeEntry}) {
  if(fee.scope==='institution-charge')return <span>{t('Published study charge')}</span>
  if(fee.scope==='level-range')return <span>{t('University range')} · {fee.levels.map(level=>t(level)).join(', ')}</span>
  if(fee.scope==='level-rate')return <span>{t('Published qualification-family rate')} · {fee.levels.map(level=>t(level)).join(', ')}</span>
  return <span>{t(programme?'Published programme route':'Programme fee example')}{!programme&&<> · {fee.levels.map(level=>t(level)).join(', ')}</>}</span>
}

export function TuitionSummary({code,programme}:{code:string;programme?:ProgrammeEntry}) {
  useLanguage();const summary=tuitionSummary(code,programme),record=universityDecision(code)
  return <div className="decision-tuition-summary"><span className="decision-caption">{t('Tuition fees')}</span>{summary?<><strong>{feeAmount(summary.min,summary.max)} <small>{feePeriod(summary.source.period)}</small></strong><FeeScope fee={summary.fee} programme={programme}/>{!programme&&summary.fee.scope==='programme'&&summary.source.programmeTitle&&<span>{t(summary.source.programmeTitle)}</span>}<span>{summary.source.academicYear?t('Published cohort: {year}',{year:t(summary.source.academicYear)}):t('Academic year not stated')}</span><span>{t(summary.categories>1?'Multiple applicant categories':summary.fee.audience)}</span>{summary.fee.scope==='level-range'&&programme&&<span>{t('Programme fee not confirmed by this range')}</span>}<a href={summary.source.url} target="_blank" rel="noopener noreferrer">{t('Published fee source')} ↗</a></>:<><strong className="decision-unavailable">{t(programme?'Programme fee not verified':'Tuition fee not verified')}</strong>{record?.tuitionUrl&&<a href={record.tuitionUrl} target="_blank" rel="noopener noreferrer">{t('Check university fees')} ↗</a>}</>}<span className="decision-check-date">{t('Checked: {date}',{date:decisionCheckedOn})}</span></div>
}

export function DecisionSummary({code,programme}:{code:string;programme?:ProgrammeEntry}) {
  return <div className="decision-summary"><TuitionSummary code={code} programme={programme}/><UniversityMeasures code={code}/></div>
}

function FeeRows({fees,data,code,programme}:{fees:TuitionFee[];data:EducationCatalogue;code:string;programme?:ProgrammeEntry}) {
  const language=useLanguage()
  return <div className="decision-fee-grid">{fees.map((fee,index)=>{const source=feeSource(fee),matches=fee.programmes?.flatMap(id=>{const p=data.programmes.find(p=>p.institutionCode===code&&p.code===id);return p?[p]:[]})||[]
    return <article className="decision-fee-option" key={`${fee.source}:${index}`}><div className="decision-fee-scope"><FeeScope fee={fee} programme={programme}/></div><h3>{feeAmount(fee.min,fee.max)} <span>{feePeriod(source.period)}</span></h3><p className="decision-fee-audience">{t(fee.audience)}</p><p>{source.academicYear?t('Published cohort: {year}',{year:t(source.academicYear)}):t('Academic year not stated')}</p>{!programme&&matches.length>0&&<ul className="decision-programme-links">{matches.map(p=><li key={p.code}><Link to={programmePath(p)}>{language==='lt'?p.nameLt:p.name}</Link></li>)}</ul>}{fee.note&&<p className="decision-fee-note">{t(fee.note)}</p>}<a className="text-link" href={source.url} target="_blank" rel="noopener noreferrer">{t('Published fee source')} ↗</a><small>{source.publisher} · {t('Checked: {date}',{date:decisionCheckedOn})}</small></article>
  })}</div>
}

export function TuitionFees({data,code,programme}:{data:EducationCatalogue;code:string;programme?:ProgrammeEntry}) {
  useLanguage();const record=universityDecision(code),fees=tuitionOptions(code,programme)
  const general=fees.filter(f=>f.scope!=='programme'),examples=fees.filter(f=>f.scope==='programme')
  return <section className="decision-fees-section" aria-label={t('Tuition fees')}><div className="decision-fees-heading"><div><p className="eyebrow">{t('Plan your study budget')}</p><h2>{t('Tuition fees')}</h2></div><span>{t('Checked: {date}',{date:decisionCheckedOn})}</span></div><p className="study-note">{t('Published tuition depends on the programme, applicant category and entry cohort. Housing, living costs and additional charges are separate. Funding or discounts are not assumed.')}</p>{programme&&general.some(f=>f.scope==='level-range')&&<p className="decision-range-note">{t('These are university reference ranges for this qualification family. The fee for this particular programme has not been verified.')}</p>}{programme?<FeeRows fees={fees} data={data} code={code} programme={programme}/>:<><FeeRows fees={general.length?general:examples} data={data} code={code}/>{general.length>0&&examples.length>0&&<details className="decision-programme-examples"><summary>{t('Programme-specific fee examples')} · {examples.length}</summary><FeeRows fees={examples} data={data} code={code}/></details>}</>}{!fees.length&&<p className="decision-unavailable">{t(programme?'Programme fee not verified':'Tuition fee not verified')}</p>}{record?.note&&<p className="study-note">{t(record.note)}</p>}{record?.tuitionUrl&&<a className="secondary-link" href={record.tuitionUrl} target="_blank" rel="noopener noreferrer">{t('Check university fees')} ↗</a>}<p className="study-note">{t('Semester amounts are shown per semester. A payment period or cohort not established by the source stays marked as not stated.')}</p></section>
}

export function DecisionEvidenceNote(){useLanguage();return <p className="decision-evidence-note">{t('World rankings describe the whole institution, not a guaranteed programme experience. Student ratings are publisher-reported opinions from self-selected reviewers; small samples need extra care. Missing data does not mean poor quality or free tuition.')}</p>}
