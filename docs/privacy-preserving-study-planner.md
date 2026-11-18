# Private study discovery and planning

Added 4 November 2026. This extends Credelith's existing study discovery; it does not replace the thesis topic, credential wallet or administrator workflows.

## Student journey

1. Open **Find a degree** from the public overview or student navigation. Search a programme, subject or state code before selecting a university. No account, student ID, passport or transcript is requested for discovery.
2. Filter by qualification family and published teaching language. Compare up to three programmes alongside their source records, institution-reported opportunities and available dated ranking references.
3. Save up to 12 programmes in **My study plan**. Set a personal progress label: researching, preparing, submitted, offer received or no longer pursuing. These are self-reported notes, not university-confirmed decisions or actions performed by Credelith.
4. Follow **Official admissions guide** to the university's own website. Confirm the exact programme, current intake, fees, requirements and deadlines there. The guide is institution-level information, not an exact application form for every programme.
5. When an existing qualification record is required, open the credential wallet and select which issued attributes to share. A document request remains a request for an existing academic record, reviewed by the platform administrator; it is not an admission application.

Formal applications may require identity documents on the university's website. Credelith does not promise anonymous formal admission or that every university accepts its sharing links.

## Data and search boundaries

The existing 29 October 2026 university-only snapshot remains unchanged: 17 current university-sector providers and 975 university-study programmes. Specialist academies, a seminary and a foreign university branch are included under their official classifications. Source registration does not establish a current intake; doctoral programme entries are absent from the source.

Results are ordered by programme-title match, then registered field/qualification match, then explicitly labelled related computing subjects. Common English and Lithuanian computing searches can also find informatics, software engineering and related registered fields; this expansion can be switched off. It is neither a degree-equivalence judgement nor an eligibility prediction. Alphabetical ordering remains available. A university's displayed registered base locality is not a verified teaching campus for every programme. The base-city filter was removed on 4 November 2026 to avoid presenting registered headquarters as all available study locations; old city URL parameters no longer restrict results.

Rankings retain their existing publisher, year and limited coverage. No composite "best university" score, invented position, admission probability or personalised eligibility claim has been added. Missing programme fees, deadlines, entry requirements and campus details remain unknown here.

`frontend/src/data/admissions-guides.json` maps each of the 17 institution registry codes to its own official admissions guidance. Links were researched on 4 November 2026. Guide language and review date appear beside the link. The military academy and seminary have specialist-route notices. LMTA's official admissions route redirects to its legacy `old.lmta.lt` domain, which is explicitly labelled. KU's guidance was retrieved through official indexed content; a subsequent direct research fetch timed out. Review dates are evidence of source review, not a guarantee of continuous availability or current open applications. KSU's current linked guide concerns 2027; no deadline or intake availability is copied into Credelith.

## Privacy and persistence

The plan starts in page memory. Reloading or leaving the finder loses an unremembered plan. **Remember this plan on this device** is optional and off by default.

With remembering enabled, only this structure is written under `credelith.study-plan.v1` in browser local storage:

```json
{"version":1,"entries":[{"institutionCode":"111950581","programmeCode":"6121BX010","status":"researching"}]}
```

There are no name, student ID, transcript, document, sharing-token or free-text fields. Stored entries are checked against exact current programme/provider identities, valid progress labels and the 12-item limit. Unknown entries and additional fields are discarded. Nothing in this plan is sent to the API or cloud database. Programme choices can still reveal interests, so the interface explains that other people using the same browser can see a remembered plan. It is browser-local, not account-specific, and signing out does not erase it.

The 11 November 2026 extension allows an additional optional `deadline` field containing a validated personal `YYYY-MM-DD` date. Older saved entries remain compatible. Students enter the date after checking official university guidance; the calendar download is a personal reminder, not verified intake/deadline evidence. Persistence still follows the existing opt-in browser setting. See [student workflow improvements](student-tools.md).

Unchecking remembering removes only the plan's key; **Clear study plan** removes its entries and turns remembering off. Language, authentication and unrelated storage keys are preserved. Browser read/write/removal failures produce visible guidance. No credential or identity attribute is attached or disclosed by saving a programme, selecting a status or opening an admissions guide.

## Thesis core and implementation limits

Credential issuance remains administrator-controlled. Students retain attribute selection, recipient preview, bounded sharing links, individual cancellation, receipts and disclosure history. Optional administrator sharing review remains available, while ordinary self-service sharing remains the default. Expiry, single-use and revocation checks are preserved. Separate student and administrator sign-ins remain intact.

The public verification route checks a stored platform record and link availability. It does not independently verify an external university's digital signature or the holder's identity. This update does not add university issuer integrations, admissions submission, document upload, automated eligibility checks or a new cryptographic proof protocol. No schema migration, cloud data write, account change or removal was needed.

The enrolment-sharing page now explains why a degree preset is unavailable when the issued record has no degree attributes. The administrator's existing study-year field now offers Years 1–8 with an explanation, retaining its original range and requiredness.

## Validation

The production frontend build and 60 frontend tests pass. All 39 backend tests pass, including request review, issuance, owner/role restrictions, selected-attribute disclosure, optional approval, expiry, single-use consumption and revocation. Backend test adapters include isolated PostgreSQL-compatible and SQLite databases; they do not mutate the configured cloud records.

Isolated browser checks cover anonymous search with no credential API calls, qualification/language filters, related matches, three-programme comparison, 12-programme plan limits, memory-only and remembered plans, status restoration, storage whitelist/failures, removal of only the plan key, official external links and the sign-in boundary for the wallet. English and Lithuanian desktop/mobile views have no horizontal page overflow. A separate disposable browser/database workflow confirms request → issuance → selection → link creation → receipt → public verification, along with optional administrator approval and cancellation.
