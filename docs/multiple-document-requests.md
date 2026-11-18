# Multiple document requests

A student can keep several document requests awaiting review, including the same document type for different programmes or universities. An identical pending request is blocked; changing a name, student number or note does not make it a different request. Another document type can be requested separately. Cancelled, declined and fulfilled requests do not block a new request.

For catalogue choices, identity uses the institution registry code and programme state code. Separate degree levels have separate programme codes. For manual entries, identity uses the normalised programme name and any supplied institution code. Unknown institutions are not inferred from programme titles. Catalogue and unidentified manual entries therefore cannot always be matched automatically.

The form checks this rule before submission, explains a match and links to the existing request. The API repeats the check inside a transaction. PostgreSQL locks the student's user row before reading pending requests and inserting a new one; the SQLite adapter serialises transactions. Concurrent identical submissions create only one request.

## Database update

`backend/migrations/002_multiple_programme_requests.sql` replaces the broad unique index on student/document type with a nonunique lookup index. No rows or columns are removed. Startup runs the current baseline followed by this migration. The baseline no longer recreates the old unique index, allowing startup after several same-type requests exist. SQLite performs the equivalent index replacement during initialisation. Keep the migration and API change together when deploying.

## Verification on 31 October 2026

- Backend regression tests passed across SQLite and an embedded PostgreSQL engine, covering legacy index migration, existing-record preservation, different universities and qualification levels, simultaneous submissions, cancellation and restart.
- Frontend matching tests and English/Lithuanian desktop/mobile browser checks passed. A pending match disables submission and links to its history card; changing programme or document type enables submission. Browser checks used injected fixtures and did not submit real requests.
- The migration was first tested on an expiring branch of the existing Neon Free project. Five genuinely simultaneous identical HTTP submissions returned one 201 and four 409 responses; three different programmes all returned 201. A restart preserved pending requests. Original-row fingerprints matched before and after the migration and fixture cleanup.
- The live database migration then verified matching fingerprints for every existing application table. Existing accounts, passwords, credentials, requests, sharing records and signing settings were preserved. The API restarted successfully and read all three saved document requests.
- The temporary test branch was deleted after verification; the main database and Free plan were retained.
