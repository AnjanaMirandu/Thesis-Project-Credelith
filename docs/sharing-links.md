# Creating a sharing link

Sharing links disclose selected attributes from a document already issued to the signed-in student's wallet. A document request or public catalogue selection is not an issued credential.

## Student flow

1. Open **Shared links**. Its creation panel reads the student's issued documents and request status.
2. If it says **Your document is awaiting review**, open **View my requests**. An administrator must review the request and issue the document first. Students cannot approve or issue their own academic records.
3. Once issued, select the document and press **Choose details and create link**.
4. Choose a purpose preset or tick individual attributes. Nothing is selected initially; at least one attribute is required. Full name and student ID are excluded from the degree/enrolment presets.
5. Set the lifetime and optional single-use restriction, then press **Create sharing link**.
6. The result receives focus and shows the link, QR code, expiry and **Copy sharing link** action. **View selection receipt** opens its saved sharing record.

### Choosing degree details from an enrolment document

**Degree details** remains selectable when the current document contains no award. Selecting it offers active qualification records already in the student's wallet. Choosing a record opens that document with its degree-sharing preset selected. If none is available, **Request a qualification record** opens Document requests with **Qualification record** selected. The administrator must review and issue that record before it can be shared. An enrolment confirmation is never converted into an awarded degree. The same recovery is available for missing enrolment details, and empty or whitespace-only award fields do not count as a qualification.

Verified on 1 December 2026: 89 frontend and 45 backend tests passed. Seven isolated Chrome/Playwright checks exercised the missing-award recovery, qualification request and administrator issuance, record switching with the degree preset, selected-field public sharing, and Lithuanian mobile layout. All writes used a fresh synthetic SQLite fixture. The local frontend build used Vite's runner configuration loader after the default loader encountered a sandbox directory-access restriction; Vercel's normal production build passed. The fix is deployed at `https://credelith.vercel.app`. Production health, authentication protection and JSON API errors passed; the published UI was checked with intercepted synthetic read-only session/wallet responses, without accessing real accounts or writing production records. Logs and screenshots are retained under `.thesis-review/degree-sharing-*`.

## Administrator flow for thesis testing

Sign in with an existing administrator account, open **Document requests**, choose **Review and issue**, check/correct the submitted details, and issue the appropriate document. Then return to the student's account. Sample-account details are recorded in the root README. These fictional fixtures are suitable for testing the flow; requesting a real university programme does not authorise a claim that the student holds its award.

## Keeping account and document state current

The wallet, sharing entry and sharing editor reload their document data when the browser returns to the page. The sharing editor also has a Refresh button. Background refresh preserves a selection and created link when the underlying credential is unchanged; changed records reset those choices. A newly issued qualification therefore becomes available without another sign-in. Session changes and logout propagate to other tabs, protected screens remount for the current account, and late responses from an older session cannot restore that account or invalidate a newer login.

The permanent `npm run test:sharing-session` browser regression uses three independent synthetic students and a fresh isolated SQLite database. Build both app folders first and provide Playwright plus Google Chrome. Node normally resolves `playwright`; `PLAYWRIGHT_MODULE` can instead point to an existing installation. The test covers issuance while a page is open, refresh, protected deep links, repeat sign-in, separate browser sessions, cross-tab logout/account switching, owner isolation, an empty new wallet and selected-field link creation. Its baseline reproduced stale issuance and cross-tab logout failures before the corrections. Results are saved under `.thesis-review/sharing-session-*`. No production credentials or database are used.

The 1 December follow-up passed all 93 frontend checks and all 10 browser scenarios. Session tests include an old request returning HTTP 401 after another account has signed in, a current-session rejection, and authentication/public errors that must not clear an unrelated session. The 45 backend checks from the preceding unchanged backend run remain passing.

## Limits

Expired or revoked documents cannot create a link. A single-use link is consumed by its first successful access, so the student should not open that link before sending it to the intended recipient. A link containing `127.0.0.1` or `localhost` works on that same computer; sharing across devices requires a publicly hosted application and API. The recipient view checks stored record availability, expiry and revocation; it does not independently authenticate university signatures or holder identity.

## Interface changes and verification

Shared links now offers the issued-document selector directly instead of sending every user to the wallet. Empty, pending-review, unavailable-document and loading-error states have distinct next actions. Refresh updates both sharing history and issuance availability. Failure to read request status does not invent a pending decision or prevent an otherwise usable issued document from appearing.

The credential editor explains the minimum selection and reveals the created result automatically. New copy is available in English and Lithuanian. The frontend build, 50 regression tests and localisation audit passed. A disposable SQLite API and isolated browser exercised empty wallet, pending request, administrator issuance, document selection, attribute consent, link creation, selection receipt and unauthenticated recipient verification. Desktop English and mobile Lithuanian layouts were inspected. No live request was approved, no live credential was issued and no live sharing link was created during these checks.
