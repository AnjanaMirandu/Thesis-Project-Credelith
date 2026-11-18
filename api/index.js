const path = require('node:path');

// Resolve the reviewed reference snapshot independently of Vercel's bundle path.
process.env.CATALOGUE_FILE ||= path.join(process.cwd(), 'frontend/public/reference/education-catalogue.json');
const { app } = require('../backend/dist/index');
const { initDb } = require('../backend/dist/lib/db');
const { assertCloudSigningSecrets } = require('../backend/dist/lib/config');
let initialization;

module.exports = async function handler(request, response) {
  try {
    if (!initialization) {
      initialization = Promise.resolve().then(async () => {
        if (!process.env.DATABASE_URL?.trim()) throw new Error('Cloud database configuration is required.');
        assertCloudSigningSecrets();
        await initDb();
      }).catch(error => {
        initialization = undefined;
        throw error;
      });
    }
    await initialization;
  } catch (error) {
    console.error('API initialization failed:', error.code || error.name);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Retry-After', '2');
    return response.status(503).json({ error: 'Document services are reconnecting. Please try again shortly.', code: 'service_unavailable' });
  }
  return app(request, response);
};
