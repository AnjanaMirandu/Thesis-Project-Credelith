const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('student request to reviewed issuance lifecycle',async suite=>{
  process.env.DATABASE_URL=''; // Keep fixtures isolated from cloud configuration.
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ppdacv-requests-'));
  process.env.DB_FILE=path.join(directory,'requests.sqlite3');
  process.env.JWT_SECRET='isolated-document-request-test-secret';
  process.env.SD_JWT_SECRET='isolated-document-issuance-secret';
  const {initDb,db}=require('../dist/lib/db');await initDb();
  const {app}=require('../dist/index');const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  async function call(route,token,body){const response=await fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()}}
  async function login(email,password){return (await call('/api/auth/login',null,{email,password})).body.token}
  let admin,student,other,userId,pending;
  const form={requestType:'enrolment',fullName:'Request Test Student',programme:'Computing',studentNumber:'PRIVATE-REQUEST-ID',message:'Enrolment confirmation for an application.'};
  const enrolment={fullName:'Reviewed Student',programme:'Computing',status:'Active',studyYear:1,documentType:'enrolment',documentTitle:'Enrolment confirmation'};
  try {
    await suite.test('new student accounts start empty and can request, but cannot issue, documents',async()=>{
      admin=await login('admin@northbridge.edu','NorthbridgeAdmin!2026');assert.ok(admin);
      for(const email of ['requester@fixture.test','other-requester@fixture.test'])assert.equal((await call('/api/auth/register',null,{email,password:'RequestFixture!2026'})).status,200);
      student=await login('requester@fixture.test','RequestFixture!2026');other=await login('other-requester@fixture.test','RequestFixture!2026');
      userId=(await call('/api/student/me',student)).body.id;
      assert.deepEqual((await call('/api/student/credentials',student)).body,[]);
      assert.equal((await call('/api/requests')).status,401);
      assert.equal((await call('/api/requests',admin,form)).status,403);
      assert.equal((await call('/api/issue/credential',student,{userId,payload:enrolment})).status,403);
      const state=await call('/api/requests',student);assert.equal(state.status,200);assert.deepEqual(state.body.requests,[]);assert.ok(state.body.issuer.name);
    });
    await suite.test('request input is bounded and duplicate pending requests do not create credentials',async()=>{
      for(const values of [{requestType:'doctorate'},{fullName:''},{programme:''},{message:'x'.repeat(2001)}])assert.equal((await call('/api/requests',student,{...form,...values})).status,400);
      const created=await call('/api/requests',student,{...form,userId:'someone-else',status:'fulfilled'});assert.equal(created.status,201);pending=created.body.id;
      assert.equal((await call('/api/requests',student,form)).status,409);
      assert.deepEqual((await call('/api/student/credentials',student)).body,[]);
      const record=db.prepare('SELECT * FROM credential_requests WHERE id = ?').get(pending);assert.equal(record.user_id,userId);assert.equal(record.status,'pending');
      assert.equal(record.credential_id,null);
    });
    await suite.test('several programmes can remain pending while normalised and concurrent duplicates are blocked',async()=>{
      assert.equal((await call('/api/requests',student,{...form,programme:'  COMPUTING  ',studentNumber:'Different ID',message:'Different note'})).status,409);
      const otherProgramme=await call('/api/requests',student,{...form,programme:'Mathematics'});
      assert.equal(otherProgramme.status,201);
      const identical=await Promise.all([1,2].map(()=>call('/api/requests',student,{...form,programme:'Physics'})));
      assert.deepEqual(identical.map(row=>row.status).sort(),[201,409]);
      const different=await Promise.all(['Biology','Chemistry'].map(programme=>call('/api/requests',student,{...form,programme})));
      assert.deepEqual(different.map(row=>row.status),[201,201]);
      const ids=[otherProgramme,...identical.filter(row=>row.status===201),...different].map(row=>row.body.id);
      await initDb(); // A restart with several same-type pending requests must remain safe.
      const state=(await call('/api/requests',student)).body.requests;
      assert.equal(state.filter(row=>row.status==='pending').length,5);
      assert.ok(state.some(row=>row.id===pending));
      for(const id of ids)assert.equal((await call(`/api/requests/${id}/cancel`,student,{})).status,200);
      const replacement=await call('/api/requests',student,{...form,programme:'Mathematics'});
      assert.equal(replacement.status,201);
      assert.equal((await call(`/api/requests/${replacement.body.id}/cancel`,student,{})).status,200);
    });
    await suite.test('students see only their own requests and cannot review another request',async()=>{
      assert.deepEqual((await call('/api/requests',other)).body.requests,[]);
      assert.equal((await call(`/api/requests/${pending}/cancel`,other,{})).status,404);
      assert.equal((await call(`/api/requests/${pending}/decline`,student,{note:'Unauthorised review'})).status,403);
      const queue=(await call('/api/requests',admin)).body.requests;assert.equal(queue.find(row=>row.id===pending).student_email,'requester@fixture.test');
      assert.equal(JSON.stringify(queue).includes('password_hash'),false);
    });
    await suite.test('review creates one enrolment document for its owner without inventing an awarded degree',async()=>{
      const otherId=(await call('/api/student/me',other)).body.id;
      assert.equal((await call('/api/issue/credential',admin,{userId:otherId,requestId:pending,payload:enrolment})).status,400);
      assert.equal((await call('/api/issue/credential',admin,{userId,requestId:pending,payload:{...enrolment,degree:'Invented doctorate'}})).status,400);
      assert.equal((await call('/api/issue/credential',admin,{userId,requestId:pending,payload:{}})).status,400);
      const result=await call('/api/issue/credential',admin,{userId,requestId:pending,institutionName:'Vilnius University',payload:{...enrolment,university:'Untrusted catalogue institution'}});assert.equal(result.status,200);
      const repeated=await call('/api/issue/credential',admin,{userId,requestId:pending,payload:enrolment});assert.equal(repeated.status,409);
      const state=(await call('/api/requests',student)).body.requests.find(row=>row.id===pending);assert.equal(state.status,'fulfilled');assert.equal(state.credential_id,result.body.id);assert.ok(state.resolved_at);
      const credentials=(await call('/api/student/credentials',student)).body;assert.equal(credentials.length,1);
      const payload=JSON.parse(credentials[0].payload_json);assert.equal(payload.degree,undefined);assert.equal(payload.documentType,'enrolment');assert.equal(payload.university,'Vilnius University');assert.equal(payload.fullName,'Reviewed Student');
      assert.deepEqual((await call('/api/student/credentials',other)).body,[]);
      const shared=await call('/api/verification/create',student,{credentialId:result.body.id,attributes:['programme','status'],purpose:'enrolment',singleUse:true});assert.equal(shared.status,200);
      const verified=await call('/api/public'+shared.body.url);assert.equal(verified.body.valid,true);assert.deepEqual(verified.body.disclosures.map(row=>row.attribute_name).sort(),['programme','status']);assert.equal(JSON.stringify(verified.body).includes('Reviewed Student'),false);
    });
    await suite.test('students can cancel; administrators decline with a required response and no credential',async()=>{
      const degree=(await call('/api/requests',student,{...form,requestType:'degree'})).body.id;
      assert.equal((await call(`/api/requests/${degree}/decline`,admin,{})).status,400);
      assert.equal((await call(`/api/requests/${degree}/decline`,admin,{note:'Please correct the programme name.'})).status,200);
      const response=(await call('/api/requests',student)).body.requests.find(row=>row.id===degree);assert.equal(response.status,'declined');assert.equal(response.admin_note,'Please correct the programme name.');assert.equal(response.credential_id,null);
      const replacement=(await call('/api/requests',student,{...form,requestType:'degree'})).body.id;
      assert.equal((await call(`/api/requests/${replacement}/cancel`,student,{})).status,200);
      assert.equal((await call('/api/issue/credential',admin,{userId,requestId:replacement,payload:{fullName:'Student',programme:'Computing',degree:'Bachelor of Computing'}})).status,409);
      assert.equal((await call(`/api/requests/${replacement}/decline`,admin,{note:'Late decision'})).status,409);
      assert.equal((await call('/api/student/credentials',student)).body.length,1);
    });
    await suite.test('simultaneous reviews cannot issue duplicate documents for one request',async()=>{
      const id=(await call('/api/requests',student,{...form,requestType:'degree'})).body.id;
      const body={userId,requestId:id,institutionName:'Vilnius University',payload:{fullName:'Verified Student',programme:'Computing',degree:'Bachelor of Computing',qualificationLevel:'EQF 6'}};
      const results=await Promise.all([call('/api/issue/credential',admin,body),call('/api/issue/credential',admin,body)]);
      assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
      assert.equal((await call('/api/student/credentials',student)).body.length,2);
    });
    await suite.test('transactions roll back partial changes; migration preserves credentials, passwords and resolved requests',async()=>{
      const hash=db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId).password_hash;
      assert.throws(()=>db.transaction(()=>{db.prepare('INSERT INTO universities (id,name) VALUES (?,?)').run('rollback-marker','Must not persist');throw new Error('Rollback fixture')}));
      assert.equal(db.prepare('SELECT id FROM universities WHERE id = ?').get('rollback-marker'),undefined);
      await initDb();assert.equal(db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId).password_hash,hash);
      assert.equal(db.prepare('SELECT status FROM credential_requests WHERE id = ?').get(pending).status,'fulfilled');
      assert.equal((await call('/api/student/credentials',student)).body.length,2);
      const SQL=await require('sql.js')({wasmBinary:fs.readFileSync(path.join(__dirname,'../node_modules/sql.js/dist/sql-wasm.wasm'))});
      const disk=new SQL.Database(fs.readFileSync(process.env.DB_FILE));assert.equal(disk.exec("SELECT id FROM universities WHERE id = 'rollback-marker'").length,0);disk.close();
    });
  } finally {await new Promise(resolve=>server.close(resolve));fs.unlinkSync(process.env.DB_FILE);fs.rmdirSync(directory)}
});
