import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('catalogue choices assist requests without inventing qualifications',async suite=>{
  globalThis.localStorage={getItem(){return null}}
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const catalogue=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  const programme=catalogue.programmes.find(row=>row.code==='6121BX006')
  const choice={institutionCode:'211950810',programmeCode:programme.code}
  const render=(component,props={},route='/')=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(component,props)))
  try {
    const helper=await server.ssrLoadModule('/src/lib/requestCatalogue.ts')
    const i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    const {default:Picker}=await server.ssrLoadModule('/src/components/RequestCataloguePicker.tsx')
    await suite.test('choices are institution-specific and old or unrelated selections cannot populate the form',()=>{
      const viko=helper.requestProgrammes(catalogue,'211950810')
      assert.ok(viko.length>0);assert.ok(viko.every(row=>row.institutionCode==='211950810'))
      assert.ok(helper.requestInstitutions(catalogue,'VU','university').some(row=>row.code==='211950810'))
      assert.equal(helper.requestInstitutions(catalogue).some(row=>row.code==='111967716'),false)
      assert.equal(helper.resolveRequestChoice(catalogue,{institutionCode:'111950581',programmeCode:programme.code}).programme,null)
      assert.equal(helper.resolveRequestChoice(catalogue,{institutionCode:'unknown',programmeCode:programme.code}),null)
      assert.equal(helper.resolveRequestChoice(catalogue,{...choice,programmeCode:''}).programme,null)
      assert.equal(helper.resolveRequestChoice(catalogue,choice).programme.code,programme.code)
      assert.deepEqual(helper.initialRequestChoice(catalogue,{institutionCode:'',programmeCode:programme.code}),choice)
      assert.equal(helper.resolveRequestChoice(catalogue,{institutionCode:'111965131',programmeCode:'6531BX028'}),null)
      assert.deepEqual(helper.requestInstitutions(catalogue,'','college'),[])
    })
    await suite.test('programme choice displays verified details and stable codes in English and Lithuanian',()=>{
      const props={data:catalogue,value:choice,onChange(){}}
      i18n.setLanguage('en');const english=render(Picker,props)
      assert.match(english,/value="6121BX006" selected/);assert.match(english,/Faculty of Mathematics and Informatics/)
      assert.match(english,/<dd>Level 6<\/dd>/);assert.match(english,/Bachelor of Computing/)
      const facultySelect=english.match(/<select[^>]*id="request-reference-faculty"[\s\S]*?<\/select>/)?.[0];assert.ok(facultySelect);assert.doesNotMatch(facultySelect,/Faculty of Informatics/)
      assert.match(english,/does not send the request to that institution/)
      i18n.setLanguage('lt');const lithuanian=render(Picker,props)
      assert.match(lithuanian,/value="6121BX006" selected/);assert.match(lithuanian,/Matematikos ir informatikos fakultetas/)
      assert.match(lithuanian,/<dd>6 lygis<\/dd>/);assert.ok(lithuanian.includes(programme.nameLt));assert.match(lithuanian,/Jūsų institucija/)
      assert.deepEqual(props.value,choice);i18n.setLanguage('en')
      const manual=render(Picker,{...props,manual:true});assert.doesNotMatch(manual,/id="request-programme-choice"|request-programme-details/);assert.match(manual,/Institution \(optional\)/)
      const removed=render(Picker,{...props,value:{institutionCode:'111965131',programmeCode:'6531BX028'}})
      assert.doesNotMatch(removed,/national curricula|Private colleges|value="111965131"/)
    })
    await suite.test('catalogue cards link directly to a preselected student request',async()=>{
      const {CatalogueContent}=await server.ssrLoadModule('/src/pages/QualificationCatalogue.tsx')
      const html=render(CatalogueContent,{data:catalogue},'/catalogue?view=programmes&q=6121BX006')
      assert.match(html,/href="\/student\/requests\?programme=6121BX006&amp;institution=211950810"/)
      assert.match(html,/Request a document/)
    })
    await suite.test('administrator suggestions use exact awards and leave unknown awards blank',async()=>{
      const {default:Issue}=await server.ssrLoadModule('/src/components/IssueCredentialForm.tsx')
      const reference={version:1,retrievedOn:catalogue.metadata.retrievedOn,relation:'institution-programme',institution:catalogue.institutions.find(row=>row.code===choice.institutionCode),programme}
      const request={id:'fixture',user_id:'owner',student_email:'owner@fixture.test',request_type:'degree',full_name:'Actual student name',programme:programme.nameLt,student_number:'ID-01',catalogue_reference:reference}
      const html=render(Issue,{credentialRequest:request})
      assert.match(html,/value="Bachelor of Computing"/);assert.match(html,/<option value="EQF 6" selected/)
      assert.match(html,/<input[^>]*id="issue-institution"[^>]*readonly=""[^>]*value="Vilnius University VU"/)
      const manual=render(Issue)
      assert.match(manual,/<input[^>]*id="issue-institution"[^>]*required=""[^>]*value=""/)
      const unknown=render(Issue,{credentialRequest:{...request,catalogue_reference:{...reference,programme:{...programme,award:null,eqf:null}}}})
      assert.match(unknown,/<input[^>]*id="issue-degree"[^>]*value=""/)
      assert.match(unknown,/<option value="" selected="">Not specified/)
      const enrolment=render(Issue,{credentialRequest:{...request,request_type:'enrolment'}});assert.doesNotMatch(enrolment,/id="issue-degree"|id="issue-level"/)
    })
  } finally {await server.close();delete globalThis.localStorage}
})
