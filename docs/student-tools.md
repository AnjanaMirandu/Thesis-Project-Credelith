# Small student workflow improvements

Added 11 November 2026. These extend the existing frontend and keep university admission separate from academic-document issuance.

## Applying and requesting a document

Programme details now show two distinct next steps. **Apply on the university website** opens the existing, attributed institution-level admissions guide. It does not claim to be an exact programme application form or an open intake. **Request proof of existing studies** opens the existing document-request form with the programme and institution codes retained. Only the university decides admission; the Credelith administrator reviews requests concerning studies already held.

## Document updates

The student wallet checks the existing request API on opening, wallet refresh and return to the browser window. It shows issued-document and declined-request notices with direct next actions. Issued notices require a matching active document belonging to the current student. Revoked, expired, missing and other students' records do not generate ready notices. An update-read failure does not hide the wallet.

Dismissal stores only request-state identifiers in session storage, under an account-specific key. No new server notification table, email service, permission prompt or background polling is introduced.

## Printable summary

Each saved selection in **Shared links** has **Print summary / Save as PDF**. It opens a readable summary and the browser print dialog. Saving as PDF is the user's print-dialog choice; it does not download a signed credential.

The summary contains only the originally selected attribute names/values, a receipt reference, export time and link-status snapshot. It excludes the access URL/token and unselected credential data. All record text is escaped; the document loads no external assets. Its notice explains that it is not an official university diploma or independent signature verification, and that a printed copy does not update after revocation or other record changes.

## Sharing messages and identity reminders

After link creation, or inside an active saved selection receipt, **Prepare a sharing message** provides editable text containing the link, expiry and any single-use warning. The user copies and sends it themselves. No email/message is sent by the application. Clipboard failures leave the text available for manual copying.

Selecting common identity fields displays a reminder asking whether the recipient needs them. **Remove identity details** deselects those fields and retains the other chosen fields. The user may keep identity details when required. Existing sharing permissions, purpose presets and owner checks remain in place.

## Personal deadlines

Each saved study-plan entry accepts an optional personal date. Invalid calendar dates are discarded; older saved plans remain readable. The existing browser storage key/version gains only an optional `deadline` in `YYYY-MM-DD` form. All other fields remain whitelisted: institution code, programme code and fixed progress status. Remembering is still off by default; no plan data goes to the API or cloud database.

The student enters a date after checking the official university website. Date labels use the browser's local calendar day. The download is an all-day `.ics` event with a reminder one day earlier and a link to available official admissions guidance. The student imports it into their calendar. Exact cutoff times and intake availability must be confirmed with the university; no application is submitted or decision confirmed. Downloaded calendar events are snapshots and do not synchronise later edits automatically.

Calendar text escapes line breaks, commas, semicolons and backslashes and folds lines at 75 UTF-8 octets. It includes no attendee list, student identity, credential or sharing token.

All new interface text is available in English and Lithuanian. Source backups are under `.thesis-review/student-tools-before-2026-11-11/`.

## Verification

On 11 November 2026, all 84 frontend tests and 39 backend tests passed. TypeScript and the production frontend build passed. The new checks cover owner/active-record restrictions for ready notices, print-summary escaping and exclusion of bearer tokens/unselected fields, sharing-message contents and identity-field selection, existing-plan compatibility, date validation, calendar injection/UTF-8 folding, and Lithuanian translation integrity. A previous frontend test's old document-button wording was updated to match the clearer action.

The test suite still emits the existing React Router server-rendering warnings. The build reports a main JavaScript chunk of about 506 kB before gzip (147 kB gzip), above Vite's advisory 500 kB threshold; this is a build warning, not a failed check. No dependencies were added.

Live visual/click-through review was attempted through the computer-use skill. The browser access host was unavailable, and native browser inspection then stopped because the current URL could not be determined confidently. Desktop/mobile layout, native printing, clipboard copying and calendar import still need manual browser acceptance. No alternate UI automation was used after that restriction. This review did not issue credentials, approve requests or create/cancel live sharing links.

Test/build logs are saved as `.thesis-review/student-tools-frontend-2026-11-11.log`, `.thesis-review/student-tools-backend-2026-11-11.log` and `.thesis-review/student-tools-build-2026-11-11.log`.
