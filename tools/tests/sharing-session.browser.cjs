// Run after building both applications. PLAYWRIGHT_MODULE may identify an
// existing Playwright installation; otherwise Node resolves "playwright".
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../..');
const review = path.join(root, '.thesis-review');
fs.mkdirSync(review, { recursive: true });
const evidence = fs.mkdtempSync(path.join(review, 'sharing-session-'));
Object.assign(process.env, { DATABASE_URL: ' ', DOTENV_CONFIG_PATH: path.join(evidence, 'no-env'), DB_FILE: path.join(evidence, 'fixture.sqlite3'), JWT_SECRET: crypto.randomBytes(48).toString('hex'), SD_JWT_SECRET: crypto.randomBytes(48).toString('hex'), NODE_ENV: 'test', CATALOGUE_FILE: path.join(root, 'frontend/public/reference/education-catalogue.json') });
const { app } = require(path.join(root, 'backend/dist/index.js'));
const { initStore, closeStore } = require(path.join(root, 'backend/dist/lib/store.js'));
const express = require(path.join(root, 'backend/node_modules/express'));
const results = [];
let server, browser;
async function eventually(predicate, timeout = 4000) {
  const until = Date.now() + timeout;
  do { if (await predicate()) return; await new Promise(resolve => setTimeout(resolve, 50)); } while (Date.now() < until);
  assert.fail('Expected state did not become available');
}
async function test(name, action) {
  try { await action(); results.push({ name, result: 'pass' }); }
  catch (error) { results.push({ name, result: 'fail', error: error.message }); }
}
(async () => {
  await initStore();
  const host = express();
  host.use((req, res, next) => req.path.startsWith('/api/') ? app(req, res, next) : next());
  host.use(express.static(path.join(root, 'frontend/dist')));
  host.get('*', (_, res) => res.sendFile(path.join(root, 'frontend/dist/index.html')));
  server = await new Promise(resolve => { const instance = host.listen(0, '127.0.0.1', () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(url, token, body) {
    const response = await fetch(base + url, { method: body === undefined ? 'GET' : 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() };
  }
  const admin = (await call('/api/auth/login', null, { email: 'admin@northbridge.edu', password: 'NorthbridgeAdmin!2026', portal: 'admin' })).body.token;
  const accounts = [];
  for (const name of ['alice', 'bob', 'empty']) {
    const account = { email: `${name}@fixture.test`, password: 'IsolatedSharingFixture!2026' };
    const registered = await call('/api/auth/register', null, account);
    assert.equal(registered.status, 200);
    const token = (await call('/api/auth/login', null, { ...account, portal: 'student' })).body.token;
    const value = { ...account, name, token, id: registered.body.id };
    if (name !== 'empty') {
      const request = await call('/api/requests', token, { requestType: 'enrolment', fullName: `${name} fixture`, programme: `${name} computing` });
      const issued = await call('/api/issue/credential', admin, { userId: value.id, requestId: request.body.id, institutionName: 'Vilnius University', payload: { fullName: `${name} fixture`, programme: `${name} computing`, documentType: 'enrolment', status: 'Active', studyYear: 2 } });
      assert.equal(issued.status, 200); value.enrolment = issued.body.id;
    }
    accounts.push(value);
  }
  const [alice, bob, empty] = accounts;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  async function login(target, account, destination = '/student/login') {
    await target.goto(base + destination);
    await target.locator('#login-email').fill(account.email);
    await target.locator('#login-password').fill(account.password);
    await target.getByRole('button', { name: 'Sign in to student wallet', exact: true }).click();
    await target.waitForURL(url => !url.pathname.endsWith('/login'));
  }
  await login(page, alice);
  await page.goto(base + '/student/credentials/' + alice.enrolment);
  await page.getByRole('button', { name: /^Degree details/ }).click();
  await test('An enrolment-only student can choose Degree details and request a qualification', async () => {
    await page.getByText('Your wallet has no active qualification record yet.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Request a qualification record', exact: true }).count(), 1);
  });
  const requested = await call('/api/requests', alice.token, { requestType: 'degree', fullName: 'alice fixture', programme: 'alice computing' });
  const issued = await call('/api/issue/credential', admin, { userId: alice.id, requestId: requested.body.id, institutionName: 'Vilnius University', payload: { fullName: 'alice fixture', degree: 'Alice fixture award', programme: 'alice computing', qualificationLevel: 'EQF 6', studentId: 'ALICE-PRIVATE' } });
  assert.equal(issued.status, 200); alice.award = issued.body.id;
  await test('Returning to an already-open page discovers a newly issued degree without signing in again', async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await eventually(async () => await page.getByRole('link', { name: /Alice fixture award/ }).count() === 1);
  });
  await page.reload();
  await page.getByRole('button', { name: /^Degree details/ }).click();
  await page.getByRole('link', { name: /Alice fixture award/ }).click();
  await test('Choosing a degree, refreshing and signing in again preserves a usable degree preset', async () => {
    await page.getByRole('checkbox', { name: 'Share Degree', exact: true }).waitFor();
    assert.equal(await page.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked(), true);
    await page.reload();
    await eventually(() => page.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked());
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await login(page, alice, `/student/credentials/${alice.award}?purpose=degree`);
    await eventually(() => page.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked());
    assert.equal(await page.getByRole('checkbox', { name: 'Share Student ID', exact: true }).isChecked(), false);
  });
  const sibling = await context.newPage();
  await sibling.goto(base + `/student/credentials/${alice.award}?purpose=degree`);
  await sibling.getByRole('checkbox', { name: 'Share Degree', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await test('Signing out clears the previous account from other open tabs', async () => {
    await eventually(async () => new URL(sibling.url()).pathname === '/student/login');
    assert.equal(await sibling.getByText('Alice fixture award', { exact: true }).count(), 0);
  });
  await login(page, bob);
  await page.goto(base + '/student/credentials/' + bob.enrolment);
  await page.getByRole('button', { name: /^Degree details/ }).click();
  await test('Another student gets their own missing-degree recovery without the first student record', async () => {
    await page.getByText('Your wallet has no active qualification record yet.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('link', { name: /Alice fixture award/ }).count(), 0);
    const forbidden = await call('/api/verification/create', bob.token, { credentialId: alice.award, attributes: ['degree'], purpose: 'degree' });
    assert.equal(forbidden.status, 403);
  });
  await page.goto(base + '/student/links');
  await page.locator('#share-credential-choice').waitFor();
  const bobRequest = await call('/api/requests', bob.token, { requestType: 'degree', fullName: 'bob fixture', programme: 'bob computing' });
  const bobAward = await call('/api/issue/credential', admin, { userId: bob.id, requestId: bobRequest.body.id, institutionName: 'Vilnius University', payload: { fullName: 'bob fixture', degree: 'Bob fixture award', programme: 'bob computing', qualificationLevel: 'EQF 6' } });
  assert.equal(bobAward.status, 200);
  await test('The sharing entry refreshes newly issued qualifications for another student too', async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await eventually(async () => await page.locator('#share-credential-choice option').filter({ hasText: 'Bob fixture award' }).count() === 1);
    await page.locator('#share-credential-choice').selectOption(bobAward.body.id);
    await page.getByRole('link', { name: 'Choose details and create link', exact: true }).click();
    await page.getByRole('button', { name: /^Degree details/ }).click();
    await eventually(() => page.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked());
  });
  await test('Background refresh preserves the selection and a usable link disclosing only degree details', async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await eventually(() => page.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked());
    const creation = page.waitForResponse(response => response.url().endsWith('/api/verification/create') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Create sharing link', exact: true }).click();
    const response = await creation;
    assert.equal(response.status(), 200);
    const link = await response.json();
    const result = await call('/api/public' + link.url);
    assert.equal(result.body.valid, true);
    assert.deepEqual(result.body.disclosures.map(value => value.attribute_name).sort(), ['degree', 'qualificationLevel', 'university']);
    await page.locator('.share-url').waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await eventually(async () => await page.locator('.share-url').textContent() === base + link.url);
  });
  const separate = await browser.newContext();
  const another = await separate.newPage();
  await login(another, alice, `/student/credentials/${alice.award}?purpose=degree`);
  await test('A separate browser session can sign in directly to a degree-sharing page', async () => {
    await eventually(() => another.getByRole('checkbox', { name: 'Share Degree', exact: true }).isChecked());
    assert.equal(await another.getByRole('button', { name: 'Create sharing link', exact: true }).isEnabled(), true);
  });
  const blank = await browser.newContext();
  const blankPage = await blank.newPage();
  await login(blankPage, empty);
  await test('A new account starts with a document request rather than an unusable degree action', async () => {
    await blankPage.getByRole('heading', { name: 'Request your first academic document', exact: true }).waitFor();
    assert.equal(await blankPage.getByRole('button', { name: /^Degree details/ }).count(), 0);
  });
  await login(page, alice);
  await sibling.goto(base + `/student/credentials/${alice.award}?purpose=degree`);
  await sibling.getByRole('checkbox', { name: 'Share Degree', exact: true }).waitFor();
  await login(page, bob);
  await test('Changing accounts in one tab replaces the other tab session and removes the old record', async () => {
    await sibling.getByText('This credential is not available in your wallet.', { exact: true }).waitFor();
    assert.equal(await sibling.getByText('Alice fixture award', { exact: true }).count(), 0);
  });
  const failed = results.filter(result => result.result === 'fail').length;
  fs.writeFileSync(path.join(evidence, 'results.json'), JSON.stringify({ checkedAt: new Date().toISOString(), environment: 'Actual local API and production frontend; three independent synthetic students; no production data', results }, null, 2));
  console.log(JSON.stringify({ passed: results.length - failed, failed, evidence: path.relative(root, evidence), failures: results.filter(result => result.result === 'fail') }));
  if (failed) process.exitCode = 1;
})().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await closeStore();
});
