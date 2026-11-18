import express from 'express';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { requireAuth, AuthedRequest } from '../middleware/authMiddleware';
const router = express.Router();
router.use(requireAuth);
router.get('/me', asyncRoute(async (req: AuthedRequest, res) => {
    const userId = req.user!.sub;
    const user = (await db.prepare('SELECT id, email, role, created_at FROM users WHERE id = ?').get(userId));
    res.json(user);
}));
router.get('/credentials', asyncRoute(async (req: AuthedRequest, res) => {
    const userId = req.user!.sub;
    const creds = (await db.prepare('SELECT * FROM credentials WHERE user_id = ?').all(userId));
    res.json(creds);
}));
export default router;
