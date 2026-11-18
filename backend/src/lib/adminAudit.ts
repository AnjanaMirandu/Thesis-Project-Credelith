import {Queries} from './store';
import {createId} from './auth';
export async function adminAudit(tx:Queries,actor:string,action:string,targetType:string,targetId:string,note='') {
  await tx.prepare('INSERT INTO admin_audit (id,actor_id,action,target_type,target_id,note,created_at) VALUES (?,?,?,?,?,?,?)').run(createId(),actor,action,targetType,targetId,note,new Date().toISOString());
}
