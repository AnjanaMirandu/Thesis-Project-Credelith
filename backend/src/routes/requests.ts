import express from 'express';
import { store as db, databaseKind } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { createId } from '../lib/auth';
import { requireAuth, requireRole, AuthedRequest } from '../middleware/authMiddleware';
import { CatalogueReferenceError, resolveCatalogueReference } from '../lib/catalogueReference';
import { requestIdentity, storedRequestReference } from '../lib/requestIdentity';
import {adminAudit} from '../lib/adminAudit';
const router = express.Router();
router.use(requireAuth);
router.get('/', asyncRoute(async (req: AuthedRequest, res) => {
    const issuer = (await db.prepare('SELECT id, name FROM universities ORDER BY created_at LIMIT 1').get()) || null;
    const admin = req.user!.role === 'admin';
    if (!admin && req.user!.role !== 'student')
        return res.status(403).json({ error: 'Forbidden' });
    const requests = (await db.prepare(`SELECT r.*, u.email AS student_email FROM credential_requests r
    JOIN users u ON u.id = r.user_id ${admin ? '' : 'WHERE r.user_id = ?'}
    ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at DESC, r.rowid DESC`).all(...(admin ? [] : [req.user!.sub])));
    res.json({ issuer, requests: requests.map(row => {
            const { catalogue_reference_json, ...request } = row;
            let catalogue_reference = null;
            try {
                catalogue_reference = catalogue_reference_json ? JSON.parse(catalogue_reference_json) : null;
            }
            catch { /* Legacy requests remain readable. */ }
            return { ...request, catalogue_reference };
        }) });
}));
router.post('/', requireRole('student'), asyncRoute(async (req: AuthedRequest, res) => {
    const { requestType } = req.body;
    const trim = (value: unknown) => typeof value === 'string' ? value.trim() : '';
    let reference;
    try {
        reference = resolveCatalogueReference(req.body.catalogueSelection);
    }
    catch (error) {
        if (error instanceof CatalogueReferenceError)
            return res.status(error.status).json({ error: error.message });
        throw error;
    }
    const fullName = trim(req.body.fullName), programme = reference?.programme?.nameLt || trim(req.body.programme), studentNumber = trim(req.body.studentNumber), message = trim(req.body.message);
    if (!['degree', 'enrolment'].includes(requestType) || !fullName || fullName.length > 200 || !programme || programme.length > 300 || studentNumber.length > 100 || message.length > 2000) {
        return res.status(400).json({ error: 'Enter a document type, your name and programme within the stated limits.' });
    }
    if (!(await db.prepare('SELECT id FROM universities LIMIT 1').get()))
        return res.status(503).json({ error: 'No issuing institution is configured.' });
    const identity=requestIdentity(programme,reference);
    const id=await db.transaction(async tx=>{
        // Serialise requests for this student across cloud connections. SQLite
        // already serialises transactions in the local store adapter.
        await tx.prepare(`SELECT id FROM users WHERE id = ?${databaseKind()==='postgres'?' FOR UPDATE':''}`).get(req.user!.sub);
        const pending=await tx.prepare("SELECT programme,catalogue_reference_json FROM credential_requests WHERE user_id = ? AND request_type = ? AND status = 'pending'").all(req.user!.sub,requestType);
        if(pending.some(row=>requestIdentity(row.programme,storedRequestReference(row.catalogue_reference_json))===identity))return null;
        const created=createId();
        await tx.prepare('INSERT INTO credential_requests (id,user_id,request_type,full_name,student_number,programme,message,catalogue_reference_json) VALUES (?,?,?,?,?,?,?,?)')
            .run(created,req.user!.sub,requestType,fullName,studentNumber,programme,message,reference?JSON.stringify(reference):null);
        return created;
    });
    if(!id)return res.status(409).json({error:'A request for this programme and document type is already awaiting review. You can request a different programme.'});
    res.status(201).json({ id, status: 'pending' });
}));
router.post('/:id/cancel', requireRole('student'), asyncRoute(async (req: AuthedRequest, res) => {
    const request = (await db.prepare('SELECT id,status FROM credential_requests WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.sub));
    if (!request)
        return res.status(404).json({ error: 'Document request not found.' });
    if (request.status !== 'pending')
        return res.status(409).json({ error: 'This request has already been resolved.' });
    const result = await db.prepare("UPDATE credential_requests SET status = 'cancelled', resolved_at = ? WHERE id = ? AND status = 'pending'").run(new Date().toISOString(), request.id);
    if (!result.changes) return res.status(409).json({ error: 'This request has already been resolved.' });
    res.json({ id: request.id, status: 'cancelled' });
}));
router.post('/:id/decline', requireRole('admin'), asyncRoute(async (req: AuthedRequest, res) => {
    const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
    if (!note || note.length > 1000)
        return res.status(400).json({ error: 'Provide a review message of up to 1000 characters.' });
    const request = (await db.prepare('SELECT id,status FROM credential_requests WHERE id = ?').get(req.params.id));
    if (!request)
        return res.status(404).json({ error: 'Document request not found.' });
    if (request.status !== 'pending')
        return res.status(409).json({ error: 'This request has already been resolved.' });
    const result=await db.transaction(async tx=>{
        const changed=await tx.prepare("UPDATE credential_requests SET status = 'declined', admin_note = ?, reviewer_id = ?, resolved_at = ? WHERE id = ? AND status = 'pending'").run(note,req.user!.sub,new Date().toISOString(),request.id);
        if(changed.changes)await adminAudit(tx,req.user!.sub,'document_declined','document_request',request.id,note);
        return changed;
    });
    if (!result.changes) return res.status(409).json({ error: 'This request has already been resolved.' });
    res.json({ id: request.id, status: 'declined' });
}));
export default router;
