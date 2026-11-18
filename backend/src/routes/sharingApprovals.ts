import express from 'express';
import {store as db,databaseKind} from '../lib/store';
import {asyncRoute} from '../lib/asyncRoute';
import {createId} from '../lib/auth';
import {requireAuth,requireRole,AuthedRequest} from '../middleware/authMiddleware';
import {createSharingLink,sharingSelection,SharingError} from '../lib/linkCreation';
import {adminAudit} from '../lib/adminAudit';
import {linkStatus} from '../lib/sharing';
const router=express.Router();router.use(requireAuth);
const lock=()=>databaseKind()==='postgres'?' FOR UPDATE':'';
async function list(userId?:string) {
  const rows=await db.prepare(`SELECT a.*,u.email AS student_email,vr.token,vr.expires_at,vr.cancelled_at,vr.used,c.revoked,c.expires_at AS credential_expires_at
    FROM sharing_approvals a JOIN users u ON u.id=a.user_id LEFT JOIN verification_requests vr ON vr.id=a.verification_request_id LEFT JOIN credentials c ON c.id=a.credential_id
    ${userId?'WHERE a.user_id = ?':''} ORDER BY CASE a.status WHEN 'pending' THEN 0 ELSE 1 END,a.created_at DESC,a.id DESC`).all(...(userId?[userId]:[]));
  return rows.map(row=>{
    const payload=JSON.parse(row.payload_json);
    return {id:row.id,user_id:row.user_id,student_email:row.student_email,credential_id:row.credential_id,status:row.status,request_note:row.request_note,admin_note:row.admin_note,created_at:row.created_at,reviewed_at:row.reviewed_at,
      expires_minutes:row.expires_minutes,single_use:!!row.single_use,purpose:row.purpose,verification_request_id:row.verification_request_id,
      attributes:JSON.parse(row.attributes_json).map((key:string)=>({attribute_name:key,attribute_value:typeof payload[key]==='object'?JSON.stringify(payload[key]):String(payload[key])})),
      url:row.status==='approved'&&row.token?`/verify/${row.token}`:null,expires_at:row.expires_at,
      link_status:row.token?linkStatus(row,{revoked:row.revoked,expires_at:row.credential_expires_at}):null};
  });
}
router.get('/mine',requireRole('student'),asyncRoute(async(req:AuthedRequest,res)=>{res.json(await list(req.user!.sub))}));
router.get('/admin',requireRole('admin'),asyncRoute(async(_req,res)=>{res.json(await list())}));
router.post('/',requireRole('student'),asyncRoute(async(req:AuthedRequest,res)=>{
  const credential=await db.prepare('SELECT * FROM credentials WHERE id = ?').get(req.body.credentialId);
  if(!credential)throw new SharingError(404,'Credential not found');
  if(credential.user_id!==req.user!.sub)throw new SharingError(403,'Not owner');
  const selection=sharingSelection(credential,req.body),note=typeof req.body.note==='string'?req.body.note.trim():'';
  if(note.length>1000)throw new SharingError(400,'Keep the review message within 1000 characters.');
  const key=JSON.stringify([credential.id,selection.attributes,selection.expiresMinutes,selection.singleUse,selection.purpose]);
  const id=await db.transaction(async tx=>{
    await tx.prepare(`SELECT id FROM users WHERE id = ?${lock()}`).get(req.user!.sub);
    if(await tx.prepare("SELECT id FROM sharing_approvals WHERE user_id = ? AND request_key = ? AND status='pending'").get(req.user!.sub,key))throw new SharingError(409,'This sharing selection is already awaiting administrator approval.');
    const created=createId();await tx.prepare('INSERT INTO sharing_approvals (id,user_id,credential_id,attributes_json,payload_json,request_key,expires_minutes,single_use,purpose,request_note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(created,req.user!.sub,credential.id,JSON.stringify(selection.attributes),JSON.stringify(selection.payload),key,selection.expiresMinutes,selection.singleUse?1:0,selection.purpose,note,new Date().toISOString());return created;
  });
  res.status(201).json({id,status:'pending'});
}));
router.post('/:id/approve',requireRole('admin'),asyncRoute(async(req:AuthedRequest,res)=>{
  if(['attributes','credentialId','expiresMinutes','singleUse','purpose','payload'].some(key=>Object.prototype.hasOwnProperty.call(req.body,key)))throw new SharingError(400,'Approve the student selection unchanged. Ask for a new request to change its details.');
  const note=typeof req.body.note==='string'?req.body.note.trim():'';if(note.length>1000)throw new SharingError(400,'Keep the review message within 1000 characters.');
  const link=await db.transaction(async tx=>{
    const request=await tx.prepare(`SELECT * FROM sharing_approvals WHERE id = ?${lock()}`).get(req.params.id);
    if(!request)throw new SharingError(404,'Sharing approval request not found.');
    if(request.status!=='pending')throw new SharingError(409,'This sharing request has already been resolved.');
    const credential=await tx.prepare(`SELECT * FROM credentials WHERE id = ?${lock()}`).get(request.credential_id);
    if(credential?.user_id!==request.user_id)throw new SharingError(409,'The credential owner no longer matches this request.');
    const selection=sharingSelection(credential,{attributes:JSON.parse(request.attributes_json),expiresMinutes:request.expires_minutes,singleUse:!!request.single_use,purpose:request.purpose});
    if(JSON.stringify(selection.payload)!==request.payload_json)throw new SharingError(409,'The selected record has changed. Ask the student to submit a new sharing request.');
    const created=await createSharingLink(tx,request.credential_id,selection);
    await tx.prepare("UPDATE sharing_approvals SET status='approved',admin_note=?,reviewed_by=?,reviewed_at=?,verification_request_id=? WHERE id=? AND status='pending'").run(note,req.user!.sub,new Date().toISOString(),created.id,request.id);
    await adminAudit(tx,req.user!.sub,'sharing_approved','sharing_approval',request.id,note);return created;
  });
  res.json(link);
}));
router.post('/:id/decline',requireRole('admin'),asyncRoute(async(req:AuthedRequest,res)=>{
  const note=typeof req.body.note==='string'?req.body.note.trim():'';if(!note || note.length>1000)throw new SharingError(400,'Provide a review message of up to 1000 characters.');
  await db.transaction(async tx=>{
    const changed=await tx.prepare("UPDATE sharing_approvals SET status='declined',admin_note=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='pending'").run(note,req.user!.sub,new Date().toISOString(),req.params.id);
    if(!changed.changes)throw new SharingError(409,'This sharing request has already been resolved.');
    await adminAudit(tx,req.user!.sub,'sharing_declined','sharing_approval',req.params.id,note);
  });res.json({id:req.params.id,status:'declined'});
}));
router.post('/:id/cancel',requireRole('student'),asyncRoute(async(req:AuthedRequest,res)=>{
  const changed=await db.prepare("UPDATE sharing_approvals SET status='cancelled',reviewed_at=? WHERE id=? AND user_id=? AND status='pending'").run(new Date().toISOString(),req.params.id,req.user!.sub);
  if(!changed.changes)throw new SharingError(409,'This sharing request is unavailable or has already been resolved.');
  res.json({id:req.params.id,status:'cancelled'});
}));
router.use((error:any,_req:express.Request,res:express.Response,next:express.NextFunction)=>{if(error instanceof SharingError)return res.status(error.status).json({error:error.message});next(error)});
export default router;
