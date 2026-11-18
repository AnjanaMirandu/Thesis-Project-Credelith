import {Queries} from './store';
import {createId} from './auth';

export class SharingError extends Error {constructor(public status:number,message:string){super(message)}}
export function sharingSelection(credential:any,body:any) {
  if(!credential)throw new SharingError(404,'Credential not found');
  if(Number(credential.revoked)===1 || credential.expires_at && (!Number.isFinite(Date.parse(credential.expires_at)) || Date.parse(credential.expires_at)<=Date.now()))throw new SharingError(409,'This credential is revoked or expired.');
  const full=JSON.parse(credential.payload_json),{attributes,expiresMinutes=15,singleUse=false,purpose='custom'}=body;
  if(!Array.isArray(attributes) || !attributes.length || attributes.length>Object.keys(full).length || new Set(attributes).size!==attributes.length || attributes.some(attribute=>typeof attribute!=='string' || !Object.prototype.hasOwnProperty.call(full,attribute)))throw new SharingError(400,'Select one or more existing credential attributes without duplicates.');
  if(!Number.isInteger(expiresMinutes) || expiresMinutes<1 || expiresMinutes>1440 || typeof singleUse!=='boolean')throw new SharingError(400,'Use an expiry between 1 and 1440 minutes and a valid single-use setting.');
  if(!['degree','enrolment','custom'].includes(purpose))throw new SharingError(400,'Choose a recognised sharing purpose.');
  const payload:Record<string,unknown>=Object.create(null);for(const key of [...attributes].sort())payload[key]=full[key];
  return {attributes:Object.keys(payload),payload,expiresMinutes,singleUse,purpose};
}
export async function createSharingLink(tx:Queries,credentialId:string,selection:ReturnType<typeof sharingSelection>) {
  const token=createId(),id=createId(),expiresAt=new Date(Date.now()+selection.expiresMinutes*60000).toISOString();
  await tx.prepare('INSERT INTO verification_requests (id,credential_id,token,payload_json,expires_at,single_use,used,purpose) VALUES (?,?,?,?,?,?,0,?)').run(id,credentialId,token,JSON.stringify(selection.payload),expiresAt,selection.singleUse?1:0,selection.purpose);
  for(const [key,value] of Object.entries(selection.payload))await tx.prepare('INSERT INTO disclosures (id,verification_request_id,attribute_name,attribute_value) VALUES (?,?,?,?)').run(createId(),id,key,typeof value==='object'?JSON.stringify(value):String(value));
  return {id,token,url:`/verify/${token}`,expiresAt};
}
