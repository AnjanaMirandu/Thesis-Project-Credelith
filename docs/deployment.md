# GitHub and Vercel deployment

Production website: [credelith.vercel.app](https://credelith.vercel.app). Source: [private GitHub repository](https://github.com/AnjanaMirandu/credelith). Hosting settings: [Credelith on Vercel](https://vercel.com/anjanamirandus-projects/credelith).

Deploy the repository root as one Vercel project. `vercel.json` builds the Express TypeScript backend and Vite frontend, serves `frontend/dist`, sends `/api/*` to the shared Node function in `api/index.js`, and serves browser routes through `index.html`. The function initializes the database before accepting requests and retries after a failed cold start. Cloud deployments require PostgreSQL and never fall back to a writable local SQLite database.

Use Node.js 22. The install command is `npm run vercel-install`, and the build command is `npm run build`. Both app folders have pinned npm lockfiles. The API runs in Frankfurt, near the existing database.

Configure these Vercel **production** environment variables privately:

- `DATABASE_URL`: the existing pooled, TLS-protected PostgreSQL URL.
- `JWT_SECRET` and `SD_JWT_SECRET`: the existing persistent signing values, each at least 32 characters.
- `CREDENTIAL_ISSUER`: the existing credential issuer identifier.
- `VERIFICATION_TOKEN_EXPIRY_MINUTES`: `15`.

Keep credentials exclusively in backend environment settings. Do not add them to GitHub or any `VITE_*` variable. Reusing the existing secrets preserves accounts, sessions, and issued credentials. No database import or bootstrap is needed for the existing installation. The reviewed catalogue JSON is explicitly included in the API bundle.

Run `npm test` and `npm run build` before publishing. After deployment, check `/api/health`, existing-account sign-in, authenticated wallet and request reads, catalogue loading, and a direct browser route such as `/admin/login`. An unknown `/api/*` route must return a JSON 404 rather than the frontend HTML.

Deploy from the root with `vercel --prod`, or connect the GitHub repository in Vercel for deployments from `main`. Give preview deployments a separate database and signing configuration before enabling authenticated preview workflows.

`.gitignore` and `.vercelignore` exclude local secrets, databases, backups, installed dependencies, unrelated school and appointment projects, and machine-specific agent configuration. The repository contains only the Credelith application and its supporting documentation/tools.

## Verified on 18 November 2026

All 84 frontend checks and 39 backend checks passed, as did the local production build and Vercel's Linux production build. API adapter checks covered concurrent cold starts, preserved request paths, initialization retries, and refusal to use SQLite in the cloud. Public production checks passed for the homepage, JavaScript assets, direct browser routes, reviewed catalogue, connected database health, JSON API 404 responses, and authentication protection. The served browser bundle was checked against the actual private database URL and signing keys and contained none of those values.

The existing database and persistent signing values were copied only to this project's sensitive, production-only Vercel environment variables with the owner's explicit approval. With the owner's further approval, both existing testing accounts passed production sign-in and authenticated profile, document-request, and credential reads. These checks changed no records and printed no passwords, session tokens, or private account contents.

The deployment remains an evaluation prototype. The dependency advisories recorded during that build were addressed in the 21 November review below.

## Reviewed on 21 November 2026

Updated the SD-JWT core and password library, removed unused credential-library and UUID dependencies, and updated React Router and Vite. Both complete dependency audits report zero known vulnerabilities. All 43 backend and 84 frontend checks pass, including new regression cases for credentials signed by the previous library and rejection of altered, duplicated, malformed or unreferenced disclosures. The four local API-supervisor checks and six catalogue-tool checks also pass.

The production build succeeds. React and routing code now have a separate cacheable bundle, reducing the main application chunk from about 526 kB to 344 kB and removing the large-chunk warning. Frontend test servers disable unused browser sockets and automatic dependency scanning to prevent port conflicts and shutdown errors during parallel checks.

An isolated browser check found and corrected desktop navigation overflow. Student and administrator sign-in, wrong-role rejection, sign-out, protected deep-link returns and Lithuanian mobile layouts pass against a disposable local database. No live account records were used by these browser checks.

Public live checks passed for the homepage, assets, direct browser routes, catalogue, database health, JSON API 404 responses and access protection. The existing testing accounts, passwords, database records and signing configuration are retained. Internal issuer identifiers remain unchanged so existing credentials keep their identity. Live account-data checks require separate explicit authorization and were not repeated during this review.
