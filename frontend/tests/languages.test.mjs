import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('English and Lithuanian interfaces preserve reference and credential data', async suite => {
  const saved = new Map(), events = new Map(), meta = new Map()
  const previous = Object.fromEntries(['window','document','localStorage','navigator'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]))
  Object.defineProperty(globalThis,'navigator',{value:{languages:['lt-LT','en']},configurable:true})
  globalThis.localStorage = {getItem:key=>saved.get(key) || null,setItem:(key,value)=>saved.set(key,value)}
  globalThis.window = {location:{href:'http://localhost/',origin:'http://localhost'},addEventListener:(key,listener)=>events.set(key,listener)}
  globalThis.document = {documentElement:{lang:'en'},title:'',querySelector:()=>({setAttribute:(key,value)=>meta.set(key,value)})}
  const server = await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const render=(component,props={},route='/')=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(component,props)))
  try {
    const i18n = await server.ssrLoadModule('/src/lib/i18n.ts')
    const catalogue=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
    const dictionary=JSON.parse(fs.readFileSync('src/data/translations-lt.json','utf8'))
    await suite.test('browser preference, explicit choice, reload and cross-tab changes update language metadata',()=>{
      i18n.initializeLanguage();assert.equal(i18n.getLanguage(),'lt');assert.equal(document.documentElement.lang,'lt')
      assert.match(document.title,/jūsų kontrolė/)
      i18n.setLanguage('en');assert.equal(saved.get(i18n.LANGUAGE_KEY),'en')
      i18n.initializeLanguage();assert.equal(i18n.getLanguage(),'en')
      i18n.setLanguage('lt');assert.equal(i18n.locale(),'lt-LT')
      assert.equal(i18n.t('Records: {count}',{count:3}),'Įrašų: 3')
      assert.equal(i18n.t('Unknown source value'),'Unknown source value')
      events.get('storage')({key:i18n.LANGUAGE_KEY,newValue:'en'})
      assert.equal(i18n.getLanguage(),'en');assert.equal(document.documentElement.lang,'en')
      assert.equal(saved.has('ppdacv.token'),false)
      const storage=globalThis.localStorage
      globalThis.localStorage={getItem(){throw new Error('Storage disabled')},setItem(){throw new Error('Storage disabled')}}
      i18n.setLanguage('lt');assert.equal(i18n.getLanguage(),'lt')
      i18n.initializeLanguage();assert.equal(i18n.getLanguage(),'lt')
      globalThis.localStorage=storage
    })
    await suite.test('all translation parameters, programme faculties and qualification labels have matching translations',async()=>{
      const variables=text=>[...text.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort()
      for(const [english,lithuanian] of Object.entries(dictionary)) {
        assert.ok(lithuanian.trim(),english)
        assert.deepEqual(variables(lithuanian),variables(english),english)
        assert.doesNotMatch(lithuanian,/\uFFFD|Ã|â€/,english)
      }
      const {qualificationLevels}=await server.ssrLoadModule('/src/lib/education.ts')
      for(const guide of qualificationLevels)for(const value of Object.values(guide))if(!value.startsWith('https:'))assert.ok(dictionary[value],value)
      for(const record of catalogue.programmes) {
        for(const value of [record.level,record.awardFamily,record.faculty,...record.languages].filter(Boolean))assert.ok(dictionary[value],value)
        assert.ok(record.studyTypeLt)
      }
      for(const record of catalogue.institutions)for(const value of [record.kind,record.entryRole,...record.units])assert.ok(dictionary[value],value)
    })
    await suite.test('public forms, workspace loading states, confirmation labels and header render in Lithuanian',async()=>{
      i18n.setLanguage('lt')
      for(const name of ['LandingPage','Login','Register','AdminDashboard','CredentialsList','CredentialDetail','PrivacyDashboard','SharingHistory','SharedLinks','VerifyView','DocumentRequests']){
        const {default:Page}=await server.ssrLoadModule(`/src/pages/${name}.tsx`)
        const html=render(Page)
        assert.doesNotMatch(html,/Loading your records|Sign in|Create student account|Checking sharing access|Privacy overview|Your credentials|Workspace unavailable/,name)
        if(name==='Login') {assert.match(html,/El\. pašto adresas/);assert.match(html,/Slaptažodis/);assert.match(html,/Prisijungti/)}
        if(name==='Register')assert.match(html,/Sukurti studento paskyrą/)
        if(name==='VerifyView')assert.match(html,/Tikrinama bendrinimo prieiga/)
        if(name==='DocumentRequests')assert.match(html,/Dokumentų prašymai/)
        if(name==='AdminDashboard')assert.match(html,/Akademinių dokumentų įrašai/)
      }
      const {default:App}=await server.ssrLoadModule('/src/App.tsx')
      const html=render(App,{},'/login')
      assert.match(html,/aria-label="Sąsajos kalba"/)
      assert.match(html,/lang="lt"[^>]*aria-pressed="true"/)
      assert.match(html,/Kvalifikacijų katalogas/)
      const {default:Issue}=await server.ssrLoadModule('/src/components/IssueCredentialForm.tsx')
      const form=render(Issue)
      assert.match(form,/<option value="Active"[^>]*>Galioja<\/option>/)
      assert.match(form,/<option value="Graduated">Baigė studijas<\/option>/)
      assert.match(i18n.t('Invalid credentials'),/Neteisingas el\. pašto/)
      const {WalletEmptyState}=await server.ssrLoadModule('/src/pages/CredentialsList.tsx')
      assert.match(render(WalletEmptyState),/Prašyti dokumento/)
      const {default:RequestList}=await server.ssrLoadModule('/src/components/DocumentRequestsList.tsx')
      const pending={id:'fixture',user_id:'owner',student_email:'owner@fixture.test',request_type:'enrolment',full_name:'Original name',student_number:'',programme:'Original programme',message:'',status:'pending',admin_note:null,credential_id:null,created_at:'2026-10-29 10:00:00',resolved_at:null}
      const list=render(RequestList,{requests:[pending],onChanged(){}})
      assert.match(list,/Pažyma apie studijas/);assert.match(list,/Laukiama peržiūros/);assert.match(list,/Atšaukti prašymą/);assert.match(list,/Original name/)
    })
    await suite.test('Lithuanian catalogue retains stable filter values, ECTS and native source programme names',async()=>{
      const {CatalogueContent}=await server.ssrLoadModule('/src/pages/QualificationCatalogue.tsx')
      const education=await server.ssrLoadModule('/src/lib/education.ts')
      const record=catalogue.programmes.find(record=>record.code==='6121BX006')
      i18n.setLanguage('lt')
      const programme=render(CatalogueContent,{data:catalogue},'/catalogue?view=programmes&institution=211950810&q=VU%20software%20engineering')
      assert.ok(programme.includes(`<h2>${record.nameLt}</h2>`))
      assert.match(programme,/240 ECTS/)
      assert.ok(programme.includes(dictionary['Faculty of Mathematics and Informatics']))
      assert.match(programme,/<option[^>]*value="Bachelor"[^>]*>/)
      assert.match(programme,/<option[^>]*value="Lithuanian"[^>]*>/)
      assert.ok(education.filterProgrammes(catalogue,'VU software engineering').some(row=>row.code===record.code))
      const stale=render(CatalogueContent,{data:catalogue},'/catalogue?type=school')
      assert.doesNotMatch(stale,/<option[^>]*value="(?:college|school|vocational|early-years|non-formal)"/)
      const directory=render(CatalogueContent,{data:catalogue},'/catalogue?institution=211950810&faculty='+encodeURIComponent('Faculty of Mathematics and Informatics'))
      assert.ok(directory.includes(dictionary['University']))
      assert.match(directory,/<option[^>]*value="Faculty of Mathematics and Informatics"[^>]*selected/)
      assert.doesNotMatch(directory,/<label[^>]*>Municipality|All municipalities/)
      assert.match(directory,/class="selected-academic-unit"/)
      i18n.setLanguage('en')
      const english=render(CatalogueContent,{data:catalogue},'/catalogue?view=programmes&q=VU%20software%20engineering')
      assert.match(english,/<h2>Software Engineering<\/h2>/)
      assert.match(english,/240 ECTS/)
    })
    await suite.test('changing language preserves selected disclosures, raw values, receipts and date-only source dates',async()=>{
      const sharing=await server.ssrLoadModule('/src/lib/sharing.ts')
      const workspace=await server.ssrLoadModule('/src/lib/workspace.ts')
      const {default:Preview}=await server.ssrLoadModule('/src/components/RecipientPreview.tsx')
      const payload={degree:'Bachelor of Computing',status:'Active',studentId:'PRIVATE-ID'}
      const selected={degree:true,status:true,studentId:false}
      const disclosures=sharing.selectedDisclosures(payload,selected)
      const link={id:'same-id',credential_id:'same-record',purpose:'custom',created_at:'2026-10-29 10:00:00',expires_at:'2026-10-29T11:00:00Z',single_use:true,used:false,cancelled_at:null,status:'active',attributes:disclosures}
      const englishReceipt=sharing.sharingReceipt(link,'2026-10-29T10:15:00Z')
      i18n.setLanguage('lt')
      const html=render(Preview,{disclosures,preview:true})
      assert.match(html,/Gavėjo peržiūra/);assert.match(html,/Laipsnis/);assert.match(html,/Bachelor of Computing/);assert.match(html,/>Active</)
      assert.doesNotMatch(html,/PRIVATE-ID/)
      assert.deepEqual(sharing.selectedDisclosures(payload,selected),disclosures)
      assert.deepEqual(sharing.sharingReceipt(link,'2026-10-29T10:15:00Z'),englishReceipt)
      assert.equal(workspace.fieldName('studentId'),'Studento identifikatorius')
      assert.equal(workspace.formatDate('bad-date'),'Nepasiekiama')
      assert.equal(workspace.formatDate('2026-10-29'),new Intl.DateTimeFormat('lt-LT',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date('2026-10-29')))
      const dataOnly=JSON.stringify(catalogue)
      i18n.setLanguage('en')
      assert.equal(workspace.fieldName('studentId'),'Student ID')
      assert.equal(JSON.stringify(catalogue),dataOnly)
    })
  } finally {
    await server.close()
    for(const [key,descriptor] of Object.entries(previous)) {if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]}
  }
})
