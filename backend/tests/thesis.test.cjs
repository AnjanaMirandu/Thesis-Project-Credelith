const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

test('standalone thesis credential lifecycle and privacy controls', async t => {
  process.env.DATABASE_URL = ''; // Never connect tests to a configured cloud database.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ppdacv-test-'));
  process.env.DB_FILE = path.join(directory, 'test.sqlite3');
  process.env.JWT_SECRET = 'isolated-thesis-api-test-secret-not-for-deployment';
  const SQL = await require('sql.js')({wasmBinary:fs.readFileSync(path.join(__dirname,'../node_modules/sql.js/dist/sql-wasm.wasm'))});
  const legacy = new SQL.Database();
  legacy.run(`CREATE TABLE verification_requests (id TEXT PRIMARY KEY, credential_id TEXT NOT NULL, token TEXT NOT NULL, payload_json TEXT NOT NULL, expires_at DATETIME NOT NULL, single_use INTEGER DEFAULT 0, used INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  legacy.run(`INSERT INTO verification_requests (id,credential_id,token,payload_json,expires_at) VALUES ('legacy-request','legacy-credential','legacy-token','{"degree":"Legacy record"}','2099-01-01T00:00:00Z')`);
  fs.writeFileSync(process.env.DB_FILE,Buffer.from(legacy.export())); legacy.close();
  const { initDb, db } = require('../dist/lib/db');
  await initDb();
  const { app } = require('../dist/index');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (route, { token, body } = {}) => {
    const response = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer '+token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    assert.match(response.headers.get('content-type'), /application\/json/);
    return { status: response.status, body: await response.json() };
  };
  let admin, student, credential;
  try {
    await t.test('existing sharing requests are preserved by the additive database migration', async () => {
      const columns=db.prepare('PRAGMA table_info(verification_requests)').all().map(column=>column.name);
      assert.ok(columns.includes('cancelled_at') && columns.includes('purpose'));
      const row=db.prepare('SELECT * FROM verification_requests WHERE id = ?').get('legacy-request');
      assert.equal(row.token,'legacy-token');
      assert.equal(row.payload_json,'{"degree":"Legacy record"}');
      assert.equal(row.cancelled_at,null);
      assert.equal(row.purpose,'custom');
      await initDb();
      assert.equal(db.prepare('SELECT COUNT(*) AS total FROM verification_requests WHERE id = ?').get('legacy-request').total,1);
    });
    await t.test('testing accounts sign in; registration cannot grant administrator rights', async () => {
      admin = (await request('/api/auth/login', { body: { email:'admin@northbridge.edu',password:'NorthbridgeAdmin!2026' } })).body.token;
      student = (await request('/api/auth/login', { body: { email:'student@northbridge.edu',password:'NorthbridgeStudent!2026' } })).body.token;
      assert.ok(admin && student);
      assert.equal((await request('/api/auth/register', { body: { email:'bad@fixture.test',password:'FixturePass!123',role:'admin' } })).status,403);
      assert.equal((await request('/api/admin/students', { token:student })).status,403);
      const me = await request('/api/student/me', { token:student });
      assert.equal(me.body.role,'student');
      assert.equal(me.body.password_hash,undefined);
    });
    await t.test('student and administrator sign-in portals reject the other role without issuing a token',async()=>{
      const accounts=[{email:'admin@northbridge.edu',password:'NorthbridgeAdmin!2026',portal:'admin'},{email:'student@northbridge.edu',password:'NorthbridgeStudent!2026',portal:'student'}];
      for(const account of accounts){
        const accepted=await request('/api/auth/login',{body:account});assert.equal(accepted.status,200);assert.ok(accepted.body.token);
        const wrongPortal=await request('/api/auth/login',{body:{...account,portal:account.portal==='admin'?'student':'admin'}});assert.equal(wrongPortal.status,403);assert.equal(wrongPortal.body.token,undefined);assert.match(wrongPortal.body.error,/sign-in page for this account/);
      }
      assert.equal((await request('/api/auth/login',{body:{...accounts[0],portal:'owner'}})).status,400);
      const wrongPassword=await request('/api/auth/login',{body:{...accounts[0],portal:'student',password:'WrongFixturePassword'}});assert.equal(wrongPassword.status,401);assert.equal(wrongPassword.body.error,'Invalid credentials');
    });
    await t.test('issuance uses the administrator-confirmed university and preserves the platform issuer', async () => {
      const me = await request('/api/student/me',{token:student});
      const issued = await request('/api/issue/credential',{token:admin,body:{userId:me.body.id,institutionName:'Vilnius University',payload:{fullName:'Thesis Test Student',degree:'Bachelor of Science',programme:'Software Engineering',studentId:'TEST-01',university:'Untrusted supplied issuer'}}});
      assert.equal(issued.status,200);
      assert.ok(issued.body.sd_jwt_token);
      const { verifySdJwtToken } = require('../dist/lib/sdjwt');
      const verified = await verifySdJwtToken(issued.body.sd_jwt_token);
      assert.equal(verified?.fullName,'Thesis Test Student');
      assert.equal(verified?.iss,'urn:ppdacv:thesis-demo');
      const parts = issued.body.sd_jwt_token.split('.');
      const changed = JSON.parse(Buffer.from(parts[1],'base64url'));
      changed.iss='urn:untrusted:issuer';
      parts[1]=Buffer.from(JSON.stringify(changed)).toString('base64url');
      assert.equal(await verifySdJwtToken(parts.join('.')),null);
      credential=issued.body.id;
      const record=db.prepare('SELECT * FROM credentials WHERE id = ?').get(credential);
      assert.ok(record.university_id);
      assert.equal(JSON.parse(record.payload_json).university,'Vilnius University');
      assert.equal(verified.university,'Vilnius University');
    });
    await t.test('public verification discloses only the chosen field and records its exact name', async () => {
      const created=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree'],expiresMinutes:15}});
      assert.equal(created.status,200);
      const verified=await request('/api/public'+created.body.url);
      assert.equal(verified.status,200);
      assert.equal(verified.body.valid,true);
      assert.equal(verified.body.verificationScope,'platform-record');
      assert.deepEqual(verified.body.disclosures,[{attribute_name:'degree',attribute_value:'Bachelor of Science'}]);
      assert.equal(JSON.stringify(verified.body).includes('TEST-01'),false);
      const history=await request('/api/history/me',{token:student});
      assert.deepEqual(history.body[0].attributes,['degree']);
    });
    await t.test('invalid selections, unbounded lifetimes and non-owners are rejected', async () => {
      for(const attributes of [[],['missing'],['degree','degree']]) assert.equal((await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes}})).status,400);
      assert.equal((await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree'],expiresMinutes:999999}})).status,400);
      assert.equal((await request('/api/verification/create',{token:admin,body:{credentialId:credential,attributes:['degree']}})).status,403);
    });
    await t.test('single-use and expired links stop returning disclosures', async () => {
      const single=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree'],singleUse:true}});
      const attempts=await Promise.all([1,2].map(()=>request('/api/public'+single.body.url)));
      assert.deepEqual(attempts.map(result=>result.status).sort(),[200,410]);
      const expired=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree']}});
      db.prepare('UPDATE verification_requests SET expires_at = ? WHERE token = ?').run('2000-01-01T00:00:00Z',expired.body.token);
      assert.equal((await request('/api/public'+expired.body.url)).status,410);
    });
    await t.test('owner receipts retain the exact selection; cancelling one link preserves other links and history', async () => {
      assert.equal((await request('/api/verification/mine')).status,401);
      const cancelled=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree'],purpose:'degree'}});
      const survivor=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['programme'],purpose:'custom'}});
      assert.equal(cancelled.status,200);
      assert.ok(cancelled.body.id);
      assert.equal((await request('/api/public'+cancelled.body.url)).body.valid,true);
      const before=await request('/api/verification/mine',{token:student});
      const receipt=before.body.find(link=>link.id===cancelled.body.id);
      assert.equal(receipt.purpose,'degree');
      assert.equal(receipt.access_count,1);
      assert.deepEqual(receipt.attributes,[{attribute_name:'degree',attribute_value:'Bachelor of Science'}]);
      assert.equal(JSON.stringify(receipt).includes('TEST-01'),false);
      assert.equal((await request('/api/verification/cancel/'+cancelled.body.id,{token:admin,body:{}})).status,403);
      await request('/api/auth/register',{body:{email:'other@fixture.test',password:'OtherFixture!123'}});
      const other=(await request('/api/auth/login',{body:{email:'other@fixture.test',password:'OtherFixture!123'}})).body.token;
      assert.deepEqual((await request('/api/verification/mine',{token:other})).body,[]);
      assert.equal((await request('/api/verification/cancel/'+cancelled.body.id,{token:other,body:{}})).status,403);
      const stopped=await request('/api/verification/cancel/'+cancelled.body.id,{token:student,body:{}});
      assert.equal(stopped.status,200);
      const again=await request('/api/verification/cancel/'+cancelled.body.id,{token:student,body:{}});
      assert.equal(again.body.cancelledAt,stopped.body.cancelledAt);
      const denied=await request('/api/public'+cancelled.body.url);
      assert.equal(denied.status,410);
      assert.equal(denied.body.code,'cancelled');
      assert.equal(denied.body.disclosures,undefined);
      assert.equal((await request('/api/public'+survivor.body.url)).body.valid,true);
      const after=(await request('/api/verification/mine',{token:student})).body.find(link=>link.id===cancelled.body.id);
      assert.equal(after.status,'cancelled');
      assert.equal(after.access_count,1);
      assert.deepEqual(after.attributes,receipt.attributes);
      assert.equal(db.prepare('SELECT revoked FROM credentials WHERE id = ?').get(credential).revoked,0);
      assert.equal((await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree'],purpose:'identity-proof'}})).status,400);
    });
    await t.test('only administrators can revoke; invalid credentials expose no attributes', async () => {
      const link=await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['studentId']}});
      assert.equal((await request('/api/revocation/revoke',{token:student,body:{credentialId:credential}})).status,403);
      assert.equal((await request('/api/revocation/revoke',{token:admin,body:{credentialId:credential,reason:'Test lifecycle'}})).status,200);
      const invalid=await request('/api/public'+link.body.url);
      assert.equal(invalid.body.valid,false);
      assert.deepEqual(invalid.body.disclosures,[]);
      assert.equal((await request('/api/verification/create',{token:student,body:{credentialId:credential,attributes:['degree']}})).status,409);
    });
  } finally {
    await new Promise(resolve=>server.close(resolve));
    fs.unlinkSync(process.env.DB_FILE);
    fs.rmdirSync(directory);
  }
});
