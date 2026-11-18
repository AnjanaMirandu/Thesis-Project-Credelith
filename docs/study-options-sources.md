# Programme-first study discovery

Implemented 30 October 2026 in the existing Credelith frontend, then narrowed to Lithuanian universities on the same date. See `project-scope.md` for the current boundary. No database migration, issuer change or academic record changes.

## Student experience

- `/student/study-options` is accessible from the student navigation and credential wallet. `/study-options` exposes the same public reference information without signing in.
- Searches match programme names, state codes, fields and qualification descriptions in English and Lithuanian, before choosing an institution. Filters use the register's exact qualification family and published language tracks.
- Programmes are joined to current university-sector providers by `institutionCode`, never by similar programme/institution names or inferred successor relationships. Historical institutions and organisational subunits are excluded. Results are paginated; each provider's full matching programme list can be expanded. The 4 November update offers labelled search relevance or alphabetical institution ordering. The base-city filter was subsequently removed because registered headquarters do not establish all teaching locations.
- A session-local shortlist compares up to three programmes. Rankings, features, programme details and sources accompany each selection. It clears on a full page reload; it does not write student records.
- The document-request picker starts with global programme search. Selecting a result sets the exact programme and institution pair. University selection remains an alternative. Colleges, schools and college-study programmes are excluded, including from stale request links.
- Requests remain requests for existing academic records, reviewed by the platform administrator. No admission application is sent to an institution.

The 4 November 2026 addition provides a separate 12-item **My study plan**, with manual progress labels and opt-in browser-local persistence. This is distinct from the three-programme comparison above. Common computing search aliases can return explicitly labelled related subjects; students can turn this expansion off. See [privacy, storage, all-institution admissions guidance and validation](privacy-preserving-study-planner.md). The existing 975-programme source snapshot and five verified national ranking positions have not been changed.

## Programme evidence

The existing reference snapshot is dated 2026-10-29, from the State Data Agency / National Agency for Education (CC BY 4.0), with AIKOS and official institutional detail sources. See `/catalogue` for full provenance and the source paths retained in `education-catalogue.json`.

- Programme dataset: https://data.gov.lt/datasets/3918/
- Institution dataset: https://data.gov.lt/datasets/2024/
- Existing source resolver `catalogueLinks.ts` distinguishes exact programme records, institution programme lists and dataset fallbacks. It does not present a generic list as an exact admissions page.
- Registered programmes do not establish a current intake. No tuition, scholarship, entry threshold, employment outcome or admission guarantee is inferred.
- The source contains no doctoral programme entries. Unverified faculty, duration, exact award or language details remain missing. College-study programmes, including those administered by universities after mergers, are outside this scope. Historical programme identities are not reassigned to successor universities.

## Ranking evidence and limits

Publisher: **Reitingai**, 2026 institutional edition, announced 2026-04-29. Sources checked 2026-10-30.

- National overall university top five: [LRT's dated report](https://www.lrt.lt/naujienos/svietimas/45/2912423/universitetu-kolegiju-ir-profesiniu-mokyklu-reitingai-kurios-isitaise-virsuneje).
- Additional methodology (43 university criteria, 33 college criteria, five weighted blocks): [2026-04-29 publication of the ranking announcement](https://www.lrytas.lt/lietuvosdiena/svietimas/2026/04/29/news/naujausi-gimnaziju-ir-aukstuju-mokyklu-reitingai-netiketos-rokiruotes-ir-priimtu-sprendimu-padariniai-42218563).
- College and private-college subgroup data were removed when the project scope was narrowed. Only the university section of the national source is used.

The curated data verifies five 2026 national university positions, not a complete national table. Missing overall positions are explicitly "National position not verified", never "unranked", zero or last place. Each rank identifies its publisher, year and source. Rankings are institutional, not scores for individual courses. No private-college, college, international or old-year ranks are converted to university overall positions.

## Institution features

`frontend/src/data/institution-insights.json` contains bilingual summaries and individual primary-source URLs for all 17 current university-sector providers/foreign branches in the snapshot. These cover mobility, practical training, facilities, study formats and support, as actually reported by each institution. Some underlying documents are dated 2022–2025; checking a reference in 2026 does not change its original publication date or guarantee continued availability. Follow each source for programme eligibility and current conditions.

Facts are labelled **institution-reported**, not independent endorsements. Facilities and opportunities may be restricted to particular faculties/programmes or require selection, induction or reservations. The seminary and military academy have specialist admission routes. No student/personal records or fabricated credentials were added.

To refresh: recheck official references and ranking year/scope; update `checkedOn` only after review; amend the exact provider-code entry. Do not turn private-only, field-specific, international or old-year rankings into a current national overall position.

## Validation

University-scope checks cover the importer output, removal of college/school provider choices, exact university/programme identity, verified details and bilingual rendering. Backend tests use disposable local databases; they do not alter cloud records. The public app is rebuilt and checked at desktop and mobile sizes before handoff.

Earlier source-link review returned HTTP 200 for 31 of 33 then-active references. Node certificate-chain verification prevented fetching the KU guide and LKA conference page; both were retrieved separately through web research. TLS verification was not disabled. The LMTA guide follows an official redirect to `old.lmta.lt`. College references from that review are outside the current published collection.
