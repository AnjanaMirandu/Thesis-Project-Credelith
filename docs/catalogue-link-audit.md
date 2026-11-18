# Education catalogue link audit

**Historical audit:** the coverage tables below describe the earlier multi-sector catalogue. On 30 October 2026 the published collection was narrowed to 17 university-sector providers and 975 university-study programmes. College, school, historical and standalone-unit entries and their active link mappings were removed. See [current scope](project-scope.md) and [current catalogue sources](qualification-catalogue-sources.md). The dated audit is retained as research history, not as current product coverage.


Browser destinations checked on **30 October 2026**. Institution and programme facts retain their **29 October 2026** retrieval date. This review changes source navigation, not qualifications, programme ownership, student records or institutional affiliations.

## Corrections

| Institution | Correction |
| --- | --- |
| University of Białystok, Vilnius branch | Removed `www.uwb.lt`, which now serves an unrelated general-interest site. The branch's official address is [wilno.uwb.edu.pl/en/](https://wilno.uwb.edu.pl/en/). |
| European Humanities University | Replaced the redirecting `en.ehu.lt` address with [en.ehuniversity.lt](https://en.ehuniversity.lt/). |
| Lithuanian Academy of Music and Theatre | The former `/en/` home redirects to `old.lmta.lt`. The institution website now opens the [current academy site](https://lmta.lt/); its verified current contact source is retained. |
| Klaipėda University | Replaced the `/en/structure` sitemap with the [departments page linked from the university menu](https://www.ku.lt/en/university/structure-1-1). |
| Lithuanian Engineering College | Added [official website](https://www.lik.tech/en). |
| Panevėžys College | Added [official website](https://panko.lt/en/). |
| SMK College of Applied Sciences | Added [official website](https://smk.lt/en/). |
| St. Ignatius Loyola College | Added [official website](https://www.ilk.lt/en/home/). |
| Utena College | Added [official website](https://www.utenos-kolegija.lt/en). |
| Kolping Higher Education Institution | Added [official website](https://www.kolpingokolegija.lt/en/). |
| Lithuania Business College | Added [official website](https://ltvk.lt/en/). |
| Vilnius Business College | Added [official website](https://www.kolegija.lt/en/vilnius-business-college/). |
| Vilnius College of Design | Added its current [VCD website](https://www.vcd.lt/lt), reached through the former college domain's redirect. |

The official [LAMA BPO university directory](https://lamabpo.lt/en/bachelors-studies/universities/) and [college directory](https://lamabpo.lt/en/bachelors-studies/colleges/), institutional pages and published legal entity codes were used to check identities. The University of Białystok's [own faculty directory](https://uwb.edu.pl/en/university/structure/faculties) confirms the Vilnius branch domain. A successful HTTP response alone was insufficient: the old `uwb.lt` site returned 200 while belonging to a different purpose.

## Register links and coverage

The original catalogue contained 2,632 unique source URLs across its snapshot and curated profiles. Of these, 2,577 used `get.data.gov.lt`: 2,575 individual record URLs and two API base URLs. Representative institution and programme requests timed out for both browser and JSON responses during this review. This is an observed upstream availability issue, not evidence that every individual record has been deleted. The original API URLs remain in the dated data as provenance; browser source actions no longer send visitors directly to those machine endpoints.

| Browser destination | Coverage and validation |
| --- | --- |
| Institution record (AIKOS) | All 53 university/college-sector directory entries, including separately labelled units and historical entries. The AIKOS key matches the source's internal institution ID, rather than its legal entity code or open-data UUID. All selected pages returned 200; names and root institution codes were checked. |
| Programme record (AIKOS) | 409 programmes. Links were extracted from their own institution's published programme list, joined by both programme state code and institution code, then checked for HTTP 200 and the exact programme code in the returned page. Numeric programme keys were never guessed. |
| Institution programmes (AIKOS) | 881 additional programmes link to their own institution's checked programme list. The label explicitly identifies a list rather than an individual programme record. |
| Programme dataset | 123 programmes, including the 26 national general-education curricula and records associated with historical or other registering bodies without a suitable verified list. These open the [official programme dataset](https://data.gov.lt/datasets/3918/), with no claim of an exact-record destination. |
| Institution dataset | School entries open the [official institution dataset](https://data.gov.lt/datasets/2024/). This is labelled as a dataset, not an individual school record. |

Some AIKOS Lithuanian templates returned HTTP 500. The published English form worked for Kazimieras Simonavičius University's institution record and 18 programme records. Those checked forms are used. One other programme failed both templates and uses its own institution's programme list. Eight additional legacy provider lists were inspected; empty lists were not substituted for historical programme records or redirected to a successor institution.

The same code-based resolver is used in the public catalogue, request picker and saved request reference display. Existing saved request JSON is not rewritten. Links keep their identity across English/Lithuanian interface changes; the destination website controls its own available languages. External links retain `noopener noreferrer`.

## Verification and limitations

All 55 original non-API URLs were requested. Sites with certificate-chain failures in Python were rechecked with Windows' trusted certificate store, without disabling TLS verification. Current and replacement pages were checked for the intended institution/content, including the faculty, qualification and language sources. The national qualifications framework page was also checked.

The correct Białystok branch website and its parent directory were readable through web retrieval, but direct automated requests returned 403/503. Their protection was not bypassed. The branch card also has an independently checked AIKOS institution source and national dataset source. Third-party outages, browser challenges and later website changes remain outside this application's control.

Regression checks cover every institution/programme link choice, cross-institution mismatches, corrected domains, labelled fallbacks, legacy request references, Lithuanian labels and safe external-link attributes. All 30 frontend tests and six catalogue data tests passed, and the localization audit found no missing literal interface translations. Programme facts, source metadata, institution identities and record counts were compared with the pre-review snapshot and remain unchanged; only institution website and structure-source URLs changed.

## Maintenance

- Institution website corrections belong in `frontend/src/data/institution-details.json`. Its `linksCheckedOn` date is separate from the date of the underlying academic-unit review.
- Verified browser register destinations belong in `frontend/src/data/catalogue-links.json`. Keep exact-record links only after checking both programme and institution identity. A generic search page or HTTP 200 response does not establish an exact match.
- `frontend/src/lib/catalogueLinks.ts` chooses exact record, same-institution list or clearly labelled national dataset. Preserve this distinction when adding coverage.
- Rebuild the dated snapshot with `python tools/refresh_education_catalogue.py --as-of 2026-10-29` using its verified local cache. Use a new retrieval date only after fetching and validating new source data.
- Run `npm.cmd test` and `npm.cmd run build` from `frontend`, plus `python -m unittest discover -s tools/tests` from the project root. Raw HTML and network reports remain private under `.thesis-review/catalogue-link-audit/`.
