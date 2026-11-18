import express from 'express';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { requireAuth, AuthedRequest } from '../middleware/authMiddleware';
const router = express.Router();
router.use(requireAuth);
router.get('/credential/:id', asyncRoute(async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const cred = (await db.prepare('SELECT payload_json, user_id FROM credentials WHERE id = ?').get(id));
    if (!cred)
        return res.status(404).json({ error: 'Not found' });
    if (cred.user_id !== req.user!.sub && req.user!.role !== 'admin')
        return res.status(403).json({ error: 'Not owner' });
    const payload = JSON.parse(cred.payload_json);
    const total = Object.keys(payload).length;
    res.json({ total, attributes: Object.keys(payload) });
}));
export default router;
