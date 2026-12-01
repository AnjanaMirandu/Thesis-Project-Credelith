const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

// Exercise the actual PostgreSQL schema and route SQL against a local PostgreSQL
// WASM engine. This is not a hosted connection or a network/TLS test.
test('PostgreSQL schema, migration and HTTP credential lifecycle', async suite => {
  const engine = new PGlite();
  let tail = Promise.resolve();
  async function acquire() {
    let unlock;
    const previous = tail;
    tail = new Promise(resolve => { unlock = resolve; });
    await previous;
    return unlock;
  }
  const configs = [];
  class LocalPostgresPool {
    constructor(config) { configs.push(config); }
    on() {}
    async end() {}
    async connect() {
      const unlock = await acquire();
      return { release: unlock, query: async (sql, params = []) => {
        if (sql.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
        if (sql.includes('CREATE TABLE')) { await engine.exec(sql); return { rows: [], rowCount: null }; }
        const result = await engine.query(sql, params);
        // node-postgres returns int8/count values as strings by default.
        const rows = result.rows.map(row => Object.fromEntries(Object.entries(row).map(([key,value]) =>
          ['count','access_count','successful_checks'].includes(key) ? [key,String(value)] : [key,value])));
        return { rows, rowCount: result.affectedRows ?? result.rows.length };
      } };
    }
    async query(sql, params) {
      const client = await this.connect();
      try { return await client.query(sql, params); } finally { client.release(); }
    }
  }
  require('pg').Pool = LocalPostgresPool;
  process.env.DATABASE_URL = 'postgresql://fixture:never-used@fixture.invalid/ppdacv?sslmode=require';
  process.env.JWT_SECRET = 'isolated-postgresql-authentication-test-secret';
  process.env.SD_JWT_SECRET = 'isolated-postgresql-credential-test-secret';
  const { initStore, closeStore, store, postgresSql, databaseKind } = require('../dist/lib/store');
  const { POSTGRES_SCHEMA } = require('../dist/lib/schema');
  const { readSqliteSnapshot, importSnapshot } = require('../dist/lib/databaseTransfer');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ppdacv-pg-'));
  const sourceFile = path.join(directory, 'source.sqlite3');
  let server;
  try {
    await initStore();
    await suite.test('empty cloud schemas contain no invented accounts and use verified TLS configuration', async () => {
      assert.equal(databaseKind(), 'postgres');
      assert.equal(configs[0].ssl.rejectUnauthorized, true);
      assert.equal(configs[0].max, 5);
      assert.equal(Number((await store.prepare('SELECT COUNT(*) AS count FROM users').get()).count), 0);
      await engine.exec(POSTGRES_SCHEMA); // Idempotent, additive migration.
      assert.equal(postgresSql("SELECT '?' AS literal, r.rowid FROM credential_requests r WHERE id = ? AND programme = ?"), "SELECT '?' AS literal, r.created_sequence FROM credential_requests r WHERE id = $1 AND programme = $2");
      const { assertCloudSigningSecrets } = require('../dist/lib/config');
      const saved = process.env.JWT_SECRET;
      process.env.JWT_SECRET = 'change-me';
      assert.throws(assertCloudSigningSecrets, /JWT_SECRET/);
      process.env.JWT_SECRET = saved;
      assert.doesNotThrow(assertCloudSigningSecrets);
    });
    const SQL = await require('sql.js')({ wasmBinary: fs.readFileSync(path.join(__dirname, '../node_modules/sql.js/dist/sql-wasm.wasm')) });
    const source = new SQL.Database();
    const sqliteSource = fs.readFileSync(path.join(__dirname, '../src/lib/sqlite.ts'), 'utf8');
    source.exec(sqliteSource.match(/db\.exec\(`([\s\S]*?)`\);/)[1]);
    const { hashPassword } = require('../dist/lib/auth');
    const hash = await hashPassword('PostgresFixture!2026');
    const payload = JSON.stringify({ fullName: 'Private fixture', programme: 'Computing', degree: 'Fixture award', studentId: 'PRIVATE-STUDENT-NUMBER' });
    source.run('INSERT INTO universities (id,name) VALUES (?,?)', ['issuer', 'Independent Credential Office']);
    for (const [id, role] of [['admin','admin'],['student','student']]) source.run('INSERT INTO users (id,email,password_hash,role) VALUES (?,?,?,?)', [id,`${id}@fixture.test`,hash,role]);
    source.run('INSERT INTO credentials (id,user_id,university_id,payload_json) VALUES (?,?,?,?)', ['existing', 'student', 'issuer', payload]);
    fs.writeFileSync(sourceFile, source.export()); source.close();
    const before = fs.readFileSync(sourceFile);
    const snapshot = await readSqliteSnapshot(sourceFile);
    await suite.test('a failed import rolls back accounts already copied earlier in the transaction', async () => {
      const broken = structuredClone(snapshot);
      broken.universities.rows.push([...broken.universities.rows[0]]);
      await assert.rejects(store.transaction(tx => importSnapshot(tx, broken)));
      assert.equal(Number((await store.prepare('SELECT COUNT(*) AS count FROM users').get()).count), 0);
      assert.equal(Number((await store.prepare('SELECT COUNT(*) AS count FROM universities').get()).count), 0);
    });
    await suite.test('SQLite import preserves exact credentials and password hashes without changing the source', async () => {
      const counts = await store.transaction(tx => importSnapshot(tx, snapshot));
      assert.equal(counts.users, 2); assert.equal(counts.credentials, 1);
      assert.equal((await store.prepare('SELECT password_hash FROM users WHERE id = ?').get('student')).password_hash, hash);
      assert.equal((await store.prepare('SELECT payload_json FROM credentials WHERE id = ?').get('existing')).payload_json, payload);
      assert.deepEqual(fs.readFileSync(sourceFile), before);
      await assert.rejects(store.transaction(tx => importSnapshot(tx, snapshot)), /not empty/);
      assert.equal(Number((await store.prepare('SELECT COUNT(*) AS count FROM users').get()).count), 2);
    });
    await suite.test('legacy pending index migrates without changing records and stays migrated after restart', async () => {
      await engine.exec("DROP INDEX IF EXISTS pending_request_lookup; CREATE UNIQUE INDEX one_pending_credential_request ON credential_requests(user_id,request_type) WHERE status='pending'");
      await store.prepare('INSERT INTO credential_requests (id,user_id,request_type,full_name,programme) VALUES (?,?,?,?,?)').run('legacy-pending','student','enrolment','Fixture Student','Computing');
      const before=await store.prepare('SELECT * FROM credential_requests WHERE id = ?').get('legacy-pending');
      await engine.exec(POSTGRES_SCHEMA);
      assert.deepEqual(await store.prepare('SELECT * FROM credential_requests WHERE id = ?').get('legacy-pending'),before);
      await store.prepare('INSERT INTO credential_requests (id,user_id,request_type,full_name,programme) VALUES (?,?,?,?,?)').run('second-pending','student','enrolment','Fixture Student','Mathematics');
      await engine.exec(POSTGRES_SCHEMA);
      assert.equal(Number((await store.prepare('SELECT COUNT(*) AS count FROM credential_requests').get()).count),2);
      await store.prepare('DELETE FROM credential_requests WHERE id IN (?,?)').run('legacy-pending','second-pending');
    });
    await suite.test('PostgreSQL transactions roll back every partial write', async () => {
      await assert.rejects(store.transaction(async tx => {
        await tx.prepare('INSERT INTO universities (id,name) VALUES (?,?)').run('rollback','Never committed');
        throw new Error('Rollback fixture');
      }), /Rollback fixture/);
      assert.equal(await store.prepare('SELECT id FROM universities WHERE id = ?').get('rollback'), undefined);
    });
    const { app } = require('../dist/index');
    server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    async function call(route, token, body) {
      const response = await fetch(base+route, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return { status: response.status, body: await response.json() };
    }
    const admin = (await call('/api/auth/login', null, { email:'admin@fixture.test', password:'PostgresFixture!2026' })).body.token;
    const student = (await call('/api/auth/login', null, { email:'student@fixture.test', password:'PostgresFixture!2026' })).body.token;
    assert.ok(admin); assert.ok(student);
    let credential;
    await suite.test('students request a document and concurrent reviews issue exactly one credential', async () => {
      assert.equal((await call('/api/health')).status, 200);
      const form = { requestType:'degree', fullName:'Reviewed fixture', programme:'Computer science' };
      const simultaneous = await Promise.all([call('/api/requests', student, form), call('/api/requests', student, form)]);
      assert.deepEqual(simultaneous.map(row => row.status).sort(), [201,409]);
      const requestId = simultaneous.find(row => row.status === 201).body.id;
      const review = { userId:'student', requestId, institutionName:'Vilnius University', payload:{ fullName:'Reviewed fixture', programme:'Computer science', degree:'Verified fixture award' } };
      const issued = await Promise.all([call('/api/issue/credential', admin, review), call('/api/issue/credential', admin, review)]);
      assert.deepEqual(issued.map(row => row.status).sort(), [200,409]);
      credential = issued.find(row => row.status === 200).body.id;
      const requests = (await call('/api/requests', student)).body.requests;
      assert.equal(requests[0].credential_id, credential); assert.equal(requests[0].status, 'fulfilled');
      assert.equal((await call('/api/student/credentials', student)).body.length, 2);
    });
    await suite.test('cloud adapter permits concurrent different programmes and rejects only matching pending requests',async()=>{
      const form={requestType:'degree',fullName:'Fixture student'};
      const results=await Promise.all(['Physics','Mathematics'].map(programme=>call('/api/requests',student,{...form,programme})));
      assert.deepEqual(results.map(row=>row.status),[201,201]);
      assert.equal((await call('/api/requests',student,{...form,programme:'  PHYSICS  ',message:'Changed note'})).status,409);
      await engine.exec(POSTGRES_SCHEMA);
      for(const result of results)assert.equal((await call(`/api/requests/${result.body.id}/cancel`,student,{})).status,200);
    });
    await suite.test('single-use cloud links disclose once and history preserves the selected fields', async () => {
      const link = await call('/api/verification/create', student, {credentialId:credential, attributes:['programme'], singleUse:true});
      assert.equal(link.status,200);
      const responses = await Promise.all([call('/api/public'+link.body.url), call('/api/public'+link.body.url)]);
      assert.deepEqual(responses.map(row => row.status).sort(), [200,410]);
      const disclosed = responses.find(row => row.status === 200).body;
      assert.deepEqual(disclosed.disclosures.map(row => row.attribute_name), ['programme']);
      assert.equal(JSON.stringify(disclosed).includes('Reviewed fixture'), false);
      const mine = (await call('/api/verification/mine', student)).body;
      assert.equal(mine[0].used,true); assert.equal(mine[0].access_count,1); assert.equal(mine[0].successful_checks,1);
      const history = (await call('/api/history/me', student)).body;
      assert.deepEqual(history[0].attributes,['programme']);
    });
    await suite.test('cancellation and revocation stop disclosure through the PostgreSQL adapter', async () => {
      const cancelled = (await call('/api/verification/create',student,{credentialId:credential,attributes:['degree']})).body;
      assert.equal((await call(`/api/verification/cancel/${cancelled.id}`,student,{})).status,200);
      assert.equal((await call('/api/public'+cancelled.url)).status,410);
      const revoked = (await call('/api/verification/create',student,{credentialId:credential,attributes:['degree']})).body;
      assert.equal((await call('/api/revocation/revoke',admin,{credentialId:credential,reason:'Fixture revoked'})).status,200);
      const checked = (await call('/api/public'+revoked.url)).body;
      assert.equal(checked.valid,false); assert.deepEqual(checked.disclosures,[]);
      assert.equal((await call(`/api/revocation/status/${credential}`,student)).body.revoked,true);
    });
    await suite.test('optional sharing approval lifecycle runs on PostgreSQL without replacing self-service links',async()=>{
      await require('./helpers/approval-lifecycle.cjs')(call,{admin,student,credentialId:'existing'});
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await closeStore(); await engine.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});
