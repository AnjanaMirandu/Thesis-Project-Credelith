import express from 'express';
import {adminAudit} from '../lib/adminAudit';
import { store as db } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { randomUUID as uuidv4 } from 'node:crypto';
import { requireAuth, requireRole, AuthedRequest } from '../middleware/authMiddleware';
import { issueSdJwt } from '../lib/sdjwt';
import { academicUniversity } from '../lib/credentialInstitution';
const router = express.Router();
router.use(requireAuth);
router.use(requireRole('admin'));
router.post('/credential', asyncRoute(async (req: AuthedRequest, res) => {
    const { userId, payload, expiresAt, requestId } = req.body;
    if (requestId !== undefined && (typeof requestId !== 'string' || !requestId || requestId.length > 100))
        return res.status(400).json({ error: 'Document request not found.' });
    if (!userId || !payload)
        return res.status(400).json({ error: 'Missing fields' });
    if (typeof payload !== 'object' || Array.isArray(payload))
        return res.status(400).json({ error: 'Provide an academic credential record.' });
    if (!(await db.prepare('SELECT id FROM users WHERE id = ? AND role = ?').get(userId, 'student')))
        return res.status(404).json({ error: 'Student account not found.' });
    if (expiresAt && (!Number.isFinite(Date.parse(expiresAt)) || new Date(expiresAt) <= new Date()))
        return res.status(400).json({ error: 'Expiry must be a valid future date.' });
    const institution = (await db.prepare('SELECT id, name FROM universities ORDER BY created_at LIMIT 1').get());
    if (!institution)
        return res.status(503).json({ error: 'No issuing institution is configured.' });
    const requested = requestId ? (await db.prepare('SELECT * FROM credential_requests WHERE id = ?').get(requestId)) : null;
    if (requestId && (!requested || requested.user_id !== userId))
        return res.status(400).json({ error: 'The document request does not belong to this student.' });
    if (requested && requested.status !== 'pending')
        return res.status(409).json({ error: 'This request has already been resolved.' });
    if (requested && (typeof payload.fullName !== 'string' || !payload.fullName.trim() || typeof payload.programme !== 'string' || !payload.programme.trim() || requested.request_type === 'degree' && (typeof payload.degree !== 'string' || !payload.degree.trim())))
        return res.status(400).json({ error: 'Confirm the student name, programme and applicable award before issuing.' });
    if (requested?.request_type === 'enrolment' && (payload.documentType !== 'enrolment' || payload.degree))
        return res.status(400).json({ error: 'An enrolment confirmation must not claim an awarded degree.' });
    const university = academicUniversity(requested?.catalogue_reference_json, req.body.institutionName);
    if (!university)
        return res.status(400).json({ error: 'Confirm the real university name before issuing this document.' });
    const record = { ...payload, university };
    if (requested?.request_type === 'enrolment')
        record.documentTitle = 'Enrolment confirmation';
    const id = uuidv4();
    try {
        const sd = await issueSdJwt(record);
        const sd_jwt_token = typeof sd === 'string' ? sd : (sd as any).sd_jwt ?? (sd as any).sdJwt ?? sd;
        await db.transaction(async tx => {
            // The conditional update acquires the request row and rechecks its
            // status even if another administrator is reviewing it concurrently.
            if (requestId) {
                const result = await tx.prepare("UPDATE credential_requests SET status = 'fulfilled', credential_id = ?, reviewer_id = ?, resolved_at = ? WHERE id = ? AND status = 'pending'")
                    .run(id, req.user!.sub, new Date().toISOString(), requestId);
                if (!result.changes) throw Object.assign(new Error('This request has already been resolved.'), { status: 409 });
            }
            (await tx.prepare('INSERT INTO credentials (id, user_id, university_id, payload_json, sd_jwt_token, issued_at, expires_at, revoked) VALUES (?, ?, ?, ?, ?, ?, ?, 0)')
                .run(id, userId, institution.id, JSON.stringify(record), sd_jwt_token, new Date().toISOString(), expiresAt ?? null));
            await adminAudit(tx,req.user!.sub,'credential_issued','credential',id);
        });
        res.json({ id, sd_jwt_token });
    }
    catch (e: any) {
        if (e.status === 409) return res.status(409).json({ error: e.message });
        console.error('Credential issuance failed', e.code || e.name);
        res.status(500).json({ error: 'Failed to issue SD-JWT' });
    }
}));
export default router;
