const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('catalogue-assisted document requests use trusted reference data',async suite=>{
  process.env.DATABASE_URL=''; // Keep fixtures isolated from cloud configuration.
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ppdacv-catalogue-request-'));
  process.env.DB_FILE=path.join(directory,'catalogue-requests.sqlite3');
  process.env.JWT_SECRET='isolated-catalogue-request-secret';
  const source=path.resolve(__dirname,'../../frontend/public/reference/education-catalogue.json');
  process.env.CATALOGUE_FILE=source;
  const catalogue=JSON.parse(fs.readFileSync(source,'utf8'));
  const programme=catalogue.programmes.find(row=>row.code==='6121BX006');
  const SQL=await require('sql.js')({wasmBinary:fs.readFileSync(path.join(__dirname,'../node_modules/sql.js/dist/sql-wasm.wasm'))});
  const legacy=new SQL.Database();
  legacy.run(`CREATE TABLE credential_requests (id TEXT PRIMARY KEY,user_id TEXT NOT NULL,request_type TEXT NOT NULL,full_name TEXT NOT NULL,student_number TEXT NOT NULL DEFAULT '',programme TEXT NOT NULL,message TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending',admin_note TEXT,reviewer_id TEXT,credential_id TEXT,created_at DATETIME DEFAULT CURRENT_TIMESTAMP,resolved_at DATETIME)`);
  legacy.run(`INSERT INTO credential_requests (id,user_id,request_type,full_name,programme,status) VALUES ('legacy-document-request','legacy-owner','enrolment','Legacy student','Legacy programme','cancelled')`);
  legacy.run(`CREATE UNIQUE INDEX one_pending_credential_request ON credential_requests(user_id,request_type) WHERE status='pending'`);
  fs.writeFileSync(process.env.DB_FILE,Buffer.from(legacy.export()));legacy.close();
  const {initDb,db}=require('../dist/lib/db');await initDb();
  const {app}=require('../dist/index');const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  async function call(route,token,body){const response=await fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()}}
  async function cancel(id){assert.equal((await call(`/api/requests/${id}/cancel`,student,{})).status,200)}
  let student,admin,userId;
  const form={requestType:'degree',fullName:'Catalogue Request Student',programme:'Client-provided wrong programme',message:'Please check my academic records.'};
  try {
    await call('/api/auth/register',null,{email:'catalogue-requester@fixture.test',password:'CatalogueFixture!2026'});
    student=(await call('/api/auth/login',null,{email:'catalogue-requester@fixture.test',password:'CatalogueFixture!2026'})).body.token;
    admin=(await call('/api/auth/login',null,{email:'admin@northbridge.edu',password:'NorthbridgeAdmin!2026'})).body.token;
    userId=(await call('/api/student/me',student)).body.id;
    await suite.test('existing document requests survive the additive reference-column migration',()=>{
      const row=db.prepare('SELECT * FROM credential_requests WHERE id = ?').get('legacy-document-request');
      assert.equal(row.programme,'Legacy programme');assert.equal(row.status,'cancelled');assert.equal(row.catalogue_reference_json,null);
      assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='one_pending_credential_request'").get(),undefined);
    });
    await suite.test('server resolves the exact programme, award and faculty and ignores forged client suggestions',async()=>{
      const created=await call('/api/requests',student,{...form,catalogueSelection:{institutionCode:'211950810',programmeCode:programme.code,faculty:'Wrong faculty',eqf:8,award:'Doctorate'}});assert.equal(created.status,201);
      const request=(await call('/api/requests',student)).body.requests.find(row=>row.id===created.body.id);
      assert.equal(request.programme,programme.nameLt);assert.equal(request.catalogue_reference.programme.code,programme.code);
      assert.equal(request.catalogue_reference.programme.faculty,'Faculty of Mathematics and Informatics');assert.equal(request.catalogue_reference.programme.eqf,6);
      assert.equal(request.catalogue_reference.programme.award,programme.award);assert.equal(request.catalogue_reference.retrievedOn,catalogue.metadata.retrievedOn);
      assert.equal(request.catalogue_reference.relation,'institution-programme');assert.equal(request.catalogue_reference_json,undefined);
      assert.deepEqual((await call('/api/student/credentials',student)).body,[]);
      await cancel(created.body.id);
    });
    await suite.test('same-titled programmes at different universities and levels can have separate requests',async()=>{
      const programmes=catalogue.programmes.filter(p=>catalogue.institutions.some(i=>i.code===p.institutionCode&&i.group==='university'));
      const first=programmes.find(p=>programmes.some(q=>q.nameLt===p.nameLt&&q.institutionCode!==p.institutionCode));
      assert.ok(first,'Catalogue contains a same-titled programme at different universities');
      const second=programmes.find(p=>p.nameLt===first.nameLt&&p.institutionCode!==first.institutionCode);
      const pair=[first,second];
      const results=[];
      for(const p of pair){
        const result=await call('/api/requests',student,{...form,catalogueSelection:{institutionCode:p.institutionCode,programmeCode:p.code}});
        assert.equal(result.status,201);results.push(result);
      }
      assert.equal((await call('/api/requests',student,{...form,fullName:'Changed name',message:'Changed note',catalogueSelection:{institutionCode:first.institutionCode,programmeCode:first.code}})).status,409);
      for(const row of results)await cancel(row.body.id);
      const levelFirst=programmes.find(p=>programmes.some(q=>q.institutionCode===p.institutionCode&&q.nameLt===p.nameLt&&q.eqf!==p.eqf&&q.code!==p.code));
      assert.ok(levelFirst,'Catalogue contains the same title at different levels');
      const levelSecond=programmes.find(q=>q.institutionCode===levelFirst.institutionCode&&q.nameLt===levelFirst.nameLt&&q.eqf!==levelFirst.eqf&&q.code!==levelFirst.code);
      for(const p of [levelFirst,levelSecond]){
        const result=await call('/api/requests',student,{...form,catalogueSelection:{institutionCode:p.institutionCode,programmeCode:p.code}});
        assert.equal(result.status,201);results.push(result);
      }
      await initDb();
      for(const row of results.slice(2))await cancel(row.body.id);
    });
    await suite.test('cross-institution programmes, unknown codes and incorporated institutions are rejected',async()=>{
      const invalid=[{institutionCode:'111950581',programmeCode:programme.code},{institutionCode:'211950810',programmeCode:'unknown-programme'},{institutionCode:'unknown-institution',programmeCode:programme.code},{institutionCode:'111967716',programmeCode:programme.code},[],{institutionCode:{code:'211950810'}}];
      const before=db.prepare('SELECT COUNT(*) AS total FROM credential_requests').get().total;
      for(const catalogueSelection of invalid)assert.equal((await call('/api/requests',student,{...form,catalogueSelection})).status,400);
      assert.equal(db.prepare('SELECT COUNT(*) AS total FROM credential_requests').get().total,before);
    });
    await suite.test('removed colleges and schools cannot be selected through stale links or API requests',async()=>{
      for(const institutionCode of ['111965131','111968241','removed-school']) {
        assert.equal((await call('/api/requests',student,{...form,catalogueSelection:{institutionCode,programmeCode:'6531BX028'}})).status,400);
      }
    });
    await suite.test('manual programmes remain available when the catalogue is missing',async()=>{
      process.env.CATALOGUE_FILE=path.join(directory,'missing-catalogue.json');
      assert.equal((await call('/api/requests',student,{...form,catalogueSelection:{institutionCode:'211950810',programmeCode:programme.code}})).status,503);
      const manual=await call('/api/requests',student,{...form,programme:'Programme supplied by student'});assert.equal(manual.status,201);
      const stored=(await call('/api/requests',student)).body.requests.find(row=>row.id===manual.body.id);assert.equal(stored.catalogue_reference,null);assert.equal(stored.programme,'Programme supplied by student');
      await cancel(manual.body.id);process.env.CATALOGUE_FILE=source;
      const institutionOnly=await call('/api/requests',student,{...form,programme:'Not listed in the catalogue',catalogueSelection:{institutionCode:'211950810'}});assert.equal(institutionOnly.status,201);
      const reference=(await call('/api/requests',student)).body.requests.find(row=>row.id===institutionOnly.body.id).catalogue_reference;assert.equal(reference.relation,'institution-only');assert.equal(reference.programme,null);
      await cancel(institutionOnly.body.id);
    });
    await suite.test('manual issuance rejects missing and placeholder universities without saving a credential',async()=>{
      const before=db.prepare('SELECT COUNT(*) AS total FROM credentials').get().total;
      for(const institutionName of [undefined,'','Vilnius Demo University','Northbridge University']){
        const response=await call('/api/issue/credential',admin,{userId,institutionName,payload:{fullName:'Reviewed Student',programme:'Computing',degree:'Bachelor of Computing',university:'Vilnius University'}});
        assert.equal(response.status,400);
      }
      assert.equal(db.prepare('SELECT COUNT(*) AS total FROM credentials').get().total,before);
    });
    await suite.test('review uses the referenced university while preserving the configured platform issuer',async()=>{
      const created=await call('/api/requests',student,{...form,catalogueSelection:{institutionCode:'211950810',programmeCode:programme.code}});assert.equal(created.status,201);
      const queued=(await call('/api/requests',admin)).body.requests.find(row=>row.id===created.body.id);assert.equal(queued.catalogue_reference.institution.code,'211950810');
      const recordBefore=JSON.stringify(queued.catalogue_reference);
      const reviewed=await call('/api/issue/credential',admin,{userId,requestId:created.body.id,payload:{fullName:'Reviewed Student',programme:queued.programme,degree:programme.award,qualificationLevel:`EQF ${programme.eqf}`,university:'Untrusted automatic issuer'}});assert.equal(reviewed.status,200);
      const credential=(await call('/api/student/credentials',student)).body.find(row=>row.id===reviewed.body.id);
      assert.equal(JSON.parse(credential.payload_json).university,queued.catalogue_reference.institution.alias);
      assert.equal(credential.university_id,db.prepare('SELECT id FROM universities ORDER BY created_at LIMIT 1').get().id);
      const {verifySdJwtToken}=require('../dist/lib/sdjwt');
      const signed=await verifySdJwtToken(credential.sd_jwt_token);
      assert.equal(signed.university,queued.catalogue_reference.institution.alias);
      assert.equal(signed.iss,'urn:ppdacv:thesis-demo');
      const link=await call('/api/verification/create',student,{credentialId:credential.id,attributes:['university']});
      assert.equal(link.status,200);
      const publicView=await call('/api/public'+link.body.url);
      assert.deepEqual(publicView.body.disclosures,[{attribute_name:'university',attribute_value:queued.catalogue_reference.institution.alias}]);
      await initDb();const persisted=(await call('/api/requests',student)).body.requests.find(row=>row.id===created.body.id);assert.equal(JSON.stringify(persisted.catalogue_reference),recordBefore);assert.equal(persisted.status,'fulfilled');
    });
  } finally {await new Promise(resolve=>server.close(resolve));fs.unlinkSync(process.env.DB_FILE);fs.rmdirSync(directory)}
});
