# Lithuanian university reference catalogue

Retrieved and reviewed on **29 October 2026**. This is public institutional/programme information, separate from personal academic credentials. It does not create affiliations, connected issuers, accredited student records or claims that a person holds a qualification.

University-only scope applied on **30 October 2026**. See [project scope](project-scope.md) for the implementation and future expansion boundary.

## Coverage

| Collection | Source rows fetched | Published entries / details |
| --- | ---: | ---: |
| ŠMIR education and research institutions | 10,034 | 17 current university-sector providers, including specialist academies and a foreign university branch |
| SMPKR study and training programmes | 6,304 | 975 university-study programmes linked to the included providers |
| AIKOS public study-programme export | 1,436 | 1,404 unique state codes; matching records enrich the SMPKR collection |
| Published academic-unit names | Institutional sources | 75 names across 9 source lists |
| Programme-to-faculty mappings | Explicitly faculty-grouped institutional pages | 172 programme entries |
| Exact awarded qualifications | AIKOS and institutional sources | 170 programme entries |
| Published teaching languages | AIKOS and institutional sources | 935 programme entries |

The current collection publishes only university-sector providers with current institution/foreign-university-branch roles. Colleges, general education schools, vocational, pre-school and non-formal providers are excluded. Standalone academic units, associated centres and historical/incorporated providers are excluded. College-study programmes are excluded even when a current university administers them. Faculties remain nested within their own university. Source codes are retained and historical programmes are never silently reassigned to a successor provider. The importer enforces this scope on future refreshes.

One institution remains excluded in accordance with the project owner's earlier identity-exclusion instruction. Natural-person/other educational providers, support services and research institutes are outside the published provider categories. Original source histories include deregistered institutions and withdrawn programmes; these are not part of the published collection. Source absence of deregistration is not independent evidence of present operation or accreditation.

## Primary national sources

