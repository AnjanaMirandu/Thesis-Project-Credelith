import { useEffect, useState } from 'react'
import { t } from './i18n'

export type InstitutionGroup = 'university' | 'college' | 'school'
export type InstitutionEntry = {
  id: string; registryId: string; code: string; name: string; alias: string; group: InstitutionGroup; kind: string; originalType: string;
  entryRole: string; municipality: string; locality: string; registeredOn: string; website: string | null; units: string[]; unitsSource: string | null;
  notice: string | null; noticeSource: string | null; source: string
}
export type ProgrammeEntry = {
  id: string; code: string; name: string; nameLt: string; institution: string; institutionLt: string; institutionCode: string; studyType: string;
  studyTypeLt: string | null; cycleLt: string | null; fieldLt: string | null; subfieldLt: string | null;
  cycle: string | null; level: string; awardFamily: string; eqf: number | null; credits: number | null; field: string | null; subfield: string | null;
  faculty: string | null; facultySource: string | null; award: string | null; awardSource: string | null; languages: string[]; duration: string | null;
  languageSource: string | null; creditNote: string | null;
  registeredOn: string; recordUpdatedOn: string; source: string; levelSource: string
}
export type EducationCatalogue = {
  metadata: { version: number; retrievedOn: string; sourceCounts: { institutions: number; programmes: number }; preferenceExclusions: number;
    summary: { institutionEntries: number; programmeEntries: number; institutionGroups: Record<string, number>; programmeLevels: Record<string, number>; verifiedUnitLists: number; verifiedAcademicUnits: number; verifiedProgrammeFaculties: number; verifiedExactAwards: number; verifiedLanguageEntries: number };
    aikosExport?: { retrievedOn: string; source: string; exportRows: number; uniqueCodes: number; ambiguousAwardsExcluded: number };
    sources: { title: string; url: string; api: string; publisher: string; publishedOn: string; licence: string }[] };
  institutions: InstitutionEntry[]; programmes: ProgrammeEntry[]
}
// Keep the broader union for historical request references, while new discovery
// and requests accept only the current Lithuania-university scope.
export const institutionGroups: Record<string, string> = { university:'University entries' }
export function isSupportedUniversity(entry:InstitutionEntry) {
  return entry.group==='university' && ['Institution','Foreign university branch'].includes(entry.entryRole)
}
export type AcademicUnitOption = { name: string; source: string }
export function institutionAcademicUnits(data: EducationCatalogue, institutionCode: string): AcademicUnitOption[] {
  const entry = data.institutions.find(record => record.code === institutionCode)
  if (!entry || !isSupportedUniversity(entry)) return []
  const units = new Map<string, AcademicUnitOption>()
  if (entry.unitsSource) for (const name of entry.units) units.set(name, {name,source:entry.unitsSource})
  for (const record of data.programmes) {
    if (record.institutionCode === institutionCode && record.faculty && record.facultySource && !units.has(record.faculty)) {
      units.set(record.faculty,{name:record.faculty,source:record.facultySource})
    }
  }
  return [...units.values()].sort((a,b) => t(a.name).localeCompare(t(b.name)))
}
export function normaliseSearch(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() }
function includesWords(content: string, query: string) {
  const text = normaliseSearch(content)
  return normaliseSearch(query).split(/\s+/).filter(Boolean).every(word => text.includes(word))
}
export function filterInstitutions(data: EducationCatalogue, query = '', group = 'all', municipality = 'all', excludeUnits = false) {
  const priority = { university:0, college:1, school:2 }
  return data.institutions.filter(record => isSupportedUniversity(record) && (group === 'all' || record.group === group) && (municipality === 'all' || record.municipality === municipality)
    && (!excludeUnits || !['Academic unit / branch','Associated training centre','Historical / incorporated institution'].includes(record.entryRole))
    && includesWords([record.name, record.alias, record.code, record.kind, record.originalType, record.municipality, record.locality, ...record.units, ...record.units.map(unit=>t(unit))].join(' '), query))
    .sort((a,b) => priority[a.group] - priority[b.group] || Number(b.entryRole === 'Institution') - Number(a.entryRole === 'Institution') || a.name.localeCompare(b.name, 'lt'))
}
export function filterProgrammes(data: EducationCatalogue, query = '', institution = 'all', level = 'all', faculty = 'all', completeness = 'all', language = 'all') {
  const universityCodes=new Set(data.institutions.filter(isSupportedUniversity).map(entry=>entry.code))
  const aliases = new Map(data.institutions.filter(entry => !!entry.alias).map(entry => [entry.code,entry.alias]))
  return data.programmes.filter(record => record.studyType==='University studies' && universityCodes.has(record.institutionCode) && (institution === 'all' || record.institutionCode === institution) && (level === 'all' || record.level === level)
    && (language === 'all' || record.languages.includes(language))
    && (faculty === 'all' || record.faculty === faculty) && (completeness === 'all' || completeness === 'faculty' && !!record.faculty || completeness === 'award' && !!record.award)
    && includesWords([record.name, record.nameLt, record.code, record.institution, record.institutionLt, aliases.get(record.institutionCode), record.level, record.awardFamily, record.award, record.faculty, record.field, record.subfield, record.fieldLt, record.subfieldLt, t(record.level), t(record.awardFamily), record.faculty ? t(record.faculty) : '', ...record.languages, ...record.languages.map(value=>t(value))].filter(Boolean).join(' '), query))
}
export function pageOf<T>(records: T[], requestedPage: number, size = 12) {
  const pages = Math.max(1, Math.ceil(records.length / size))
  const page = Math.min(Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1), pages)
  return { records:records.slice((page - 1) * size, page * size), page, pages, total:records.length }
}
export function validateCatalogue(value: any): value is EducationCatalogue {
  if(value?.metadata?.version !== 1 || !Array.isArray(value.institutions) || !Array.isArray(value.programmes))return false
  const codes=new Set(value.institutions.map((i:InstitutionEntry)=>i.code))
  return value.metadata.summary?.institutionEntries === value.institutions.length && value.metadata.summary?.programmeEntries === value.programmes.length
    && value.institutions.every(isSupportedUniversity) && value.programmes.every((p:ProgrammeEntry)=>p.studyType==='University studies' && codes.has(p.institutionCode))
}
let cached: EducationCatalogue | null = null
export function useEducationCatalogue() {
  const [data, setData] = useState<EducationCatalogue | null>(cached), [loading, setLoading] = useState(!cached), [error, setError] = useState(''), [revision, setRevision] = useState(0)
  useEffect(() => {
    if (cached && !revision) { setData(cached); setLoading(false); return }
    const controller = new AbortController(); setLoading(true); setError('')
    fetch('/reference/education-catalogue.json', {signal:controller.signal}).then(async response => {
      if (!response.ok) throw new Error('Unavailable')
      const value = await response.json()
      if (!validateCatalogue(value)) throw new Error('Incomplete catalogue')
      if (!controller.signal.aborted) { cached = value; setData(value) }
    }).catch(() => { if (!controller.signal.aborted) setError('The education catalogue could not be loaded. Please try again.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])
  return {data, loading, error, retry:() => setRevision(value => value + 1)}
}

const higherSource = 'https://skvc.lrv.lt/en/education-in-lithuania/higher-education/'
export const qualificationLevels = [
  { level:'Doctoral', framework:'LTQF / EQF 8', award:'Doctor of Sciences or Doctor of Arts', provider:'Authorised universities / doctoral providers', note:'A doctoral degree is different from a medical professional qualification. The imported programme source contains no doctoral entries.', source:higherSource },
  { level:'Master', framework:'LTQF / EQF 7', award:'Master degree', provider:'University second-cycle studies', note:'The exact title depends on the programme; for example, Master of Computing.', source:higherSource },
  { level:'Integrated master', framework:'LTQF / EQF 7', award:'Master degree; sometimes with a professional qualification', provider:'Integrated university studies', note:'Combines first and second cycles. Medicine is not automatically a research doctorate.', source:higherSource },
  { level:'Bachelor', framework:'LTQF / EQF 6', award:'Bachelor degree', provider:'University first-cycle studies', note:'The awarded subject title must be checked against the specific programme.', source:higherSource },
  { level:'Professional studies / residency', framework:'Programme-specific', award:'Professional qualification or certificate; no new academic degree', provider:'Authorised professional-study providers', note:'Residency must not be classified as doctoral studies.', source:higherSource },
]
