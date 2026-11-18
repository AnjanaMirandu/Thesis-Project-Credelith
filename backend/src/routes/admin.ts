import express from 'express';
import { store as db, isUniqueViolation } from '../lib/store';
import { asyncRoute } from '../lib/asyncRoute';
import { createId, hashPassword } from '../lib/auth';
import { requireAuth, requireRole, AuthedRequest } from '../middleware/authMiddleware';
import {adminAudit} from '../lib/adminAudit';
import {linkStatus} from '../lib/sharing';
const router = express.Router();
router.use(requireAuth);
router.use(requireRole('admin'));
router.get('/institution', asyncRoute(async (_req, res) => {
    const institution = (await db.prepare('SELECT id, name FROM universities ORDER BY created_at LIMIT 1').get());
    if (!institution)
        return res.status(503).json({ error: 'No issuing institution is configured.' });
    return res.json(institution);
}));
router.post('/students', asyncRoute(async (req: AuthedRequest, res) => {
    const { password, name } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        return res.status(400).json({ error: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
        return res.status(400).json({ error: 'Use at least 8 characters (maximum 72 UTF-8 bytes) for the password.' });
    const id = createId();
    try {
        if ((await db.prepare('SELECT id FROM users WHERE email = ?').get(email)))
            return res.status(409).json({ error: 'This email is already registered.' });
        const passwordHash = await hashPassword(password);
        await db.transaction(async tx=>{
            await tx.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)').run(id, email, passwordHash, 'student');
            await adminAudit(tx,req.user!.sub,'student_created','student',id);
        });
        res.json({ id, email, name });
    }
    catch (e) {
        if (isUniqueViolation(e)) return res.status(409).json({ error: 'This email is already registered.' });
        res.status(500).json({ error: 'Failed to create student' });
    }
}));
router.get('/students', asyncRoute(async (req, res) => {
    const rows = (await db.prepare('SELECT id, email, role, created_at FROM users WHERE role = ? ORDER BY created_at DESC').all('student'));
    res.json(rows);
}));
router.get('/credentials', asyncRoute(async (req, res) => {
    const rows = (await db.prepare('SELECT * FROM credentials').all());
    res.json(rows);
}));
router.get('/sharing-links',asyncRoute(async(_req,res)=>{
    const rows=await db.prepare(`SELECT vr.*,c.user_id,c.revoked,c.expires_at AS credential_expires_at,u.email AS student_email,
      (SELECT COUNT(*) FROM sharing_history sh WHERE sh.verification_request_id=vr.id) AS access_count
      FROM verification_requests vr JOIN credentials c ON c.id=vr.credential_id JOIN users u ON u.id=c.user_id ORDER BY vr.created_at DESC,vr.rowid DESC`).all();
    res.json(await Promise.all(rows.map(async row=>({id:row.id,credential_id:row.credential_id,student_email:row.student_email,created_at:row.created_at,expires_at:row.expires_at,purpose:row.purpose,single_use:!!row.single_use,status:linkStatus(row,{revoked:row.revoked,expires_at:row.credential_expires_at}),access_count:Number(row.access_count),attributes:(await db.prepare('SELECT attribute_name FROM disclosures WHERE verification_request_id=? ORDER BY attribute_name').all(row.id)).map(attribute=>attribute.attribute_name)}))));
}));
router.post('/sharing-links/:id/cancel',asyncRoute(async(req:AuthedRequest,res)=>{
    const note=typeof req.body.note==='string'?req.body.note.trim():'';
    if(!note || note.length>1000)return res.status(400).json({error:'Provide a review message of up to 1000 characters.'});
    const result=await db.transaction(async tx=>{
        const row=await tx.prepare('SELECT id,cancelled_at FROM verification_requests WHERE id=?').get(req.params.id);
        if(!row)return null;
        const cancelledAt=row.cancelled_at||new Date().toISOString();
        const changed=await tx.prepare('UPDATE verification_requests SET cancelled_at=? WHERE id=? AND cancelled_at IS NULL').run(cancelledAt,row.id);
        if(changed.changes)await adminAudit(tx,req.user!.sub,'link_cancelled','sharing_link',row.id,note);
        return {id:row.id,cancelledAt};
    });
    if(!result)return res.status(404).json({error:'Sharing link not found.'});res.json(result);
}));
router.get('/audit',asyncRoute(async(_req,res)=>{
    res.json(await db.prepare(`SELECT a.*,u.email AS actor_email FROM admin_audit a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id DESC LIMIT 250`).all());
}));
export default router;