1. State Data Agency, [Education and research institutions](https://data.gov.lt/datasets/2024/), based on ŠMIR. Resource publication shown by the portal: **15 May 2026**. [Public API](https://get.data.gov.lt/datasets/gov/lsd/svietimo_istaigos/SvietimoIstaiga). Licence: **CC BY 4.0**.
2. State Data Agency / National Agency for Education, [Study and training programme data](https://data.gov.lt/datasets/3918/?resource_version=949), based on SMPKR. Resource publication shown by the portal: **1 August 2026**. [Public API](https://get.data.gov.lt/datasets/gov/nsa/smpkr/studiju_mokymu_programu_duomenys/StudijuPrograma). Licence: **CC BY 4.0**.
3. National Agency for Education, [AIKOS study-programme register](https://www.aikos.smm.lt/Registrai/Studiju-programos/SitePages/Pagrindinis.aspx), public XLSX export selected using its normal export function on 29 October 2026. The original workbook is retained unchanged in the local source cache. Duplicate codes were consolidated; blank qualification cells were not treated as zero or invented titles. Only unique state-code and exact normalised title matches enrich the programme snapshot. An explicit open licence was not established for this export; the app uses attributed factual fields, not a redistribution of the workbook or descriptions.

Complete API downloads are paginated using the [official API documentation](https://docs.data.gov.lt/projects/atviriduomenys/latest/api/index.html) and reconciled to `count()` responses. Source identifiers, dates, totals and SHA-256 hashes are retained in snapshot metadata. Display translations, qualification-family mappings and faculty enrichments are adaptations rather than raw registry claims. API dataset attribution and licensing are displayed on the website.

## Faculties and programme relationships

The following institutional pages provide explicit programme groups. Enrichment matches **programme state code, registering-institution code, exact normalised programme title and, where available, study cycle**. It does not equate a subject field with a faculty. Three ambiguous faculty assignments were excluded.

- Vilnius University: [bachelor/integrated programmes](https://www.vu.lt/stojantiesiems/bakalauro), [master's programmes](https://www.vu.lt/stojantiesiems/magistranturos), [academic-unit contacts](https://www.vu.lt/en/contacts).
- LSMU: [2026–2027 academic study plans grouped by faculty](https://lsmu.lt/en/for-students/academic-information/).
- KTU: [faculty list](https://en.ktu.edu/faculties/), [Informatics](https://admissions.ktu.edu/programme/b-informatics/), [Software Engineering master's](https://admissions.ktu.edu/programme/m-software-engineering/).
- VILNIUS TECH: [academic units](https://vilniustech.lt/en/faculties/), [Information Systems programme](https://vilniustech.lt/en/study-programme/information-systems-17045-u-454/).
- Klaipėda University: [academic divisions](https://www.ku.lt/en/university/structure-1-1), [Informatics](https://www.ku.lt/en/bachelors-degree/fall-intake/informatics).
- Vytautas Magnus University: [2024 annual report, published 2025](https://www.vdu.lt/wp-content/uploads/2025/04/VDU-ataskaita-2024-EN-WEB_1.pdf). This is an explicitly dated published structure, not a live organisational chart.
- MRU: [2026 academic-unit contacts](https://www.mruni.eu/wp-content/uploads/2026/03/contactsEN.pdf).
- LMTA: [current faculty / National Film School contact list](https://lmta.lt/kontaktai/).
- Vilnius Academy of Arts: [four campus faculties](https://www.vda.lt/en/about-us/our-faculties-1/kaunas-faculty).

Exact qualification titles also use [VU MIF programme descriptions](https://mif.vu.lt/lt3/en/studies/bachelor-studies), [LSMU Medicine / AIKOS state code 6011GX001](https://www.aikos.smm.lt/en/StudyProgramm/Licences/_layouts/15/Asw.Aikos.RegisterSearch/ObjectFormResult.aspx?f=ProgEn&key=4423&o=PROG&pt=of), [LSMU Pharmacy](https://lsmu.lt/en/admission/integrated-studies/pharmacy/), [LSMU Nursing](https://lsmu.lt/en/admission/undergraduate-studies/nursing/) and [LSMU Veterinary Medicine](https://lsmu.lt/en/admission/integrated-studies/veterinary-medicine/). Each enriched programme links its own source in the app.

## University qualification levels

Family classifications follow SKVC's [higher education explanation](https://skvc.lrv.lt/en/education-in-lithuania/higher-education/), [general education explanation](https://skvc.lrv.lt/en/education-in-lithuania/general-education/), [National Qualifications Framework](https://skvc.lrv.lt/en/education-in-lithuania/national-qualifications-framework/) and [Lithuanian country profile](https://ar-go.skvc.lt/countries/country_view_pdf?country=1).

- University first cycle: Bachelor, LTQF/EQF 6.
- Second cycle: Master, LTQF/EQF 7.
- Integrated studies: integrated master, LTQF/EQF 7, sometimes with a professional qualification.
- Residency and professional pedagogical studies: professional/non-degree studies, not research doctorates.
- Research doctorates: LTQF/EQF 8 in the qualification guide. **The imported programme source contains no doctoral entries**; this must not be interpreted as an institution lacking doctoral authorisation.

The interface separates mapped qualification families from exact published awards. It does not invent a degree title from an education-field label or infer a faculty from a programme's subject. Unknown exact award titles remain unknown.

## English and Lithuanian

The EN/LT switch translates public, student, administrator and recipient interfaces, including form labels, confirmations, known service errors, statuses and accessible labels. The browser's first language preference selects an initial language; an explicit choice is saved under `ppdacv.language` and survives navigation, refresh and sign-out. Dates use `en-GB` or `lt-LT` with a 24-hour clock; source date-only fields retain their calendar day.

The importer retains native `nameLt`, `institutionLt`, `studyTypeLt`, `cycleLt`, `fieldLt` and `subfieldLt` fields from the same national source. Lithuanian mode uses these fields when available. Interface translations of faculty/academic-unit labels do not create new registry facts. Exact published awards, proper names and personal credential values keep their source wording. Filter values, programme codes, authentication tokens, selected attributes and unsigned JSON receipt schemas do not change when the language changes. The teaching-language filter is independent of interface language. Translations are maintained in `frontend/src/data/translations-lt.json`.

## Remaining limits

The directory uses named university and dependent faculty/academic-unit selectors; municipality is retained as a record fact, not a filter. Faculty choices combine a selected institution's sourced academic-unit list with its explicitly verified programme mappings, joined by institution code. They never include another institution's units. Universities with missing verified faculty data state that limitation. Selecting a unit highlights it and scopes the programme action to verified mappings for that unit. The programme view also limits faculty choices to the selected registering institution. Changing an institution/type clears its dependent selection, and EN/LT changes preserve source identifiers.

This is a dated reference collection, not exhaustive real-time evidence of all present institutions, faculties, awards, accreditations or admissions. Faculty mappings are incomplete outside verified source groups. Exact award titles are absent from many source records. Teaching-language entries can represent multiple tracks rather than a promise of an English intake. Conflicting credit totals between AIKOS and the SMPKR snapshot are displayed as a source-difference note. Missing data stays visible instead of becoming a plausible zero or fabricated value. Public institutional facts establish neither the authenticity of a person's diploma nor the platform's authority to issue a credential for that institution.

## Maintenance and validation

The app lazily reads `frontend/public/reference/education-catalogue.json`. Curated source profiles are in `frontend/src/data/institution-details.json`; extracted faculty relationships are in `frontend/src/data/programme-faculties.json`. Raw API responses, institutional HTML and the unchanged AIKOS workbook are local audit inputs in `.thesis-review/education-registry/` and are not bundled into the app.

Rebuild from reviewed cached sources:

```powershell
python tools/enrich_programme_faculties.py
python tools/extract_aikos_programmes.py
python tools/refresh_education_catalogue.py --as-of 2026-10-29
python -m unittest discover -s tools/tests -v
```

`--download` on the refresh script retrieves fresh national API data with bounded retry/backoff and count validation. To advance the review date, also recheck institutional HTML, the AIKOS export and curated profiles; changing the date alone is not verification. The importer refuses partial/duplicate source downloads, rejects mismatched institution codes in programme enrichments and does not overwrite the output until validation completes. Frontend tests check actual source totals, identity/degree/faculty relationships, Lithuanian spelling, search/filter combinations, pagination, missing details and rendered source labels.

## Browser-link review

Institution and programme facts retain their retrieval date of 29 October 2026. Browser destinations were separately checked on **30 October 2026**; see [the link audit](catalogue-link-audit.md) for corrections, coverage and service limitations. Human-readable AIKOS links are maintained separately in `frontend/src/data/catalogue-links.json`, joined by institution and programme codes. Original machine API URLs remain in the snapshot as provenance. Rebuilding the snapshot must not replace these browser destinations with API endpoints.
