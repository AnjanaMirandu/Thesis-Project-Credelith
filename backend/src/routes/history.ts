import express from 'express';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { requireAuth, AuthedRequest } from '../middleware/authMiddleware';
const router = express.Router();
router.use(requireAuth);
router.get('/me', asyncRoute(async (req: AuthedRequest, res) => {
    const userId = req.user!.sub;
    // Join sharing_history with credentials to filter by owner
    const rows = (await db.prepare(`
    SELECT sh.id, sh.verifier, sh.verification_request_id, sh.credential_id, sh.attributes_shared, sh.verification_status, sh.created_at
    FROM sharing_history sh
    JOIN credentials c ON c.id = sh.credential_id
    WHERE c.user_id = ?
    ORDER BY sh.created_at DESC
  `).all(userId));
    res.json(await Promise.all(rows.map(async (row) => ({ ...row, attributes: row.verification_status === 'valid'
            ? (await db.prepare('SELECT attribute_name FROM disclosures WHERE verification_request_id = ? ORDER BY attribute_name').all(row.verification_request_id)).map(attribute => attribute.attribute_name)
            : [] }))));
}));
export default router;
