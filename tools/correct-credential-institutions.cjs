// Correct only legacy placeholder university values with a fulfilled catalogue
// request as evidence. Dry-run unless --apply; no schema changes. Removal of an
// explicitly identified unlinked sample is a separate, owner-authorised option.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const configuration=require(path.join(root,'backend/node_modules/dotenv')).parse(fs.readFileSync(path.join(root,'backend/.env')));
const keyFile=path.join(root,'.thesis-review/local-keys.json');
const keys=fs.existsSync(keyFile)?JSON.parse(fs.readFileSync(keyFile,'utf8')):{};
process.env.DATABASE_URL=configuration.DATABASE_URL;
process.env.JWT_SECRET=keys.jwt||configuration.JWT_SECRET;
process.env.SD_JWT_SECRET=keys.sd||configuration.SD_JWT_SECRET;
process.env.CREDENTIAL_ISSUER=configuration.CREDENTIAL_ISSUER||'urn:ppdacv:thesis-demo';
const {Pool}=require(path.join(root,'backend/node_modules/pg'));
const {issueSdJwt,verifySdJwtToken}=require(path.join(root,'backend/dist/lib/sdjwt'));
const {academicUniversity}=require(path.join(root,'backend/dist/lib/credentialInstitution'));
const parsed=new URL(configuration.DATABASE_URL);
for(const key of ['sslmode','sslcert','sslkey','sslrootcert','sslnegotiation'])parsed.searchParams.delete(key);
const pool=new Pool({connectionString:parsed.toString(),ssl:{rejectUnauthorized:true},max:1,connectionTimeoutMillis:15000,statement_timeout:15000});
const applying=process.argv.includes('--apply');
const actorIndex=process.argv.indexOf('--actor-email');
const actorEmail=actorIndex>=0?process.argv[actorIndex+1]:null;
const removeIndex=process.argv.indexOf('--remove-legacy-credential');
const removeId=removeIndex>=0?process.argv[removeIndex+1]:null;
const query=`SELECT c.*,r.id AS request_id,r.catalogue_reference_json
 FROM credentials c JOIN credential_requests r ON r.credential_id=c.id
 WHERE c.payload_json::jsonb->>'university'='Vilnius Demo University'
 AND r.status='fulfilled' AND r.catalogue_reference_json IS NOT NULL
 ORDER BY c.id`;
