import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './lib/db';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import studentRoutes from './routes/student';
import verificationRoutes, { publicRouter as verificationPublic } from './routes/verification';
import revocationRoutes from './routes/revocation';
import issueRoutes from './routes/issue';
import historyRoutes from './routes/history';
import metadataRoutes from './routes/metadata';
import requestRoutes from './routes/requests';
import sharingApprovalRoutes from './routes/sharingApprovals';
import { store, isUniqueViolation, closeStore } from './lib/store';
import { asyncRoute } from './lib/asyncRoute';
import { assertCloudSigningSecrets } from './lib/config';

dotenv.config();

const app = express();
app.use(cors());
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

const PORT = process.env.PORT ?? 4000;

app.get('/', (_req, res) => {
  res.json({ status: 'PPDACV Backend', env: process.env.NODE_ENV ?? 'development' });
});
app.get('/api/health', asyncRoute(async (_req, res) => {
  try {
    await store.prepare('SELECT 1 AS available').get();
    res.json({ status: 'ok', database: 'connected' });
  } catch { res.status(503).json({ status: 'unavailable', database: 'unavailable' }); }
}));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/verify', verificationPublic);
app.use('/api/public/verify', verificationPublic);
app.use('/api/revocation', revocationRoutes);
app.use('/api/issue', issueRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/metadata', metadataRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/sharing-approvals',sharingApprovalRoutes);
app.use((_req, res) => res.status(404).json({ error: 'API endpoint not found' }));
app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (isUniqueViolation(error)) return res.status(409).json({ error: 'This record already exists or has already been submitted.' });
  const status = error.type === 'entity.parse.failed' ? 400 : error.type === 'entity.too.large' ? 413 : 500;
  res.status(status).json({ error: status === 400 ? 'Invalid JSON request' : status === 413 ? 'Request is too large' : 'Unable to complete this request' });
});

async function start() {
  assertCloudSigningSecrets();
  await initDb();
  const server = app.listen(Number(PORT), process.env.HOST || '127.0.0.1', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => server.close(() => { closeStore().finally(() => process.exit(0)); }));
}

if (require.main === module) start().catch((err) => {
  console.error('Failed to start server. Check database connectivity and configuration.', err.code || err.name);
  process.exit(1);
});
export { app };
