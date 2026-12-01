# Credelith

Credelith is the website for the Privacy-Preserving Digital Academic Credential Verification (PPDACV) project. It implements a privacy-preserving digital credential system for academic institutions, supporting university-issued academic credentials, selective disclosure of only required attributes, and employer-side verification without unnecessary exposure of personal information.

This is the standalone thesis application in the workspace-root `frontend/`, `backend/` and `docs/` folders. Its scope comes from `docs/thesis-sdlc-design.md`. The unrelated appointment-booking folders are excluded from this app, its database and its build. The interface uses the Credelith identity and a code-rendered selective-disclosure illustration; it includes no institutional photography or invented usage statistics. Northbridge University and its sample people/accounts are fictional records from the original thesis prototype.

See [Thesis Project Review.md](Thesis%20Project%20Review.md) for the running local preview and sample accounts. A source backup was saved before this correction under `.thesis-review/`.

## Features
- Clear university-application and existing-study document actions, wallet request updates, printable selected-record summaries, editable sharing messages, identity-field reminders and optional personal study-plan deadlines with calendar downloads. See [student workflow improvements](docs/student-tools.md).
- Source-backed tuition offers/ranges, QS/THE overall world-rank positions and Studyportals student-review scores with reported sample sizes, source links, review dates and explicit unavailable states. See [university decision evidence](docs/university-fees-rankings-ratings.md) for coverage and limits.
- Studyportals-inspired discovery for Lithuanian universities: search-led homepage, programme cards, subject/location/university filters, dedicated university and programme pages, a shared shortlist and comparison, with the existing credential wallet and administrator workflows retained. See [study discovery experience](docs/study-discovery-experience.md).
- University admin workflow for issuing credentials
- Student portal for managing and reviewing academic records
- Student document requests, request tracking/cancellation and administrator review linked to issuance
- Catalogue-assisted requests with searchable institution/programme choices, optional faculty/level filters, linked catalogue actions, source-backed reference snapshots and manual-entry fallback
- Selective disclosure flow for sharing only chosen attributes
- Public verification page for validating issued credentials
- Privacy dashboard showing disclosure history and attribute visibility
- Sharing history for transparency and auditability
- Credential wallet as the student landing page, purpose-based sharing and a live recipient preview
- Owner-managed sharing links with individual cancellation and downloadable attribute-selection receipts
- Lithuania university reference catalogue with 17 current university-sector providers and 975 university-study programme records, including verified faculty, award, language and qualification-level filters
- Programme-first study discovery, university highlights, dated ranking sources and side-by-side comparison of up to three programmes
- Anonymous degree discovery, official university admissions guides and an optional browser-local study plan for up to 12 programmes with self-reported application progress
- English and Lithuanian interfaces with a persistent EN/LT choice, localised dates, accessible labels, status messages and native Lithuanian catalogue programme titles

The catalogue contains public institution and programme facts, separate from issued personal credentials. It creates no university affiliations, student records or credentials. Its complete national source downloads were counted before filtering. The current university-only collection includes 75 published academic-unit names, 172 verified programme-to-faculty mappings, 170 exact awarded qualifications and 935 programmes with published teaching languages. Missing details remain explicit. Source dates, licensing, refresh commands and coverage limits are documented in `docs/qualification-catalogue-sources.md` and displayed in the catalogue. It is a dated reference collection, not a live register.

**Find a degree** extends the thesis with private study research while the credential wallet remains the student landing page. The plan stores only programme/institution codes, fixed progress labels and an optional personal deadline date, in page memory unless the student opts into remembering on that browser. It neither submits applications nor shares credentials. Official applications may require identity documents on university websites. See [privacy-preserving study planning](docs/privacy-preserving-study-planner.md) for scope, sources and limits.

Selection receipts preserve the fields and values selected at link creation. They are unsigned records of that selection, not university-issued diplomas. Public results identify their scope as a platform record check: link availability and stored credential expiry/revocation. The public route does not independently verify an institution's digital signature or the holder's identity.

Shared links shows whether a student's requested document is awaiting review or an issued document is ready to share. Students can choose an issued document directly there, select its permitted details and create a link. See [creating a sharing link](docs/sharing-links.md) for the student/administrator flow and local-address limitations.

The [administration centre](docs/administration.md) at `/admin` includes document review, optional sharing approvals, link cancellation, student accounts, credential revocation, an activity log and a permissions overview. Host sign-in is available at `/admin/login`. Students retain immediate self-service sharing; the host reviews only the optional sharing requests students submit.

New student accounts do not automatically receive credentials. The wallet now links to **Requests**, where a student can request a degree record or enrolment confirmation from the configured platform administrator, track the decision and cancel a pending request. Administrators use **Document requests → Review and issue** to check/correct the submitted details and issue a document, or decline with a response. Fulfilment and credential creation are saved together; only the requesting student receives the document. Enrolment confirmations do not claim an awarded degree. Issuance does not default every record to EQF 6; the administrator can supply the applicable verified level. Public catalogue entries are not connected issuers and do not establish a student's enrolment or qualification.

Students can choose **Choose from catalogue** in Requests or **Request this programme** on a catalogue programme card. The form selects the matching institution/programme and displays available verified faculty, qualification-family, framework-level and exact-award details. Missing or unavailable catalogue data can be bypassed with **Enter manually**. The internal request category `degree` displays as **Qualification record**. New catalogue-assisted requests accept only current university providers and their university-study programmes. Existing saved records are preserved.

