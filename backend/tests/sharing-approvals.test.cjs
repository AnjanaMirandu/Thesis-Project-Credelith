const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const lifecycle=require('./helpers/approval-lifecycle.cjs');
test('administrator sharing approvals preserve consent, enforce roles and keep self-service available',async()=>{
  process.env.DATABASE_URL='';process.env.JWT_SECRET='isolated-sharing-approval-secret';process.env.SD_JWT_SECRET='isolated-sharing-approval-credential-secret';
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'sharing-approvals-'));process.env.DB_FILE=path.join(directory,'fixture.sqlite3');
  const {initDb,db}=require('../dist/lib/db');await initDb();const {app}=require('../dist/index');const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${server.address().port}`;
  async function call(route,token,body){const response=await fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,body:await response.json()};}
  try{
    const admin=(await call('/api/auth/login',null,{email:'admin@northbridge.edu',password:'NorthbridgeAdmin!2026'})).body.token;
    const student=(await call('/api/auth/login',null,{email:'student@northbridge.edu',password:'NorthbridgeStudent!2026'})).body.token;
    const credentialId=(await call('/api/student/credentials',student)).body[0].id;
    await lifecycle(call,{admin,student,credentialId});
    const before=db.prepare('SELECT * FROM sharing_approvals ORDER BY id').all();await initDb();assert.deepEqual(db.prepare('SELECT * FROM sharing_approvals ORDER BY id').all(),before);
    assert.ok(db.prepare('SELECT id FROM admin_audit').all().length>=4);
  } finally {await new Promise(resolve=>server.close(resolve));fs.unlinkSync(process.env.DB_FILE);fs.rmdirSync(directory)}
});
