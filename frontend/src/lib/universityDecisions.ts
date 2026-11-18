import snapshot from '../data/university-decisions.json'
import {ProgrammeEntry} from './education'
import {locale,t} from './i18n'

export type FeeSource={url:string;publisher:string;academicYear:string|null;period:'year'|'semester'|'unspecified';programmeTitle?:string}
export type TuitionFee={source:string;scope:'programme'|'level-range'|'level-rate'|'institution-charge';levels:string[];programmes?:string[];min:number;max:number;audience:string;note?:string}
export type WorldRank={publisher:'QS'|'THE';edition:number;rank:string;source:string}
export type StudentRating={score:number|null;scale:5;reviewCount:number;source:string}
export type UniversityDecision={tuitionUrl:string;fees:TuitionFee[];globalRank:WorldRank|null;rating:StudentRating|null;note?:string}
type Snapshot={version:number;checkedOn:string;currency:string;feeSources:Record<string,FeeSource>;institutions:Record<string,UniversityDecision>}
export const decisionEvidence=snapshot as Snapshot
export const decisionCheckedOn=decisionEvidence.checkedOn
export function universityDecision(code:string):UniversityDecision|null {return Object.prototype.hasOwnProperty.call(decisionEvidence.institutions,code)?decisionEvidence.institutions[code]:null}
export function feeSource(fee:TuitionFee):FeeSource {return decisionEvidence.feeSources[fee.source]}

// A price is matched by institution, programme code and qualification family.
// A university range is returned only as a range; it never becomes an exact quote.
export function tuitionOptions(code:string,programme?:ProgrammeEntry):TuitionFee[] {
  const record=universityDecision(code)
  if(!record||programme&&programme.institutionCode!==code)return []
  if(!programme)return record.fees
  const eligible=record.fees.filter(fee=>fee.levels.includes(programme.level)||fee.scope==='institution-charge')
  const exact=eligible.filter(fee=>fee.scope==='programme'&&fee.programmes?.includes(programme.code))
  return exact.length?exact:eligible.filter(fee=>fee.scope!=='programme')
}
export function tuitionSummary(code:string,programme?:ProgrammeEntry) {
  const fees=tuitionOptions(code,programme)
  const first=programme?fees[0]:fees.find(fee=>fee.scope!=='programme')||fees[0]
  if(!first)return null
  // Keep periods, cohorts, levels and scope separate. No semester-to-year conversion.
  const same=fees.filter(fee=>fee.source===first.source&&fee.scope===first.scope&&fee.levels.join('|')===first.levels.join('|'))
  return {fee:first,source:feeSource(first),min:Math.min(...same.map(f=>f.min)),max:Math.max(...same.map(f=>f.max)),categories:new Set(same.map(f=>f.audience)).size}
}
export function feeAmount(min:number,max:number) {
  const currency=new Intl.NumberFormat(locale(),{style:'currency',currency:'EUR',maximumFractionDigits:0})
  return min===max?currency.format(min):`${currency.format(min)}–${currency.format(max)}`
}
export function feePeriod(period:FeeSource['period']) {return t(period==='year'?'per academic year':period==='semester'?'per semester':'Payment period not stated')}
export function rankName(rank:WorldRank) {return rank.publisher==='QS'?'QS World University Rankings':'THE World University Rankings'}
