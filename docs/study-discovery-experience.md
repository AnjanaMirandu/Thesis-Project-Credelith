# Lithuanian university discovery

Credelith now combines a study-discovery journey with its existing privacy-preserving academic credential workflows. The design takes inspiration from the search, evaluate, shortlist and university handoff concepts described by [Studyportals / Bachelorsportal](https://www.bachelorsportal.com/about-us/). Its [Lithuania results](https://www.bachelorsportal.com/search/bachelor/lithuania) informed the programme-first result structure. Credelith keeps its own identity, content, colours and data sources.

## Local routes

| Route | Purpose |
| --- | --- |
| `/` | Public discovery homepage with subject search, study levels, subject groups and university previews |
| `/study-options` | Programme results with subject, level, university, registered university location, published language and duration filters |
| `/universities` | Searchable Lithuanian university directory |
| `/universities/:institutionCode` | University profile, sourced features, academic units, admissions guide and programme links |
| `/programmes/:institutionCode/:programmeCode` | Programme facts, sources, practical admissions checklist and academic-document actions |
| `/study-options#study-comparison` | Comparison of up to three selected programmes |
| `/study-options#study-plan` | Shortlist and self-reported application progress |
| `/student/credentials` | Existing student credential wallet |
| `/student/requests` | Existing academic-document requests and tracking |
| `/admin/login`, `/admin` | Existing administrator sign-in and administration centre |

The homepage is available to both visitors and signed-in users. Signing in still opens the appropriate student wallet or administration workspace. The header retains role-specific navigation and administrator access.

## Discovery behaviour

- Programme cards lead to dedicated details; university names lead to their profiles. Results paginate by individual programme rather than by institution.
- Subject groups map explicitly to the existing published registry fields. They do not create programmes or represent new accreditation decisions. All current programme fields are covered.
- Search retains programme-name, registered-field and labelled related-computing matches. Relevance is sorted across all programme results. Alphabetical order uses the displayed language's programme name.
- Search/filter/page selections are represented in URL query parameters. Unsupported selections produce an empty state with a reset action.
- University location describes the registered institution, not a verified programme campus. That distinction appears beside the filters and on profiles.
- Invalid university/programme pairings and providers outside the existing university scope do not resolve to programme pages.
- English and Lithuanian labels are supported. Native Lithuanian programme names and original reference identifiers remain unchanged.

## Privacy and thesis core

The credential issuance, document-review queue, student accounts, selective disclosure, recipient preview, link controls, public platform-record checks and administrator permissions are retained. This change edits the frontend; it does not add a database schema, new issuing institutions or automatic credential sharing.

Shortlist and comparison state now follows navigation between discovery pages in the same open application. Comparison holds at most three university/programme identifiers. The study plan holds at most 12 validated programme choices and fixed progress statuses. It remains in page memory by default. Only the existing **Remember this plan on this device** option saves the study plan in browser storage. No shortlist or comparison is uploaded to an account. Reloading discards choices that were not remembered. Signing out does not erase an explicitly remembered browser-local plan; the existing notice explains this.

The programme detail's document action is for a qualification or enrolment record already held. It opens the existing administrator-reviewed request flow. It is distinct from applying to a university. Researching, shortlisting or comparing never issues a credential, establishes enrolment or automatically shares an existing record.

## Data and design boundaries

The [fees, world rankings and student ratings extension](university-fees-rankings-ratings.md) adds separately dated decision evidence to discovery cards, profiles, programme pages and comparisons. It preserves programme-specific fee scope, applicant categories, payment periods, ranking publishers/editions and review sample sizes. Unknown facts remain explicit.

Discovery uses the existing attributed Lithuania university catalogue and admissions/insight reference files. Counts come from the loaded snapshot. Source dates are retained and shown. The current snapshot includes university-sector providers only, including specialist academies and the registered foreign university branch; the programme source has no doctoral entries.

Fees, scholarships, admission eligibility, deadlines and campus availability are not invented or imported from another programme. Programme pages give a practical checklist and the existing official university admissions links. Unknown faculty, award, language and duration fields remain explicit. Rankings retain their date, source and institutional scope.

The existing `theme.css` and `brand.css` are unchanged. New responsive discovery styles use those established colour variables. The original credential-sharing illustration remains on the homepage to connect study discovery to the thesis's privacy-preserving core. Discovery and catalogue pages load as separate JavaScript chunks.

## Verification

Completed on 7 November 2026: all 69 frontend tests passed, TypeScript and the production build passed, and live localhost checks returned healthy. The new page URLs, production assets, 17-provider/975-programme reference snapshot and existing administrator login/protected API were verified. The default-browser open command was sent using the existing project launcher.

The frontend suite checks the existing workflows and the added discovery behaviour: scope exclusion, intersecting filters, complete subject mapping, programme identity, pagination, official-link handoff, record-request boundaries, shared shortlist/comparison rendering and EN/LT coverage. TypeScript and the production build are also checked. Live localhost health, page/assets and administrator sign-in are checked after building.

Browser automation is unavailable in this environment. Visual layout and click-through behaviour could not receive live browser acceptance testing; verification uses rendered components, data/route tests, CSS parsing, the build and live HTTP checks.

The source before this change is backed up in `.thesis-review/study-discovery-before-2026-11-07/`. Frontend test output is saved in `.thesis-review/study-discovery-tests.log`.
