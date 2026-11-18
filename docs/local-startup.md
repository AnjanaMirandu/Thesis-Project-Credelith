# Local website and document-service recovery

The website at `127.0.0.1:4173` and the API at `127.0.0.1:4000` were separate processes. A running website could therefore show “Unable to load document requests” after its API stopped. The older page retained that error until refreshed or retried.

## Starting the configured project

Double-click **Start Credelith.cmd**, or run:

```text
node tools/start-credelith.cjs
```

Keep its window open while using the local project. The launcher builds changed sources, starts the preview if needed, waits for the API and opens the browser. It reuses an existing Credelith preview rather than launching a competing copy. Missing dependencies are reported rather than automatically installed. Existing `.env` files must be preserved.

Vite development and preview now both manage the local API. They reuse a listening API, start it when absent and restart it if its process stops. An unhealthy but listening service is not replaced by a competing process. The supervisor terminates only the API child it started when the owning preview closes.

The idle watchdog checks the local TCP listener, not the database, so it does not continually wake the cloud compute. Readiness checks happen when API access is needed. If the API is not ready within the wait limit, the browser receives a structured, translated 503 response instead of an empty proxy error.

This workspace's existing `.thesis-review/start-api.cjs` launcher is reused when present so its signing keys, issuer and database settings remain consistent. A fresh checkout uses `backend/dist/index.js` and its existing backend environment instead. No database schema, credentials or academic records were changed for this repair.

## Request-page handling

Only `GET /api/requests` has bounded retries: up to three attempts with 500 ms and 1,500 ms delays for network/time-out and 500/502/503/504 failures. Authentication and validation errors are not retried. Leaving the page cancels the wait. Unexpected response shapes are rejected rather than becoming an empty or broken workspace.

Document submissions, cancellations and public verification visits are not automatically repeated. In particular, this repair cannot consume a single-use sharing link through a global retry interceptor.

## Validation

- 40 frontend tests and four isolated supervisor tests passed; the build and localization audit passed.
- A live check stopped only the identified project API. It recovered automatically in approximately 1.6 seconds, accepted the existing student session and returned the same saved request IDs.
- Isolated desktop English and mobile Lithuanian browser checks each injected one 503 response. The page retried exactly once, loaded successfully and retained the selected university/programme. A normal load made one document-request read.
- No document requests were submitted or deleted during these checks.
