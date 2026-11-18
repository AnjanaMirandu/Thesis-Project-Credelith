# Creating a sharing link

Sharing links disclose selected attributes from a document already issued to the signed-in student's wallet. A document request or public catalogue selection is not an issued credential.

## Student flow

1. Open **Shared links**. Its creation panel reads the student's issued documents and request status.
2. If it says **Your document is awaiting review**, open **View my requests**. An administrator must review the request and issue the document first. Students cannot approve or issue their own academic records.
3. Once issued, select the document and press **Choose details and create link**.
4. Choose a purpose preset or tick individual attributes. Nothing is selected initially; at least one attribute is required. Full name and student ID are excluded from the degree/enrolment presets.
5. Set the lifetime and optional single-use restriction, then press **Create sharing link**.
6. The result receives focus and shows the link, QR code, expiry and **Copy sharing link** action. **View selection receipt** opens its saved sharing record.

## Administrator flow for thesis testing

Sign in with an existing administrator account, open **Document requests**, choose **Review and issue**, check/correct the submitted details, and issue the appropriate document. Then return to the student's account. Sample-account details are recorded in the root README and backend README. These fictional fixtures are suitable for testing the flow; requesting a real university programme does not authorise a claim that the student holds its award.

## Limits

Expired or revoked documents cannot create a link. A single-use link is consumed by its first successful access, so the student should not open that link before sending it to the intended recipient. A link containing `127.0.0.1` or `localhost` works on that same computer; sharing across devices requires a publicly hosted application and API. The recipient view checks stored record availability, expiry and revocation; it does not independently authenticate university signatures or holder identity.

## Interface changes and verification

Shared links now offers the issued-document selector directly instead of sending every user to the wallet. Empty, pending-review, unavailable-document and loading-error states have distinct next actions. Refresh updates both sharing history and issuance availability. Failure to read request status does not invent a pending decision or prevent an otherwise usable issued document from appearing.

The credential editor explains the minimum selection and reveals the created result automatically. New copy is available in English and Lithuanian. The frontend build, 50 regression tests and localisation audit passed. A disposable SQLite API and isolated browser exercised empty wallet, pending request, administrator issuance, document selection, attribute consent, link creation, selection receipt and unauthenticated recipient verification. Desktop English and mobile Lithuanian layouts were inspected. No live request was approved, no live credential was issued and no live sharing link was created during these checks.
