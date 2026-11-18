# Credelith: Lithuania university scope

## Current scope

Credelith's first-country reference collection covers current university-sector providers in Lithuania and university-study programmes registered to those providers. The dated 2026-10-29 source snapshot, narrowed on 2026-10-30, contains 17 providers and 975 programme records. The provider count includes specialist academies, a seminary and a foreign university branch under their official university-sector classification; it is not a claim of 17 conventional comprehensive universities.

Colleges, general education schools, vocational and pre-school providers, historical/incorporated institutions and standalone academic-unit entries are excluded from discovery, filters, study comparisons, new catalogue-assisted requests and published reference/enrichment data. College-study programmes administered by universities are also outside this first university-study scope. Faculty information remains attached to each included university, without counting faculties as independent universities.

Students can search programmes before choosing a university, filter qualification levels and published languages, compare up to three options, follow official sources and review institution-reported opportunities. English and Lithuanian interfaces remain available. Prospective students can explore public study choices without a student ID; credential requests are for existing records and require administrator review.

Privacy-preserving academic credentials, attribute selection, bounded sharing links and verification remain the thesis's core implemented contribution. The study catalogue helps students discover and compare potential study choices; it is not a university admissions system or a national register integration.

The additive 4 November 2026 planner adds anonymous degree discovery, labelled related-subject search, official admissions guides and an optional browser-local shortlist with self-reported application progress. No student identity is requested for discovery. Formal applications remain on university websites and may require identity documents; credential sharing stays a separate explicit student action. See [private study discovery and planning](privacy-preserving-study-planner.md) for storage, evidence and verification limits. No thesis topic, credential function or academic record was removed for this addition.

## Defensible thesis statement

> Credelith is initially scoped to Lithuanian universities to keep implementation, data validation and evaluation manageable. It combines programme-first study discovery with controlled sharing and verification of academic credentials. Future work could extend its country-specific reference data, languages and trusted-issuer arrangements to universities in other countries.

This describes a first-country implementation and an expansion direction, rather than claiming that worldwide coverage, university partnerships or universal qualification recognition already exist.

## Evaluation boundary

- Validate search, programme/provider identity, qualification levels, faculty mappings, comparison controls and source links against the included Lithuanian records.
- Evaluate credential disclosure and verification using authorised issuers and controlled sample records; catalogue presence does not make an institution an integrated issuer.
- Report five verified 2026 national university rank positions, with unknown positions explicitly unverified. Institution rankings are not scores for individual courses or a prediction of the best choice for every student.
- The source contains no doctoral programme entries, although the qualification guide explains doctoral degrees. Registration is not proof of a current intake. Missing verified data stays unknown.

## Future expansion

An additional country would need its own authoritative provider/programme sources, identifiers, degree-framework mapping, ranking scope, language support, refresh process and trusted-issuer arrangements. Local rankings must retain their country and methodology rather than becoming an unsupported worldwide league table. Colleges and other provider types could be reconsidered as separate later extensions.

No database schema or existing personal/academic records were removed for this scope change. Earlier research JSON is preserved outside the published frontend under `.thesis-review/university-scope-before/`. The importer now enforces university-only publication on future refreshes.

## Scope-change validation

All 35 frontend tests, 32 backend tests and six importer/data tests passed, along with the production build and localization audit. Nine isolated desktop/mobile browser views passed with no horizontal page overflow or removed college/school choices. The existing cloud-backed API restarted with its unchanged startup configuration; health, administrator sign-in and both saved requests remained available. No academic records were submitted or deleted.
