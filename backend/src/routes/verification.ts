import express from 'express';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { randomUUID as uuidv4 } from 'node:crypto';
import { requireAuth, AuthedRequest } from '../middleware/authMiddleware';
import { linkStatus } from '../lib/sharing';
const router = express.Router();
router.use(requireAuth);
router.get('/mine', asyncRoute(async (req: AuthedRequest, res) => {
    const rows = (await db.prepare(`SELECT vr.*, c.revoked, c.expires_at AS credential_expires_at,
    (SELECT COUNT(*) FROM sharing_history sh WHERE sh.verification_request_id = vr.id) AS access_count,
    (SELECT COUNT(*) FROM sharing_history sh WHERE sh.verification_request_id = vr.id AND sh.verification_status = 'valid') AS successful_checks,
    (SELECT MAX(created_at) FROM sharing_history sh WHERE sh.verification_request_id = vr.id) AS last_access_at
    FROM verification_requests vr JOIN credentials c ON c.id = vr.credential_id
    WHERE c.user_id = ? ORDER BY vr.created_at DESC, vr.rowid DESC`).all(req.user!.sub));
    res.json(await Promise.all(rows.map(async (row) => ({
        id: row.id, credential_id: row.credential_id, url: `/verify/${row.token}`,
        created_at: row.created_at, expires_at: row.expires_at, single_use: !!row.single_use,
        used: !!row.used, cancelled_at: row.cancelled_at, purpose: row.purpose,
        status: linkStatus(row, { revoked: row.revoked, expires_at: row.credential_expires_at }),
        attributes: (await db.prepare('SELECT attribute_name, attribute_value FROM disclosures WHERE verification_request_id = ? ORDER BY attribute_name').all(row.id)),
        access_count: Number(row.access_count), successful_checks: Number(row.successful_checks), last_access_at: row.last_access_at,
    }))));
}));
router.post('/cancel/:id', asyncRoute(async (req: AuthedRequest, res) => {
    const link = (await db.prepare('SELECT vr.id, vr.cancelled_at, c.user_id FROM verification_requests vr JOIN credentials c ON c.id = vr.credential_id WHERE vr.id = ?').get(req.params.id));
    if (!link)
        return res.status(404).json({ error: 'Sharing link not found.' });
    if (link.user_id !== req.user!.sub)
        return res.status(403).json({ error: 'Only the credential owner can cancel this link.' });
    const cancelledAt = link.cancelled_at || new Date().toISOString();
    if (!link.cancelled_at)
        (await db.prepare('UPDATE verification_requests SET cancelled_at = ? WHERE id = ?').run(cancelledAt, link.id));
    return res.json({ id: link.id, cancelledAt });
}));
// Create a verification request for a credential with selected attributes
router.post('/create', asyncRoute(async (req: AuthedRequest, res) => {
    const { credentialId, attributes, expiresMinutes = 15, singleUse = false, purpose = 'custom' } = req.body;
    if (!credentialId || !Array.isArray(attributes))
        return res.status(400).json({ error: 'Missing fields' });
    const cred = (await db.prepare('SELECT * FROM credentials WHERE id = ?').get(credentialId));
    if (!cred)
        return res.status(404).json({ error: 'Credential not found' });
    // Ensure owner
    if (cred.user_id !== req.user!.sub)
        return res.status(403).json({ error: 'Not owner' });
    if (cred.revoked || (cred.expires_at && (!Number.isFinite(Date.parse(cred.expires_at)) || new Date(cred.expires_at) <= new Date())))
        return res.status(409).json({ error: 'This credential is revoked or expired.' });
    const full = JSON.parse(cred.payload_json);
    if (!attributes.length || attributes.length > Object.keys(full).length || new Set(attributes).size !== attributes.length || attributes.some((attribute: any) => typeof attribute !== 'string' || !Object.prototype.hasOwnProperty.call(full, attribute))) {
        return res.status(400).json({ error: 'Select one or more existing credential attributes without duplicates.' });
    }
    if (!Number.isInteger(expiresMinutes) || expiresMinutes < 1 || expiresMinutes > 1440 || typeof singleUse !== 'boolean')
        return res.status(400).json({ error: 'Use an expiry between 1 and 1440 minutes and a valid single-use setting.' });
    if (!['degree', 'enrolment', 'custom'].includes(purpose))
        return res.status(400).json({ error: 'Choose a recognised sharing purpose.' });
    const token = uuidv4();
    const id = uuidv4();
    const payload = Object.create(null);
    for (const a of attributes) {
        payload[a] = full[a];
    }
    // If SD-JWT token exists, in a real system we'd create selective disclosures from the SD-JWT.
    // Store the selected attributes as disclosures for verification and record keeping.
    const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000).toISOString();
    await db.transaction(async tx => {
    (await tx.prepare('INSERT INTO verification_requests (id, credential_id, token, payload_json, expires_at, single_use, used, purpose) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
        .run(id, credentialId, token, JSON.stringify(payload), expiresAt, singleUse ? 1 : 0, purpose));
    // Insert disclosures
    for (const [k, v] of Object.entries(payload)) {
        (await tx.prepare('INSERT INTO disclosures (id, verification_request_id, attribute_name, attribute_value) VALUES (?, ?, ?, ?)')
            .run(uuidv4(), id, k, typeof v === 'object' ? JSON.stringify(v) : String(v)));
    }
    });
    res.json({ id, token, url: `/verify/${token}`, expiresAt });
}));
// Public: verify token and show disclosed attributes
const publicRouter = express.Router();
publicRouter.get('/:token', asyncRoute(async (req, res) => {
    const { token } = req.params;
    const vr = (await db.prepare('SELECT * FROM verification_requests WHERE token = ?').get(token));
    if (!vr)
        return res.status(404).json({ error: 'Not found' });
    if (vr.cancelled_at)
        return res.status(410).json({ error: 'This sharing link has been cancelled.', code: 'cancelled' });
    if (vr.used && vr.single_use)
        return res.status(410).json({ error: 'Token already used' });
    if (!Number.isFinite(Date.parse(vr.expires_at)) || new Date(vr.expires_at) <= new Date())
        return res.status(410).json({ error: 'This sharing link has expired.', code: 'expired' });
    // A conditional write decides the winner across separate cloud connections.
    // Consume every valid access atomically with its history record below.
    const response = await db.transaction(async tx => {
    const consumed = await tx.prepare('UPDATE verification_requests SET used = 1 WHERE id = ? AND cancelled_at IS NULL AND (single_use = 0 OR used = 0)').run(vr.id);
    if (!consumed.changes) return null;
    const disclosures = (await tx.prepare('SELECT attribute_name, attribute_value FROM disclosures WHERE verification_request_id = ?').all(vr.id));
    // Check revocation status of credential
    const cred = (await tx.prepare('SELECT revoked, expires_at FROM credentials WHERE id = ?').get(vr.credential_id));
    let valid = true;
    let revocationReason = null;
    if (!cred) {
        valid = false;
    }
    else {
        if (cred.revoked === 1) {
            valid = false;
            const rev = (await tx.prepare('SELECT reason, revoked_at FROM revocations WHERE credential_id = ? ORDER BY revoked_at DESC LIMIT 1').get(vr.credential_id));
            revocationReason = rev?.reason ?? null;
        }
        if (cred.expires_at && (!Number.isFinite(Date.parse(cred.expires_at)) || new Date(cred.expires_at) <= new Date())) {
            valid = false;
        }
    }
    // Record sharing history (verifier may be unknown for scans; use IP or provided param)
    const verifier = req.query.verifier ? String(req.query.verifier) : req.ip;
    (await tx.prepare('INSERT INTO sharing_history (id, verifier, verification_request_id, credential_id, attributes_shared, verification_status) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uuidv4(), verifier, vr.id, vr.credential_id, valid ? disclosures.length : 0, valid ? 'valid' : 'invalid'));
    return { credentialId: vr.credential_id, disclosures: valid ? disclosures : [], valid, revocationReason,
        checkedAt: new Date().toISOString(), verificationScope: 'platform-record',
        checks: { sharingLink: 'active', credentialRecord: valid ? 'active' : 'unavailable' } };
    });
    if (!response) return res.status(410).json({ error: 'This sharing link is no longer available.' });
    res.json(response);
}));
export { publicRouter };
export default router;
