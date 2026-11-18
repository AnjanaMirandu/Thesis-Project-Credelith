# University fees, world rankings and student ratings

Credelith's decision panels show published tuition evidence, overall global university rankings and student-review scores. They appear on university cards, university profiles, programme result/detail pages and the existing programme comparison. The existing palette, credential workflows and administration routes are retained.

## Reviewed coverage

The separate decision-data collection was reviewed on **7 November 2026**. It covers the same 17 Lithuania university-sector providers as the reference catalogue:

- 14 providers have at least one published tuition amount or range. This does not mean all their programmes have verified fees.
- Six have verified overall world-ranking positions in this collection: five QS World University Rankings 2027 entries and one THE World University Rankings 2027 entry.
- Twelve have a published Studyportals review score and accompanying reported review count.
- LMTA's reviewed Studyportals profile reports no reviews. Other missing values are labelled unverified, rather than scored zero or described as unranked.

The authoritative local snapshot is [university-decisions.json](../frontend/src/data/university-decisions.json). It includes source URLs, publishers, fee periods, available entry-cohort years, programme codes, applicant categories, rank editions and review samples. It is a reviewed reference collection, not a live price or review feed. The older catalogue and national-ranking source dates were not changed.

## Tuition interpretation

Amounts remain in euros and retain their published basis. Semester prices are not multiplied into assumed annual prices. Programme-specific offers are matched by **institution code, programme code and qualification family**. Offers for another course or university are not reused. University reference ranges retain their range label; the programme view explains when an exact programme fee has not been established.

University cards show a scoped fee example or reference range, its cohort when available, payment period, source and review date. Programme-specific examples identify the programme. Profiles expose the available categories and programme-specific offers in more detail. Application charges, housing and living costs are not silently included in tuition. Funding, fee waivers and discounts are not presumed.

Some important source limits remain explicit:

- **VU:** the imported Software Engineering bachelor's and master's offers distinguish EU and non-EU prices and describe the published English-taught route. Their source pages do not establish an entrant-cohort year, so the app does not invent one. See the [bachelor offer](https://www.vu.lt/en/studies/bachelor-studies/software-engineering) and [master offer](https://www.vu.lt/en/studies/master-studies/software-engineering-1).
- **ISM:** its [2026–2027 price list](https://elearning.ism.lt/pluginfile.php/42236/coursecat/description/Study%20pricelist%20for%202026-2027%20AY.xlsx20251204.pdf) uses semester amounts. The source places Ukrainian citizens in both MSc applicant-category headings; that ambiguity is preserved with a confirmation note rather than resolved by assumption. The PDF table was rendered and visually checked.
- **KTU:** the [bachelor table](https://admissions.ktu.edu/bachelor/) identifies 2026–2027. The reviewed [master table](https://admissions.ktu.edu/master/) still says 2025–2026; the app retains that cohort and flags the need to confirm later-entry fees.
- **LSMU:** [published 2026–2027 fees](https://lsmu.lt/en/admission/tuition-fees/) distinguish study years within integrated programmes. Medicine, veterinary medicine, odontology and pharmacy keep their initial/later-year rates instead of receiving one invented flat price. Source offers without a matching catalogue programme are not attached to a differently named qualification or level.
- **LMTA:** [annual fees for 2026 entrants](https://old.lmta.lt/en/english-lmta-welcomes-foreign-students/english-studies/english-tution-fees/) are shown before the separate first-semester discount. Programme codes were used where published.
- **EHU:** the [2026 table](https://en.ehuniversity.lt/admissions/finance-conditions/tuition-fees/) distinguishes residence format and citizenship categories and uses semester amounts.
- **LCC:** the [2026–2027 undergraduate rate](https://www.lcc.lt/tuition-and-fees) applies at a 60-ECTS annual load; housing and financial aid are separate.
- **VILNIUS TECH:** [published categories](https://vilniustech.lt/en/international-students/full-time-students/tuition-and-other-fees/) distinguish EU/permanent-resident and non-EU routes. The ambiguous EU architecture amount is excluded. Professional-bachelor figures outside this project's university-programme scope are not imported.
- **MRU:** the [2026–2027 schedule](https://www.mruni.eu/en/admission_procedure/fees/) supplies annual amounts; partner-university charges for joint routes can be additional.
- **KSU, KU and VMU:** only scoped published offers were retained. Where the reviewed offer does not establish its payment period or cohort, the interface says so. The unverified KSU online `0000` placeholder is excluded. VMU's scoped Informatics Systems figures come from the [national Study in Lithuania programme record](https://studyin.lt/programs/informatics-systems/); no missing annual period is inferred.
- **University of Białystok Vilnius Branch:** the [payment notice](https://wilno.uwb.edu.pl/student/zasady-platnosci) is labelled as an annual study charge for the stated entrant cohort, with eligibility and additional tuition to be confirmed. A parent-university rank or rating is not assigned to the branch.
- **LKA, VDA and Vilnius St Joseph Seminary:** no numeric tuition was verified in this collection. Their official guidance links remain available. Specialist funding conditions do not become a blanket free-tuition claim.

## Rankings and ratings

The displayed ranking keeps its **publisher, edition, exact tied position or published band**, and links to the original publisher. For example, [QS's VU profile](https://www.topuniversities.com/universities/vilnius-university) and [THE's LSMU profile](https://www.timeshighereducation.com/world-university-rankings/lithuanian-university-health-sciences) are separate systems. Regional, subject and national results are not relabelled as overall global positions. Existing Reitingai national references remain separate. No combined quality score or mixed-publisher ranking sort was added.

Ratings are the student-review summaries reported by Studyportals, as displayed on the specific linked university profile; they are not QS Stars, accreditation decisions or Credelith-generated scores. Each includes the five-point scale, publisher-reported review count, review date and source link. Fewer than ten reported reviews receive a small-sample label. The app does not collect reviews or copy individual reviewers' names or comments.

Studyportals listings and detail pages can expose different counts. The snapshot uses the score and accompanying count together from the linked university detail's review summary; counts from different pages are not added together or substituted. Future updates must recheck both values together. Readers can open the publisher for its latest reviews.

## Verification and maintenance

Completed validation: **77 frontend tests passed**, TypeScript and the production build passed, and the production page/assets and existing administrator login/protected API responded successfully on localhost. `theme.css` and `brand.css` match their pre-change copies. Browser automation has no connected browser in this environment, so live visual/click-through acceptance testing remains unavailable.

The frontend tests validate all institution/programme pairings, source URLs, amount bounds, cohort/period preservation, exact-versus-range behaviour, staged fees, review counts, global-rank bands, missing data, source links and EN/LT coverage. New UI text is in [university-decisions-lt.json](../frontend/src/data/university-decisions-lt.json). The runtime lookup and formatting rules are in [universityDecisions.ts](../frontend/src/lib/universityDecisions.ts).

Review a changed university offer before editing its fee record. Preserve its period and applicant conditions; do not infer a current year from the date the page was checked. Update a rank from its original overall-ranking publisher, and a review score/count from the same publisher summary. The evidence collection does not claim universal fee or ranking coverage.

The frontend source before these changes is backed up in `.thesis-review/university-costs-before-2026-11-07/`. The public ISM PDF and a rendered source-check image are preserved under `.thesis-review/fee-source-checks/`.
