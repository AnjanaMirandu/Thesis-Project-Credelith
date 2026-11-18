# GitHub and Vercel deployment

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
