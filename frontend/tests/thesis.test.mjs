import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('standalone thesis screens and unique disclosure statistics', async t => {
  globalThis.localStorage = { getItem() { return null } }
  const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  try {
    const { privacyStats, credentialPayload } = await server.ssrLoadModule('/src/lib/privacy.ts')
    const workspace = await server.ssrLoadModule('/src/lib/workspace.ts')
    await t.test('credential totals distinguish expiration, revocation and the 30-day boundary', () => {
      const now = Date.parse('2026-10-28T10:00:00Z')
      const base = { id: 'one', user_id: 'student', payload_json: '{}', revoked: 0, issued_at: '2026-10-28 09:00:00', expires_at: null }
      const records = [base,
        {...base, expires_at: '2026-10-28T10:00:00Z'},
        {...base, expires_at: '2026-11-27T10:00:00Z'},
        {...base, expires_at: '2026-11-27T10:00:01Z'},
        {...base, revoked: 1, expires_at: '2026-10-20T10:00:00Z'},
        {...base, expires_at: 'not-a-date'}]
      assert.deepEqual(workspace.credentialCounts(records, now), {active:3, expired:1, revoked:1, unknown:1, expiring:1})
      assert.equal(workspace.credentialStatus({...base, revoked: '0'}, now), 'active')
      assert.equal(workspace.timestamp('2026-10-28 09:00:00'), Date.parse('2026-10-28T09:00:00Z'))
      assert.equal(workspace.timestamp('2026-10-28T12:00:00+03:00'), Date.parse('2026-10-28T09:00:00Z'))
      assert.equal(workspace.formatDate('bad-date'), 'Not available')
      assert.equal(workspace.credentialTitle({...base, payload_json:'broken'}), 'Academic credential')
      assert.equal(workspace.fieldName('studentId'), 'Student ID')
      assert.deepEqual(workspace.newest([{date:'2026-01-01'},{date:'2026-10-28'}], row=>row.date).map(row=>row.date), ['2026-10-28','2026-01-01'])
    })
    await t.test('privacy metrics count unique disclosed fields and ignore invalid checks', () => {
      const credentials = [{ id: 'one', payload_json: JSON.stringify({ degree: 'BSc', studentId: 'TEST' }) }]
      const event = { credential_id: 'one', verification_status: 'valid', attributes: ['degree'] }
      const stats = privacyStats(credentials, [event,event,event,{...event, verification_status:'invalid',attributes:['studentId']}])
      assert.equal(stats.totalSelected,1)
      assert.equal(stats.totalHidden,1)
      assert.equal(stats.percent,50)
      assert.deepEqual(credentialPayload({payload_json:'broken'}),{})
      assert.deepEqual(credentialPayload({payload_json:'[]'}),{})
    })
    await t.test('home and authentication forms use thesis roles, labels and no school assets', async () => {
      for(const file of ['LandingPage','Login','Register']) {
        const { default: Page } = await server.ssrLoadModule(`/src/pages/${file}.tsx`)
        const html = renderToStaticMarkup(createElement(MemoryRouter,{},createElement(Page)))
        assert.doesNotMatch(html,/did.?dvar|registracija|parent|teacher|<img/i)
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match=>match[1])
        for(const label of html.matchAll(/<label for="([^"]+)"/g)) assert.ok(ids.includes(label[1]))
        if(file==='Register') assert.doesNotMatch(html,/<option[^>]*value="admin"/)
      }
    })
    await t.test('workspace screens provide headings and do not show empty totals while loading', async () => {
      for (const file of ['AdminDashboard','CredentialsList','PrivacyDashboard','SharingHistory','SharedLinks','CredentialDetail','DocumentRequests']) {
        const { default: Page } = await server.ssrLoadModule(`/src/pages/${file}.tsx`)
        const html = renderToStaticMarkup(createElement(MemoryRouter,{},createElement(Page)))
        assert.match(html, /<h1>/, file)
        assert.match(html, /role="status"/, file)
        assert.match(html, /Loading your records/, file)
        assert.doesNotMatch(html, /metric-card|No credentials yet/, file)
      }
      const { StatusBadge } = await server.ssrLoadModule('/src/components/WorkspaceUI.tsx')
      const expired = renderToStaticMarkup(createElement(StatusBadge, {credential:{revoked:0,expires_at:'2026-01-01T00:00:00Z'},now:Date.parse('2026-10-28T00:00:00Z')}))
      assert.match(expired,/status-expired/)
      assert.match(expired,/>Expired</)
    })
    await t.test('empty wallets offer an immediate student action and reviewed requests link to issued documents', async () => {
      const {WalletEmptyState}=await server.ssrLoadModule('/src/pages/CredentialsList.tsx')
      const empty=renderToStaticMarkup(createElement(MemoryRouter,{},createElement(WalletEmptyState)))
      assert.match(empty,/href="\/student\/requests"/)
      assert.match(empty,/Request a document/)
      assert.match(empty,/href="\/catalogue"/)
      const {default:RequestsList}=await server.ssrLoadModule('/src/components/DocumentRequestsList.tsx')
      const fixture={id:'request-fixture',user_id:'student',student_email:'student@fixture.test',request_type:'enrolment',full_name:'<Private student>',student_number:'ID-01',programme:'Computing',message:'Please review my enrolment.',status:'pending',admin_note:null,credential_id:null,created_at:'2026-10-29 10:00:00',resolved_at:null}
      const render=(requests,admin=false)=>renderToStaticMarkup(createElement(MemoryRouter,{},createElement(RequestsList,{requests,admin,onChanged(){},onReview(){}})))
      const pending=render([fixture]);assert.match(pending,/Awaiting review/);assert.match(pending,/Cancel request/);assert.doesNotMatch(pending,/Review and issue/)
      assert.match(pending,/&lt;Private student&gt;/);assert.doesNotMatch(pending,/<Private student>/)
      const administrator=render([fixture],true);assert.match(administrator,/Review and issue/);assert.match(administrator,/Decline with response/);assert.doesNotMatch(administrator,/>Cancel request</)
      const issued=render([{...fixture,status:'fulfilled',credential_id:'issued-record'}]);assert.match(issued,/href="\/student\/credentials\/issued-record"/);assert.doesNotMatch(issued,/Cancel request/)
      const declined=render([{...fixture,status:'declined',admin_note:'Correct the programme name.'}]);assert.match(declined,/Administrator response/);assert.match(declined,/Correct the programme name/)
    })
    await t.test('review prefill locks the request owner and enrolment forms do not invent an awarded degree', async () => {
      const {default:IssueForm}=await server.ssrLoadModule('/src/components/IssueCredentialForm.tsx')
      const request={id:'request-fixture',user_id:'request-owner',student_email:'request-owner@fixture.test',request_type:'enrolment',full_name:'Student to Review',student_number:'REVIEW-ID',programme:'Computing',message:'',status:'pending',created_at:'2026-10-29 10:00:00'}
      const enrolment=renderToStaticMarkup(createElement(IssueForm,{credentialRequest:request}))
      assert.match(enrolment,/<select[^>]*id="issue-selectedUser"[^>]*disabled/)
      assert.match(enrolment,/value="request-owner" selected/)
      assert.match(enrolment,/value="Student to Review"/)
      assert.doesNotMatch(enrolment,/id="issue-degree"|id="issue-graduation-year"|id="issue-level"/)
      const degree=renderToStaticMarkup(createElement(IssueForm,{credentialRequest:{...request,request_type:'degree'}}))
      assert.match(degree,/id="issue-degree"/);assert.match(degree,/id="issue-level"/)
      assert.match(degree,/<option value="" selected="">Not specified<\/option>/)
      assert.doesNotMatch(degree,/<option[^>]*value="EQF 6"[^>]*selected/)
    })
    await t.test('sharing presets omit identity attributes and preview contains only the selection', async () => {
      const { presetSelection, selectedDisclosures, sharingReceipt, currentLinkStatus } = await server.ssrLoadModule('/src/lib/sharing.ts')
      const payload = {fullName:'PRIVATE NAME',studentId:'PRIVATE-ID',degree:'Bachelor of Computing',university:'Configured issuer',programme:'Software Engineering',status:'Active',studyYear:3}
      const degree = presetSelection(payload,'degree')
      assert.equal(degree.fullName,false)
      assert.equal(degree.studentId,false)
      assert.equal(degree.degree,true)
      const selected=selectedDisclosures(payload,degree)
      assert.deepEqual(selected.map(row=>row.attribute_name),['degree','university'])
      const { default: RecipientPreview }=await server.ssrLoadModule('/src/components/RecipientPreview.tsx')
      const html=renderToStaticMarkup(createElement(RecipientPreview,{disclosures:selected,preview:true}))
      assert.match(html,/Bachelor of Computing/)
      assert.doesNotMatch(html,/PRIVATE NAME|PRIVATE-ID|Software Engineering/)
      const link={id:'receipt-1',credential_id:'credential-1',url:'/verify/SECRET-TOKEN',attributes:selected,purpose:'degree',status:'active',created_at:'2026-10-29 10:00:00',expires_at:'2026-10-29T11:00:00Z',cancelled_at:null,single_use:true,used:false}
      const receipt=sharingReceipt(link,'2026-10-29T10:15:00Z')
      assert.deepEqual(receipt.selectedAttributes.map(row=>row.name),['degree','university'])
      assert.doesNotMatch(JSON.stringify(receipt),/SECRET-TOKEN|PRIVATE NAME|PRIVATE-ID/)
      assert.equal(currentLinkStatus({...link,used:true},Date.parse('2026-10-29T10:30:00Z')),'used')
      assert.equal(currentLinkStatus(link,Date.parse('2026-10-29T11:00:00Z')),'expired')
      assert.equal(currentLinkStatus({...link,cancelled_at:'2026-10-29T10:10:00Z'},Date.parse('2026-10-29T10:30:00Z')),'cancelled')
    })
    const catalogue = JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
    const education = await server.ssrLoadModule('/src/lib/education.ts')
    await t.test('university snapshot reconciles source provenance and excludes other provider types', () => {
      assert.equal(education.validateCatalogue(catalogue),true)
      assert.equal(education.validateCatalogue({metadata:{version:1},institutions:[],programmes:[]}),false)
      assert.equal(catalogue.metadata.sourceCounts.institutions,10034)
      assert.equal(catalogue.metadata.sourceCounts.programmes,6304)
      assert.equal(catalogue.institutions.length,17)
      assert.equal(catalogue.programmes.length,975)
      assert.deepEqual(Object.keys(catalogue.metadata.summary.institutionGroups),['university'])
      assert.ok(catalogue.institutions.every(record=>record.group==='university' && ['Institution','Foreign university branch'].includes(record.entryRole)))
      assert.ok(catalogue.programmes.every(record=>record.studyType==='University studies' && catalogue.institutions.some(i=>i.code===record.institutionCode)))
      assert.equal(new Set(catalogue.institutions.map(record=>record.id)).size,catalogue.institutions.length)
      assert.equal(new Set(catalogue.programmes.map(record=>record.code)).size,catalogue.programmes.length)
      assert.equal(education.filterInstitutions(catalogue,'','university').length,17)
      assert.equal(education.filterInstitutions(catalogue,'','university','all',true).length,17)
      assert.deepEqual(education.filterInstitutions(catalogue,'','college'),[])
      assert.deepEqual(education.filterInstitutions(catalogue,'','school'),[])
      assert.equal(catalogue.metadata.summary.verifiedProgrammeFaculties,catalogue.programmes.filter(record=>record.faculty).length)
      assert.equal(catalogue.metadata.summary.verifiedExactAwards,catalogue.programmes.filter(record=>record.award).length)
      assert.equal(catalogue.metadata.summary.verifiedLanguageEntries,catalogue.programmes.filter(record=>record.languages.length).length)
      assert.doesNotMatch(JSON.stringify(catalogue),/did.?dvar|Northbridge|Alicia|studentId|password_hash/i)
    })
    await t.test('programme filters preserve university, faculty and qualification-level relationships', () => {
      const vu=education.filterProgrammes(catalogue,'software engineering','211950810')
      assert.ok(vu.length>0);assert.ok(vu.every(p=>p.institutionCode==='211950810'))
      const software=vu.find(p=>p.code==='6121BX006');assert.ok(software)
      assert.equal(software.level,'Bachelor');assert.equal(software.eqf,6)
      assert.equal(software.faculty,'Faculty of Mathematics and Informatics')
      assert.equal(software.award,'Bachelor of Computing')
      const medicine=catalogue.programmes.find(record=>record.code==='6011GX001')
      assert.equal(medicine.level,'Integrated master');assert.equal(medicine.eqf,7);assert.match(medicine.award,/Medical Doctor/)
      assert.ok(catalogue.programmes.filter(record=>record.cycle==='Professional studies (residency)').every(record=>record.level==='Professional / non-degree'))
      assert.equal(education.filterProgrammes(catalogue,'','111950581','Master','all','all','Lithuanian').some(record=>record.code==='6211BX011'),true)
      assert.equal(education.filterProgrammes(catalogue,'','all','Master','Faculty of Electronics and Informatics').length,0)
      assert.equal(education.filterProgrammes(catalogue,'not-a-programme').length,0)
      const missing=catalogue.programmes.find(record=>!record.faculty && !record.award)
      assert.ok(missing);assert.equal(missing.faculty,null);assert.equal(missing.award,null)
      assert.equal(education.pageOf(vu,999).page,1)
      assert.equal(education.pageOf(catalogue.institutions,1).records.length,12)
      assert.equal(education.pageOf([],2).page,1)
    })
    await t.test('faculty choices belong to the selected university and carry verified source links', () => {
      const ktu=education.institutionAcademicUnits(catalogue,'111950581')
      const vu=education.institutionAcademicUnits(catalogue,'211950810')
      assert.ok(ktu.some(unit=>unit.name==='Faculty of Informatics'))
      assert.ok(vu.some(unit=>unit.name==='Faculty of Mathematics and Informatics'))
      assert.equal(ktu.some(unit=>unit.name==='Faculty of Mathematics and Informatics'),false)
      assert.equal(vu.some(unit=>unit.name==='Faculty of Informatics'),false)
      assert.equal(new Set(vu.map(unit=>unit.name)).size,vu.length)
      assert.ok([...ktu,...vu].every(unit=>unit.source.startsWith('https://')))
      for(const code of ['all','unknown','111965131'])assert.deepEqual(education.institutionAcademicUnits(catalogue,code),[])
      assert.equal(new Set(catalogue.institutions.map(entry=>entry.code)).size,catalogue.institutions.length)
    })
    await t.test('university and faculty controls safely handle missing or unrelated faculties', async () => {
      const {CatalogueContent}=await server.ssrLoadModule('/src/pages/QualificationCatalogue.tsx')
      const render=route=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(CatalogueContent,{data:catalogue})))
      const select=(html,id)=>html.match(new RegExp(`<select[^>]*id="${id}"[^>]*>[\\s\\S]*?<\\/select>`))?.[0] || ''
      const home=render('/catalogue')
      assert.match(home,/for="directory-institution"/);assert.doesNotMatch(home,/<label[^>]*>Municipality|All municipalities/)
      assert.match(select(home,'directory-faculty'),/disabled/)
      const route='/catalogue?institution=211950810&faculty='+encodeURIComponent('Faculty of Mathematics and Informatics')
      const university=render(route)
      assert.match(select(university,'directory-institution'),/value="211950810" selected/)
      assert.doesNotMatch(select(university,'directory-institution'),/value="111965131"/)
      const facultyPicker=select(university,'directory-faculty')
      assert.match(facultyPicker,/value="Faculty of Mathematics and Informatics" selected/)
      assert.doesNotMatch(facultyPicker,/disabled|Faculty of Informatics/)
      assert.match(university,/class="selected-academic-unit"/)
      assert.equal([...university.matchAll(/class="institution-entry"/g)].length,1)
      const unrelated=render('/catalogue?institution=211950810&faculty='+encodeURIComponent('Faculty of Electronics and Informatics'))
      assert.doesNotMatch(unrelated,/class="selected-academic-unit"/)
      assert.match(select(unrelated,'directory-faculty'),/value="all" selected/)
      const unknown=catalogue.institutions.find(entry=>!education.institutionAcademicUnits(catalogue,entry.code).length)
      assert.ok(unknown);assert.match(render('/catalogue?institution='+unknown.code),/Verified faculty information is not yet available/)
      const programmes=render('/catalogue?view=programmes&institution=211950810&faculty='+encodeURIComponent('Faculty of Mathematics and Informatics'))
      assert.doesNotMatch(select(programmes,'programme-faculty'),/Faculty of Electronics and Informatics/)
      const expected=education.filterProgrammes(catalogue,'','211950810','all','Faculty of Mathematics and Informatics')
      assert.ok(expected.length>0);assert.match(programmes,new RegExp(`Programme results: ${expected.length}`))
    })
    await t.test('university catalogue renders sourced programmes and a university-level qualification guide', async () => {
      const {CatalogueContent}=await server.ssrLoadModule('/src/pages/QualificationCatalogue.tsx')
      const render=route=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(CatalogueContent,{data:catalogue})))
      const programme=render('/catalogue?view=programmes&q=VU%20software')
      assert.match(programme,/Faculty of Mathematics and Informatics/);assert.match(programme,/240 ECTS/)
      assert.match(programme,/Bachelor of Computing/);assert.match(programme,/Exact award source/)
      const stale=render('/catalogue?type=school')
      assert.doesNotMatch(stale,/<option[^>]*value="(?:college|school)"/)
      assert.equal([...stale.matchAll(/class="institution-entry"/g)].length,12)
      const guide=render('/catalogue?view=levels')
      assert.match(guide,/Doctoral/);assert.match(guide,/Integrated master/)
      assert.doesNotMatch(guide,/Maturity Certificate|Short-cycle college studies|College first-cycle studies/)
      assert.match(guide,/not personal credentials/);assert.doesNotMatch(guide,/Northbridge|Alicia/)
    })
    await t.test('active thesis sources have no school names, imagery or API addresses', () => {
      const walk = dir => fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)])
      for(const file of [...walk('src'),...walk('../backend/src'),'index.html','vite.config.ts']) {
        if(!/\.(tsx?|css|html)$/.test(file)) continue
        const source=fs.readFileSync(file,'utf8')
        assert.doesNotMatch(source,/did.?dvar|registracija\.|neriuss|parent@review\.test|didzdvario-school/i,file)
      }
      const landing=fs.readFileSync('src/pages/LandingPage.tsx','utf8')
      assert.doesNotMatch(landing,/<img|Credentials issued|Verification checks/)
      assert.doesNotMatch(landing,/demo|prototype|how it works|step \d/i)
    })
  } finally { await server.close(); delete globalThis.localStorage }
})
