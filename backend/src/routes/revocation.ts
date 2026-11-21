import express from 'express';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { randomUUID as uuidv4 } from 'node:crypto';
import { requireAuth, requireRole, AuthedRequest } from '../middleware/authMiddleware';
import {adminAudit} from '../lib/adminAudit';
const router = express.Router();
router.use(requireAuth);
router.post('/revoke', requireRole('admin'), asyncRoute(async (req:AuthedRequest, res) => {
    const { credentialId, reason } = req.body;
    if (!credentialId)
        return res.status(400).json({ error: 'Missing credentialId' });
    if (!(await db.prepare('SELECT id FROM credentials WHERE id = ?').get(credentialId)))
        return res.status(404).json({ error: 'Credential not found.' });
    const id = uuidv4();
    await db.transaction(async tx => {
        await tx.prepare('INSERT INTO revocations (id, credential_id, reason) VALUES (?, ?, ?)').run(id, credentialId, reason ?? null);
        await tx.prepare('UPDATE credentials SET revoked = 1 WHERE id = ?').run(credentialId);
        await adminAudit(tx,req.user!.sub,'credential_revoked','credential',credentialId,typeof reason==='string'?reason.slice(0,1000):'');
    });
    res.json({ ok: true });
}));
router.get('/status/:credentialId', asyncRoute(async (req, res) => {
    const { credentialId } = req.params;
    const cred = (await db.prepare('SELECT revoked, expires_at FROM credentials WHERE id = ?').get(credentialId));
    if (!cred)
        return res.status(404).json({ error: 'Not found' });
    const rev = (await db.prepare('SELECT reason, revoked_at FROM revocations WHERE credential_id = ? ORDER BY revoked_at DESC LIMIT 1').get(credentialId));
    res.json({ revoked: cred.revoked === 1, reason: rev?.reason ?? null, expires_at: cred.expires_at });
}));
export default router;