(async()=>{
  const client=await pool.connect();
  try {
    if(applying)await client.query('BEGIN');
    const rows=(await client.query(query+(applying?' FOR UPDATE OF c,r':''))).rows;
    const obsolete=removeId?(await client.query('SELECT * FROM credentials WHERE id=$1'+(applying?' FOR UPDATE':''),[removeId])).rows[0]:null;
    if(obsolete){
      const payload=JSON.parse(obsolete.payload_json);
      const linked=(await client.query('SELECT id FROM credential_requests WHERE credential_id=$1',[removeId])).rows;
      if(payload.programme!=='Software Engineering' || payload.university!=='Vilnius Demo University' || linked.length)throw Error('Removal target is not the unlinked legacy sample');
    }
    const changes=[];
    for(const row of rows){
      const university=academicUniversity(row.catalogue_reference_json,null);
      if(!university)throw Error('Unverified university reference');
      const payload=JSON.parse(row.payload_json);
      const original=await verifySdJwtToken(row.sd_jwt_token);
      if(!original || original.university!==payload.university)throw Error('Existing signature does not match local signing configuration');
      const updated={...payload,university};
      const signed=await issueSdJwt(updated);
      const verified=await verifySdJwtToken(signed);
      if(!verified || verified.university!==university || verified.iss!==original.iss)throw Error('Corrected signature did not verify');
      changes.push({row,university,payload:JSON.stringify(updated),signed});
    }
    const summary=changes.map(change=>({credentialId:change.row.id,universityBefore:JSON.parse(change.row.payload_json).university,universityAfter:change.university,signatureVerified:true}));
    if(!applying){console.log(JSON.stringify({mode:'dry-run',changes:summary,legacySampleToRemove:obsolete?{id:obsolete.id,programme:'Software Engineering'}:null},null,2));return;}
    if(!actorEmail)throw Error('An administrator actor is required');
    const actor=(await client.query('SELECT id FROM users WHERE email=$1 AND role=$2',[actorEmail,'admin'])).rows[0];
    if(!actor)throw Error('Administrator actor not found');
    if(!changes.length&&!obsolete){await client.query('COMMIT');console.log(JSON.stringify({mode:'apply',updated:0,removedLegacySample:0}));return;}
    const ids=[...changes.map(change=>change.row.id),...(obsolete?[obsolete.id]:[])];
    const links=(await client.query('SELECT * FROM verification_requests WHERE credential_id=ANY($1::text[])',[ids])).rows;
    const disclosures=(await client.query('SELECT d.* FROM disclosures d JOIN verification_requests v ON v.id=d.verification_request_id WHERE v.credential_id=ANY($1::text[])',[ids])).rows;
    const history=(await client.query('SELECT * FROM sharing_history WHERE credential_id=ANY($1::text[])',[ids])).rows;
    const approvals=(await client.query('SELECT * FROM sharing_approvals WHERE credential_id=ANY($1::text[])',[ids])).rows;
    const revocations=(await client.query('SELECT * FROM revocations WHERE credential_id=ANY($1::text[])',[ids])).rows;
    const folder=path.join(root,'.thesis-review/institution-correction');fs.mkdirSync(folder,{recursive:true});
    const backup=path.join(folder,'before-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
    fs.writeFileSync(backup,JSON.stringify({credentials:[...rows,...(obsolete?[obsolete]:[])],sharingRequests:links,disclosures,history,approvals,revocations},null,2),{flag:'wx'});
    for(const change of changes){
      const result=await client.query('UPDATE credentials SET payload_json=$1,sd_jwt_token=$2 WHERE id=$3 AND payload_json=$4 AND sd_jwt_token=$5',[change.payload,change.signed,change.row.id,change.row.payload_json,change.row.sd_jwt_token]);
      if(result.rowCount!==1)throw Error('Credential changed concurrently');
      await client.query('INSERT INTO admin_audit (id,actor_id,action,target_type,target_id,note,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),actor.id,'credential_institution_corrected','credential',change.row.id,'Academic university corrected from legacy platform default to '+change.university+' using fulfilled request '+change.row.request_id+'. Original sharing selections retained.',new Date().toISOString()]);
    }
    let removedLinks=0;
    if(obsolete){
      await client.query('DELETE FROM disclosures WHERE verification_request_id IN (SELECT id FROM verification_requests WHERE credential_id=$1)',[obsolete.id]);
      await client.query('DELETE FROM sharing_history WHERE credential_id=$1',[obsolete.id]);
      await client.query('DELETE FROM sharing_approvals WHERE credential_id=$1',[obsolete.id]);
      removedLinks=(await client.query('DELETE FROM verification_requests WHERE credential_id=$1',[obsolete.id])).rowCount;
      await client.query('DELETE FROM revocations WHERE credential_id=$1',[obsolete.id]);
      const deleted=await client.query('DELETE FROM credentials WHERE id=$1',[obsolete.id]);
      if(deleted.rowCount!==1)throw Error('Legacy sample removal failed');
      await client.query('INSERT INTO admin_audit (id,actor_id,action,target_type,target_id,note,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),actor.id,'legacy_sample_removed','credential',obsolete.id,'Removed the unlinked legacy Software Engineering sample and its associated sharing data at the project owner\'s explicit request.',new Date().toISOString()]);
    }
    await client.query('COMMIT');
    console.log(JSON.stringify({mode:'apply',updated:changes.length,changes:summary,backupSaved:true,removedLegacySample:obsolete?1:0,removedLegacySharingLinks:removedLinks,originalSharingSelectionsRetained:links.filter(link=>link.credential_id!==obsolete?.id).length},null,2));
  }catch(error){if(applying)await client.query('ROLLBACK').catch(()=>{});throw error;}
  finally{client.release();}
})().catch(error=>{console.error('Institution correction failed:',error.code||error.name);process.exitCode=1;}).finally(()=>pool.end());