The backend independently resolves catalogue codes against `frontend/public/reference/education-catalogue.json`, ignoring client-supplied faculty/award/level suggestions. `CATALOGUE_FILE` can override this path when packaging the API separately; include the reviewed JSON snapshot with the backend deployment. If it is unavailable, manual requests still work. Requests store an immutable reference snapshot in an additive column; this neither changes the configured issuer nor creates credentials without administrator approval. Exact known awards/levels are suggested in the review form, while missing awards remain blank.

Students can keep requests for several programmes or universities pending at once. Only the same programme/institution and document type already awaiting review is blocked. See [multiple document requests](docs/multiple-document-requests.md) for identity rules, migration and concurrency checks.

Issued records use the real university named in the reviewed request, rather than a legacy demo issuer label. The administrator confirms the university explicitly for manual records. The academic university is separate from the platform issuer, and existing sharing receipts retain their original selection. See [university names in academic records](docs/credential-institution-names.md).

## Architecture
- `backend/` - Express + TypeScript API, local SQLite or cloud PostgreSQL persistence, JWT-based authentication, credential issuance, verification, and revocation
- `frontend/` - Vite + React + TypeScript interface with Tailwind styling
- `docs/thesis-sdlc-design.md` - SDLC and software design process document that links the problem domain, stakeholder analysis, requirements, models, design, prototype, and evaluation plan

## Hosting

The deployed application is [credelith.vercel.app](https://credelith.vercel.app), with source in the private [Credelith GitHub repository](https://github.com/AnjanaMirandu/credelith). The repository root includes a single-project Vercel configuration for the website and API. See [deployment instructions](docs/deployment.md) for build settings, private environment variables and verification checks.

## Local setup

See [workspace maintenance](docs/workspace-maintenance.md) for the local recovery archive, VS Code visibility settings and deployment file exclusions.

For the configured project, double-click **Start Credelith.cmd**, or run `node tools/start-credelith.cjs`. It builds changed sources, starts the preview at `http://127.0.0.1:4173`, waits for its API, and opens the browser. Keep the launcher window open while using the local app. The preview and development server now monitor the local API and restart it if its process stops. They reuse an already-running API and do not terminate processes they did not start. No Windows service or paid hosting is installed.

The idle monitor checks only the local TCP listener, rather than continually querying the cloud database. Database health is checked when the app needs the API. Existing database and signing configuration are retained, including the existing review launcher when present. Transient failures while reading document requests are retried at most twice; submissions and public verification links are not automatically retried.

The reviewed app is connected to a Neon PostgreSQL database on the ongoing Free plan. Existing accounts and records were migrated and verified; SQLite copies remain as backups. See [Cloud database setup and console](docs/cloud-database.md) for connection configuration, table details, verification and recovery instructions. The Vercel deployment uses the same existing database and persistent signing configuration as the local app.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Access credentials
- Admin: `admin@northbridge.edu` / `NorthbridgeAdmin!2026`
- Student: `student@northbridge.edu` / `NorthbridgeStudent!2026`

These accounts are available for testing. Existing passwords are no longer reset automatically whenever the backend starts. Public registration creates student accounts only; administrator access cannot be selected on the registration form or granted through its API.

## Verification and testing

Run `npm test` in both `backend/` and `frontend/`, then `npm run build` in each. Backend tests create a disposable SQLite database and cover role restrictions, credential issuance and signatures, selected-attribute verification, bounded link lifetimes, single-use consumption, revocation and withheld data on invalid credentials. Frontend checks cover thesis content, form labels, absence of unrelated school content and unique disclosure statistics.

After building, `npm run test:sharing-session` exercises sharing across independent synthetic accounts, repeated sign-ins, browser refresh, newly issued records and cross-tab session changes. It requires Playwright and Google Chrome; see [sharing regression setup](docs/sharing-links.md#keeping-account-and-document-state-current).

Both Vite development and preview use the same `/api` proxy to the local thesis backend at `127.0.0.1:4000`. Public verification also uses that same-origin API. Authentication uses the project's own `ppdacv.token` storage key. No school API is used. The preview on port 4173 serves the current `frontend/dist` build.

The reviewed preview now runs against Neon PostgreSQL on the ongoing Free plan. The previous `.thesis-review/database.sqlite3`, the pre-migration snapshot `.thesis-review/database-before-neon.sqlite3` and the original `backend/data/database.sqlite3` are preserved as backups. Existing passwords, keys and records were retained. No changes from this scope correction were published to the unrelated school's GitHub repository or server.

## Notes
- This is a functional prototype designed for evaluation and presentation, not a production-ready cryptographic deployment.
- The selective disclosure flow uses credential metadata and verification logic for project evaluation. It does not provide a complete standards-compliant institutional trust infrastructure.
- For production deployment, a proper key management strategy, signed credential standards, and secure identity infrastructure would be required.


## Current coverage and future expansion

Credelith starts with Lithuanian universities. Colleges, schools and their programmes are outside the current public catalogue and study flows. Specialist academies and a foreign university branch are included under their registered university-sector classification. This keeps the first implementation manageable and provides a defined evaluation scope. See [project scope](docs/project-scope.md) for the defense statement, limitations and country-by-country expansion requirements. Worldwide coverage and institutional integration are future work, not current capabilities.
