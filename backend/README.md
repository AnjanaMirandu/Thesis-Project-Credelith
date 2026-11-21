# Backend - PPDACV

Run locally:

1. Install

```bash
cd backend
npm install
```

2. Start

```bash
npm run dev
```

Environment variables: see `.env.example`.

For cloud PostgreSQL, see [the cloud database guide](../docs/cloud-database.md). Configure `DATABASE_URL` on the backend only. `npm run db:migrate` creates the schema without sample accounts; `npm run db:check` verifies the connection and prints table counts. `npm run db:import -- --source <file>` preserves an existing SQLite installation in an empty target, with transactional verification.

Testing accounts:

- Admin: `admin@northbridge.edu` / `NorthbridgeAdmin!2026`
- Student: `student@northbridge.edu` / `NorthbridgeStudent!2026`

