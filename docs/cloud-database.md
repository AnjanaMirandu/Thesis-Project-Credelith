# Cloud database for PPDACV

Neon agent skills and the project-pinned, OAuth-authenticated Codex MCP server are also installed. See the [complete agent setup and change record](neon-agent-setup.md).

The backend is connected to a Neon PostgreSQL database on the ongoing **Free** plan. The project is `ppdacv`, in Frankfurt (`aws-eu-central-1`), and its [database console](https://console.neon.tech/app/projects/rough-hill-56422618) is available to the signed-in owner. The local app at `http://127.0.0.1:4173` now uses this cloud database through its backend API. Connecting the database does not publish the website.

Setup was verified on 30 October 2026: the account and organization both reported `free`; no trial, paid plan, add-on or billing upgrade was selected. All eight operational tables were imported and checked field-for-field before commit: 7 accounts, 2 institution configurations, 2 credentials, 2 document requests, 2 share links, 2 disclosure rows, 2 history rows and no revocations. Existing administrator sign-in and request reads passed through the frontend proxy after the cloud-backed API restart.

The stable pre-migration copy is `.thesis-review/database-before-neon.sqlite3`; `.thesis-review/database.sqlite3` and the older `backend/data/database.sqlite3` are also preserved. Future changes made through the app are stored in PostgreSQL; these SQLite files are snapshots, not synchronized replicas. Keep them as backups rather than assuming that they contain later cloud changes.

## Free account and database console

Use the **Free** plan at [Neon](https://console.neon.tech/). Its [current plan table](https://neon.com/docs/introduction/plans) lists $0/month with usage limits. Keep the project on Free; do not select Launch/Scale or add a paid upgrade for this setup. Check the console's displayed allowance when creating the project, as provider limits can change.

Create a project named `ppdacv`, with database `ppdacv`, in an available European region. In the console, **Tables** displays records and **SQL Editor** can run queries. The database is private; its connection URL includes a password and is not a public website link.

The Neon integration can provision the project after the account is connected. Alternatively, create the free project in the console and save its **Connect** URL directly in `backend/.env`. Do not send the URL in chat, commit it, or put it in a frontend `VITE_*` variable.

The owner has explicitly required an ongoing free database: no time-limited trials, paid plans, billing upgrades or paid add-ons. Before provisioning, verify that the selected account/organization is on Free; do not create the project inside a paid organization. Reaching a Free-plan quota must not trigger an upgrade.

The official Neon CLI `8.13.2` is installed privately in `.thesis-review/neon-cli/`. Browser authorization completed with its credentials scoped to `.thesis-review/neon-account/` and analytics disabled. Its initial 60-second browser callback expired before sign-in finished, causing a refused local callback connection. The private CLI copy's callback wait was extended to 15 minutes, keeping OAuth state, PKCE, TLS and token lifetimes unchanged; the fresh authorization succeeded. This small local adjustment is replaced if that CLI package is reinstalled. If reauthorization is needed later, run the following from the project root:

```powershell
$env:NEON_CONFIG_DIR = Join-Path (Get-Location).Path '.thesis-review/neon-account'
node .thesis-review/neon-cli/node_modules/neon/dist/cli.js --config-dir "$env:NEON_CONFIG_DIR" --no-analytics login
```

This authorization is an alternative to the ChatGPT integration; it does not require a database password in chat. Neither authorization nor installing the CLI creates a database or subscribes to a plan.

## Connect the backend

Run commands from `backend/`. Install dependencies with `npm install` and build with `npm run build`. `npm.cmd` works from Windows PowerShell if script execution policy blocks `npm.ps1`.

In `backend/.env`, set `DATABASE_URL` to the PostgreSQL URL from **Connect**. A pooled URL is appropriate for the app. TLS certificate verification is enforced by the driver; a bad cloud connection fails startup instead of silently creating a local database.

Keep the existing `JWT_SECRET`, `SD_JWT_SECRET` and `CREDENTIAL_ISSUER` when moving an existing installation. The reviewed local preview's persistent signing/authentication secrets are in `.thesis-review/local-keys.json`; preserve them privately. Changing them invalidates sessions or signature checks. Never copy that file into a public repository.

```powershell
npm.cmd run db:migrate
npm.cmd run db:check
```

Both commands create missing schema objects without inserting sample people, accounts or qualifications. `db:check` prints connection status and table counts only. The migration is additive and repeatable; it does not reset passwords. The cloud-backed app requires private `JWT_SECRET` and `SD_JWT_SECRET` values of at least 32 characters and rejects placeholder values.

## Preserve the existing local records

Stop writes to the source and stop any API serving the target while importing. Back up `.thesis-review/database.sqlite3`, the file used by the reviewed preview. The original `backend/data/database.sqlite3` is a different, older copy; choose deliberately rather than importing it by accident.

For the current reviewed preview, from `backend/`:

```powershell
npm.cmd run db:import -- --source "../.thesis-review/database.sqlite3"
npm.cmd run db:check
```

The importer reads the source without modifying it, checks SQLite integrity, locks the target tables, refuses any populated target, imports all eight tables in one PostgreSQL transaction, and verifies every imported field before committing. IDs, password hashes, credential JSON/signatures, request reference snapshots, sharing links and audit history are preserved. A failed or mismatched import rolls back. Repeat imports are refused rather than duplicating or overwriting records.

Do not run `db:bootstrap` after importing. For a separate empty installation only, set `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` (12+ characters, at most 72 UTF-8 bytes) and `INITIAL_INSTITUTION_NAME` privately in the backend environment, run `npm.cmd run db:bootstrap`, then remove the initial password. This creates one administrator and institution, with no fictional students or awards.

## Start and verify

Start the API with `npm.cmd start` from `backend/` so it loads `backend/.env`. Hosting platforms set the same variables in their server-side environment; set `HOST=0.0.0.0` where the host requires that. The reviewed `.thesis-review/start-api.cjs` also loads `backend/.env` while keeping its existing local signing secrets and SQLite fallback path.

Open `/api/health` through the frontend proxy. A healthy response is `{"status":"ok","database":"connected"}`; an inaccessible database returns HTTP 503 without exposing credentials. Sign in with an existing account and check credentials, requests and sharing links. Keep the SQLite backup until the hosted connection and account workflow have been verified.

The app's browser clients continue using the API; they never connect directly to PostgreSQL. The public qualification catalogue remains the reviewed JSON reference snapshot, separate from private student records. Deployments must still include that file or set `CATALOGUE_FILE`; the database migration does not imply a live connection to Lithuanian institutions.

Connecting a cloud database does not publish the local website. Public API/frontend deployment and a public sharing-link origin are separate steps.

## Tables

| Table | Purpose |
| --- | --- |
| `users` | Student/admin accounts and password hashes |
| `universities` | Configured issuing institution |
| `credentials` | Issued personal records and signed tokens |
| `credential_requests` | Student requests, catalogue references and review decisions |
| `verification_requests` | Share links, expiry, cancellation and single-use controls |
| `disclosures` | Only the attributes chosen for a share link |
| `sharing_history` | Verification access and outcome history |
| `revocations` | Credential withdrawal reasons and dates |

The PostgreSQL schema is `backend/migrations/001_initial.sql`. Identity sequence columns preserve ordering when timestamps match. UTC dates are stored as text to preserve existing API date strings and imported values. Connections use a small pool; each transaction reserves one connection. Conditional status updates prevent duplicate reviews and repeated single-use access across cloud connections.

## Validation

`npm test` in `backend/` runs both existing SQLite lifecycle checks and a PostgreSQL schema/import/HTTP lifecycle suite using PGlite, a local PostgreSQL engine. The PostgreSQL suite verifies exact password/credential preservation, refusal of populated imports, rollback, concurrent review outcomes, single-use access, cancellation and revocation. All 32 checks passed before provisioning. The actual Neon connection subsequently passed a certificate-verified PostgreSQL connection, empty-schema check, atomic import with exact value verification, and existing-account login/request reads through the cloud-backed API. Provider quotas and hosted multi-connection load behaviour have not been exhaustively tested.

Provider references: [connect an application](https://neon.com/docs/get-started/connect-neon), [node-postgres transactions](https://node-postgres.com/features/transactions), [TLS configuration](https://node-postgres.com/features/ssl).
