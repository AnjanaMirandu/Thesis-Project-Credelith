import RequestDocumentLink from '../components/RequestDocumentLink'
import { locale, t, useLanguage } from '../lib/i18n'
import { useDeferredValue, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AcademicUnitOption, EducationCatalogue, filterInstitutions, filterProgrammes, InstitutionEntry, institutionAcademicUnits, pageOf, ProgrammeEntry, qualificationLevels, useEducationCatalogue } from '../lib/education'
import { formatDate } from '../lib/workspace'
import { EmptyState, Icon, LoadState, WorkspaceHeader } from '../components/WorkspaceUI'
import { browserSourceUrl, institutionSource, programmeSource, programmeDataset, institutionDataset } from '../lib/catalogueLinks'

type View = 'institutions' | 'programmes' | 'levels'
function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  useLanguage()
  return <a href={browserSourceUrl(href)} target="_blank" rel="noopener noreferrer">{children} <span aria-hidden="true">↗</span></a>
}
function InstitutionCard({ entry, programmeCount, showProgrammes, selectedUnit }: { entry: InstitutionEntry; programmeCount: number; showProgrammes: () => void; selectedUnit?: AcademicUnitOption }) {
  useLanguage()
  const higher = entry.group==='university'
  const primarySource = institutionSource(entry.code)
  return <article className="institution-entry">
    <div className="institution-entry-top"><span className={`education-type education-${entry.group}`}>{t(entry.kind)}</span><span>{t(entry.entryRole)}</span></div>
    <h2>{entry.name}</h2>{entry.alias && <p className="institution-alias">{entry.alias}</p>}
    <dl className="institution-facts"><div><dt>{t("Municipality")}</dt><dd>{entry.municipality || t("Not supplied")}</dd></div><div><dt>{t("Locality")}</dt><dd>{entry.locality || t("Not supplied")}</dd></div><div><dt>{t("Registry code")}</dt><dd>{entry.code || t("Not supplied")}</dd></div></dl>
    {entry.notice && <p className="institution-change-notice">{t(entry.notice)} {entry.noticeSource && <SourceLink href={entry.noticeSource}>{t("Change source")}</SourceLink>}</p>}
    {selectedUnit && <div className="selected-academic-unit"><p className="eyebrow">{t('Faculty / academic unit')}</p><strong>{t(selectedUnit.name)}</strong><SourceLink href={selectedUnit.source}>{t('Faculty source')}</SourceLink>{programmeCount === 0 && <p>{t('Programme mappings for this academic unit have not been verified in this catalogue.')}</p>}</div>}
    {entry.units.length > 0 ? <details className="academic-unit-list"><summary>{t("Published academic units") + " "}<span>{entry.units.length}</span></summary><p>{t("Faculties, academies, institutes and schools retain their published names. This verified selection is not a complete organisational chart.")}</p><ul>{entry.units.map(unit => <li key={unit}>{t(unit)}</li>)}</ul>{entry.unitsSource && <SourceLink href={entry.unitsSource}>{t("Academic-unit source")}</SourceLink>}</details> : higher && <p className="catalogue-missing-detail">{t("Academic-unit details have not been verified for this entry.")}</p>}
    <div className="institution-entry-links"><SourceLink href={primarySource.href}>{t(primarySource.label)}</SourceLink>{primarySource.kind !== 'dataset' && <SourceLink href={institutionDataset}>{t('Institution dataset')}</SourceLink>}{entry.website && <SourceLink href={entry.website}>{t("Institution website")}</SourceLink>}{programmeCount > 0 && <button onClick={showProgrammes}>{t("Registered programmes (")}{programmeCount}) →</button>}</div>
  </article>
}
function ProgrammeCard({ record }: { record: ProgrammeEntry }) {
  const interfaceLanguage = useLanguage()
  const title = interfaceLanguage === 'lt' ? record.nameLt : record.name
  const secondaryTitle = interfaceLanguage === 'lt' ? record.name : record.nameLt
  const creditDifference = record.creditNote?.match(/AIKOS lists ([\d.]+) credits; the SMPKR snapshot lists ([\d.]+)/)
  const primarySource = programmeSource(record.code, record.institutionCode)
  return <article className="catalogue-record national-programme">
    <div className="programme-type-line"><span className="education-type">{t(record.level)}</span><span>{record.code}</span></div>
    <p className="catalogue-institution">{interfaceLanguage === 'lt' ? record.institutionLt || record.institution : record.institution}</p><h2>{title}</h2>{title !== secondaryTitle && <p className="programme-lithuanian">{secondaryTitle}</p>}
    <dl><div><dt>{t("Study type / cycle")}</dt><dd>{interfaceLanguage === 'lt' ? record.studyTypeLt || t(record.studyType) : record.studyType}{record.cycle && <> · {interfaceLanguage === 'lt' ? record.cycleLt || t(record.cycle) : record.cycle}</>}</dd></div><div><dt>{t("Degree / qualification family")}</dt><dd>{t(record.awardFamily)}</dd></div><div><dt>{t("LTQF / EQF cycle mapping")}</dt><dd>{record.eqf ? t('Level {level}',{level:record.eqf}) : t("Programme-specific / not assigned")}</dd></div><div><dt>{t("Credits")}</dt><dd>{record.credits ? `${record.credits} ECTS` : t("Not supplied")}</dd></div><div><dt>{t("Faculty / academic unit")}</dt><dd className={!record.faculty ? 'unverified-value' : ''}>{record.faculty ? t(record.faculty) : t('Not verified for this programme')}</dd></div><div><dt>{t("Exact awarded qualification")}</dt><dd className={!record.award ? 'unverified-value' : ''}>{record.award || t("Not supplied by register")}</dd></div>{record.duration && <div><dt>{t("Published duration")}</dt><dd>{t(record.duration)}</dd></div>}{record.languages?.length > 0 && <div><dt>{t("Published language track")}</dt><dd>{record.languages.map(value=>t(value)).join(', ')}</dd></div>}</dl>
    <p className="programme-area">{(interfaceLanguage === 'lt' ? [record.fieldLt || record.field,record.subfieldLt || record.subfield] : [record.field,record.subfield]).filter(Boolean).join(' · ')}</p>{record.creditNote && <p className="institution-change-notice">{creditDifference ? t('AIKOS lists {aikos} credits; the SMPKR snapshot lists {smpkr}. Check the institutional programme source.',{aikos:creditDifference[1],smpkr:creditDifference[2]}) : record.creditNote}</p>}

    <div className="catalogue-source"><SourceLink href={primarySource.href}>{t(primarySource.label)}</SourceLink>{primarySource.kind !== 'dataset' && <SourceLink href={programmeDataset}>{t('Programme dataset')}</SourceLink>}<span>{t("Record updated") + " "}{formatDate(record.recordUpdatedOn)}</span></div>
    <div className="programme-detail-sources"><SourceLink href={record.levelSource}>{t("Qualification family source")}</SourceLink>{record.facultySource && <SourceLink href={record.facultySource}>{t("Faculty source")}</SourceLink>}{record.awardSource && <SourceLink href={record.awardSource}>{t("Exact award source")}</SourceLink>}{record.languageSource && <SourceLink href={record.languageSource}>{t("Language source")}</SourceLink>}</div>
    <div className="catalogue-request-action"><RequestDocumentLink programme={record}/><p>{t('For academic records you already hold')}</p></div>
  </article>
}
function LevelGuide() {
  useLanguage()
  return <section className="qualification-guide"><div className="guide-introduction"><p className="eyebrow">{t("Lithuanian qualification structure")}</p><h2>{t("The right qualification at the right level")}</h2><p>{t("Institution type, study cycle and awarded qualification are distinct. These are national qualification families, not claims that every institution offers every level.")}</p></div><div className="qualification-level-grid">{qualificationLevels.map(item => <article key={t(item.level)}><div><span>{t(item.framework)}</span><h3>{t(item.level)}</h3></div><strong>{t(item.award)}</strong><p>{t(item.provider)}</p><p>{t(item.note)}</p><SourceLink href={item.source}>{t("Official explanation")}</SourceLink></article>)}</div><p className="guide-framework-source"><SourceLink href="https://skvc.lrv.lt/en/education-in-lithuania/national-qualifications-framework/">{t("National Qualifications Framework")}</SourceLink></p></section>
}
export function CatalogueContent({ data }: { data: EducationCatalogue }) {
  const interfaceLanguage = useLanguage()
  const [params] = useSearchParams()
  const initialView = params.get('view')
  const [view, setView] = useState<View>(initialView === 'programmes' || initialView === 'levels' ? initialView : initialView === 'institutions' || params.has('type') ? 'institutions' : params.has('q') ? 'programmes' : 'institutions')
  const [query, setQuery] = useState(params.get('q') || '')
  const [directoryInstitution, setDirectoryInstitution] = useState(params.get('institution') || 'all'), [directoryUnit, setDirectoryUnit] = useState(params.get('faculty') || 'all')
  const [institution, setInstitution] = useState(data.programmes.some(record => record.institutionCode === params.get('institution')) ? params.get('institution')! : 'all'), [level, setLevel] = useState('all'), [faculty, setFaculty] = useState(params.get('faculty') || 'all'), [completeness, setCompleteness] = useState('all')
  const [page, setPage] = useState(1)
  const [language, setLanguage] = useState('all')
  const deferredQuery = useDeferredValue(query)
  const { metadata } = data
  const directoryInstitutions = useMemo(() => filterInstitutions(data), [data])
  const selectedInstitution = directoryInstitutions.find(entry => entry.code === directoryInstitution)
  const directoryUnits = useMemo(() => institutionAcademicUnits(data,selectedInstitution?.code || ''), [data,selectedInstitution?.code,interfaceLanguage])
  const selectedUnit = directoryUnits.find(unit => unit.name === directoryUnit)
  const programmeInstitutions = useMemo(() => [...new Map(data.programmes.map(record => [record.institutionCode,{code:record.institutionCode,name:interfaceLanguage === 'lt' ? record.institutionLt || record.institution : record.institution}])).values()].sort((a,b) => a.name.localeCompare(b.name)), [data,interfaceLanguage])
  const faculties = useMemo(() => [...new Set(data.programmes.filter(record => record.institutionCode === institution).map(record => record.faculty).filter((value): value is string => !!value))].sort((a,b) => t(a).localeCompare(t(b))), [data,institution,interfaceLanguage])
  const programmeFaculty = faculties.includes(faculty) ? faculty : 'all'
  const programmeCounts = useMemo(() => { const counts = new Map<string,number>(); for (const record of data.programmes) counts.set(record.institutionCode,(counts.get(record.institutionCode) || 0)+1); return counts }, [data])
  const institutionMatches = useMemo(() => filterInstitutions(data,deferredQuery).filter(entry => !selectedInstitution || entry.code === selectedInstitution.code), [data,deferredQuery,selectedInstitution?.code,interfaceLanguage])
  const programmeMatches = useMemo(() => filterProgrammes(data,deferredQuery,institution,level,programmeFaculty,completeness,language), [data,deferredQuery,institution,level,programmeFaculty,completeness,language,interfaceLanguage])
  const institutionPage = pageOf(institutionMatches,page), programmePage = pageOf(programmeMatches,page)
  const pagination = view === 'institutions' ? institutionPage : programmePage
  function changeView(value: View) { setView(value); setPage(1) }
  function reset() { setQuery('');  setDirectoryInstitution('all'); setDirectoryUnit('all'); setInstitution('all'); setLevel('all'); setFaculty('all'); setCompleteness('all'); setLanguage('all');  setPage(1) }
  function goToPage(value: number) { setPage(value); document.getElementById('catalogue-results')?.scrollIntoView({block:'start'}) }
  return <>
    <div className="national-coverage"><div><span>{data.institutions.length.toLocaleString(locale())}</span><p>{t("University-sector providers")}</p></div><div><span>{data.programmes.length.toLocaleString(locale())}</span><p>{t("Registered programme entries")}</p></div><div><span>{metadata.summary.verifiedProgrammeFaculties}</span><p>{t("Verified programme faculty mappings")}</p></div></div>
    <div className="section-navigation catalogue-navigation" aria-label={t("Education catalogue sections")}>{(['institutions','programmes','levels'] as View[]).map(value => <button key={value} aria-pressed={view === value} onClick={() => changeView(value)}>{{institutions:t("Universities"),programmes:t("Programmes & degrees"),levels:t("Qualification levels")}[value]}</button>)}</div>
    <details className="national-provenance"><summary><span>{t('Official registry snapshots · retrieved')} {formatDate(metadata.retrievedOn)}</span><span>{t('Sources & coverage')}</span></summary><div>
      <p>{t('Complete source downloads contain {institutions} institution rows and {programmes} programme rows. This catalogue includes only current university-sector providers in Lithuania and their university-study programmes. It is a dated reference collection, not a live national register.',{institutions:metadata.sourceCounts.institutions.toLocaleString(locale()),programmes:metadata.sourceCounts.programmes.toLocaleString(locale())})}</p>
      <ul>{metadata.sources.map(source => <li key={source.url}><SourceLink href={source.url}>{t(source.title)}</SourceLink> · {t(source.publisher)} {t('· publication')} {formatDate(source.publishedOn)} · {source.licence}</li>)}</ul>
      <p>{t('Specialist academies and a foreign university branch are included under their registered university-sector classification. Faculties remain within their own university; historical and incorporated institutions are excluded. Registry status does not establish current accreditation or an open intake.')}</p>
      <p>{t('Academic-unit names: {units}, from {lists} institutional source lists. Verified programme-to-faculty mappings: {faculties}. Verified exact award titles: {awards}. Other fields remain marked as unverified or not supplied.',{units:metadata.summary.verifiedAcademicUnits,lists:metadata.summary.verifiedUnitLists,faculties:metadata.summary.verifiedProgrammeFaculties,awards:metadata.summary.verifiedExactAwards})}</p>
      <p>{t('The national programme source contains no doctoral entries. Only university-study programmes linked to the included providers are shown. No student personal records are included.')}</p>
    </div></details>
    {metadata.aikosExport && <p className="aikos-source-note"><SourceLink href={metadata.aikosExport.source}>{t('AIKOS programme export')}</SourceLink> · {t('Published language records: {languages}. Verified exact award titles across available sources: {awards}. Blank source cells remain marked as not supplied.',{languages:metadata.summary.verifiedLanguageEntries.toLocaleString(locale()),awards:metadata.summary.verifiedExactAwards})}</p>}
    {view === 'levels' ? <LevelGuide/> : <>
      <section className="catalogue-search"><label className="catalogue-search-label" htmlFor="catalogue-search">{view === 'institutions' ? t("Find a university or faculty") : t("Find a programme, degree or faculty")}</label><div className="search-field"><Icon name="search"/><input id="catalogue-search" type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder={view === 'institutions' ? t("Name, VU, KTU, faculty or registry code") : t("Programme name, qualification, faculty or state code")}/></div>
        <div className="catalogue-filters">{view === 'institutions' ? <>
          
          <label htmlFor="directory-institution">{t('University')}<select id="directory-institution" value={selectedInstitution?.code || 'all'} onChange={event => { setDirectoryInstitution(event.target.value); setDirectoryUnit('all'); setPage(1) }}><option value="all">{t('All Lithuanian universities')}</option>{directoryInstitutions.map(entry => <option key={entry.code} value={entry.code}>{interfaceLanguage === 'en' && entry.alias ? `${entry.alias} · ${entry.name}` : entry.name}</option>)}</select></label>
          <label htmlFor="directory-faculty">{t('Faculty / academic unit')}<select id="directory-faculty" aria-describedby="directory-faculty-hint" disabled={!selectedInstitution || !directoryUnits.length} value={selectedUnit?.name || 'all'} onChange={event => { setDirectoryUnit(event.target.value); setPage(1) }}><option value="all">{t(!selectedInstitution ? 'Select an institution first' : !directoryUnits.length ? 'Faculty data not verified' : 'All faculties / academic units')}</option>{directoryUnits.map(unit => <option key={unit.name} value={unit.name}>{t(unit.name)}</option>)}</select></label>
        </> : <>
          <label htmlFor="programme-institution">{t('Registered institution / body')}<select id="programme-institution" value={institution} onChange={event => { setInstitution(event.target.value); setFaculty('all'); setPage(1) }}><option value="all">{t('All registered institutions / bodies')}</option>{programmeInstitutions.map(entry => <option key={entry.code} value={entry.code}>{entry.name}</option>)}</select></label>
          <label>{t('Qualification family')}<select value={level} onChange={event => { setLevel(event.target.value); setPage(1) }}><option value="all">{t('All qualification families')}</option>{Object.keys(metadata.summary.programmeLevels).sort().map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
          <label htmlFor="programme-faculty">{t('Verified faculty')}<select id="programme-faculty" aria-describedby="programme-faculty-hint" disabled={institution === 'all' || !faculties.length} value={programmeFaculty} onChange={event => { setFaculty(event.target.value); setPage(1) }}><option value="all">{t(institution === 'all' ? 'Select an institution first' : !faculties.length ? 'Faculty data not verified' : 'All faculties / unspecified')}</option>{faculties.map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
          <label>{t('Verified detail')}<select value={completeness} onChange={event => { setCompleteness(event.target.value); setPage(1) }}><option value="all">{t('All register entries')}</option><option value="faculty">{t('With verified faculty')}</option><option value="award">{t('With verified exact award')}</option></select></label>
        </>}
          {view === 'programmes' && <label>{t("Published teaching languages")}<select value={language} onChange={event => { setLanguage(event.target.value); setPage(1) }}><option value="all">{t("Any / not supplied")}</option>{[...new Set(data.programmes.flatMap(record => record.languages))].sort().map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>}<button className="text-link" onClick={reset}>{t("Reset filters")}</button></div>
        {view === 'institutions' ? <>
          <p className="catalogue-filter-hint" id="directory-faculty-hint">{t(!selectedInstitution ? 'Faculties are shown for the selected university.' : !directoryUnits.length ? 'Verified faculty information is not yet available for this institution.' : 'Only academic units verified for this institution are listed.')}</p>

        </> : <p className="catalogue-filter-hint" id="programme-faculty-hint">{t(institution === 'all' ? 'Faculties are shown for the selected university.' : !faculties.length ? 'Verified programme-to-faculty mappings are not available for this institution.' : 'Only verified programme-to-faculty mappings are listed.')}</p>}
      </section>
      <div className="collection-caption" id="catalogue-results"><span role="status">{t(view === 'institutions' ? 'Institution results: {count} · page {page} of {pages}' : 'Programme results: {count} · page {page} of {pages}',{count:pagination.total.toLocaleString(locale()),page:pagination.page,pages:pagination.pages})}</span><span>{t("Source-linked reference information")}</span></div>
      {pagination.total === 0 ? <div className="workspace-panel"><EmptyState title={t("No matching records")}>{t("Try another institution, faculty, qualification family or search. Missing faculty information does not mean that an institution has no faculties.")}</EmptyState></div> : view === 'institutions' ? <div className="institution-grid">{institutionPage.records.map(entry => <InstitutionCard key={entry.id} entry={entry} selectedUnit={selectedUnit} programmeCount={selectedUnit ? data.programmes.filter(record => record.institutionCode === entry.code && record.faculty === selectedUnit.name).length : programmeCounts.get(entry.code) || 0} showProgrammes={() => { setInstitution(entry.code); setQuery(''); setLevel('all'); setFaculty(selectedUnit?.name || 'all'); setCompleteness('all'); setLanguage('all'); changeView('programmes') }}/>)}</div> : <div className="catalogue-grid">{programmePage.records.map(record => <ProgrammeCard key={record.id} record={record}/>)}</div>}
      {pagination.pages > 1 && <nav className="catalogue-pagination" aria-label={t("Catalogue results pages")}><button className="secondary-link" disabled={pagination.page <= 1} onClick={() => goToPage(pagination.page-1)}>{t("← Previous")}</button><span>{t("Page") + " "}{pagination.page}{" " + t("of") + " "}{pagination.pages}</span><button className="secondary-link" disabled={pagination.page >= pagination.pages} onClick={() => goToPage(pagination.page+1)}>{t("Next →")}</button></nav>}
    </>}
    <p className="catalogue-attribution">{t("The two national API datasets are adapted from State Data Agency / National Agency for Education open data under") + " "}<SourceLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</SourceLink>{t(". Additional AIKOS and institutional facts have their own linked sources. English display labels, cycle mappings and verified faculty enrichments were added. These references are not personal credentials or institutional partnerships.")} {t('Proper names and exact award titles retain their published wording.')}</p>
  </>
}
export default function QualificationCatalogue() {
  useLanguage()
  const { data, loading, error, retry } = useEducationCatalogue()
  return <div className="workspace catalogue-page"><WorkspaceHeader eyebrow={t("Lithuanian university reference collection")} title={t("Institutions. Programmes. Qualifications.")} description={t("Explore Lithuanian universities, with sourced programme and qualification information.")}/>
    <LoadState loading={loading} error={t(error)} retry={retry}/>{!loading && !error && data && <CatalogueContent data={data}/>}
  </div>
}
