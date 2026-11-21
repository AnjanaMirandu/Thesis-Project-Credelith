import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('study discovery supports private planning without treating plans as academic records',async suite=>{
  globalThis.localStorage={getItem(){return null}}
  const data=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try{
    const helper=await server.ssrLoadModule('/src/lib/studyOptions.ts'),storage=await server.ssrLoadModule('/src/lib/studyPlan.ts'),i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    await suite.test('computer science can discover labelled related subjects without changing exact programme identity',()=>{
      const results=helper.studyProviders(data,{query:'computer science',level:'Bachelor',language:'English'})
      assert.ok(results.length>1)
      for(const row of results)for(const p of row.programmes){assert.equal(p.institutionCode,row.institution.code);assert.equal(p.level,'Bachelor');assert.ok(p.languages.includes('English'));assert.ok(helper.programmeMatch(p,'computer science'))}
      assert.ok(results.some(row=>row.programmes.some(p=>helper.programmeMatch(p,'computer science').score===1)))
      const exact=helper.studyProviders(data,{query:'6121BX006'});assert.equal(exact.length,1);assert.deepEqual(exact[0].programmes.map(p=>p.code),['6121BX006'])
      const relatedOnly=results.flatMap(row=>row.programmes).find(p=>helper.programmeMatch(p,'computer science').score===1)
      assert.equal(helper.programmeMatch(relatedOnly,'computer science',false),null)
      assert.equal(helper.programmeMatch({...relatedOnly,name:'Nursing',nameLt:'Slauga',field:'Health sciences',fieldLt:'Sveikatos mokslai',subfield:'Nursing',subfieldLt:'Slauga',award:'Nursing',awardFamily:'Bachelor degree'},'computer science'),null)
    })
    await suite.test('alphabetical ordering uses provider registry names and keeps unknown guides explicit',()=>{
      const rows=helper.studyProviders(data,{query:'informatics',sort:'alphabetical'});assert.ok(rows.length)
      assert.deepEqual(rows.map(row=>row.institution.name),[...rows].map(row=>row.institution.name).sort((a,b)=>a.localeCompare(b,'lt')))
      assert.equal(helper.admissionsGuide('unknown'),null)
    })
    await suite.test('all included institutions have attributed HTTPS admissions guides on their own domains',()=>{
      const officialDomains=['ism.lt','ksu.lt','uwb.edu.pl','lka.lt','ktu.edu','ku.lt','lmta.lt','lsu.lt','lsmu.lt','mruni.eu','ehuniversity.lt','lcc.lt','vda.lt','vilniustech.lt','seminarija.lt','vu.lt','vdu.lt']
      for(const [index,i] of data.institutions.entries()){const guide=helper.admissionsGuide(i.code);assert.ok(guide,i.code);const url=new URL(guide.url);assert.equal(url.protocol,'https:');assert.ok(url.hostname===officialDomains[index]||url.hostname.endsWith('.'+officialDomains[index]),i.code);assert.equal(url.username,'');assert.equal(url.password,'')}
      assert.equal(helper.admissionsCheckedOn,'2026-11-04')
    })
    await suite.test('saved plans whitelist exact university/programme IDs and fixed statuses, discard personal data and reject malformed inputs',()=>{
      const p=data.programmes[0],entry={programmeCode:p.code,institutionCode:p.institutionCode,status:'researching',studentId:'PRIVATE-STUDENT-ID',fullName:'PRIVATE-NAME',transcript:'PRIVATE-TRANSCRIPT'}
      const values={version:1,entries:[entry,entry,{...entry,programmeCode:'unknown'},{...entry,institutionCode:'other'},{...entry,status:'__proto__'},{status:'researching'},null]}
      const decoded=storage.decodeStudyPlan(values,data);assert.deepEqual(decoded,[{programmeCode:p.code,institutionCode:p.institutionCode,status:'researching'}])
      const saved=storage.serialiseStudyPlan([entry],data);assert.doesNotMatch(saved,/PRIVATE|studentId|fullName|transcript/)
      assert.deepEqual(storage.decodeStudyPlan(JSON.parse(saved),data),decoded)
      for(const value of [null,{},[],{version:2,entries:[entry]},{version:1,entries:'bad'},{version:1,entries:[{...entry,status:['researching']}]},{version:1,entries:[{...entry,status:{toString:1,valueOf:1}}]}])assert.deepEqual(storage.decodeStudyPlan(value,data),[])
      const many=data.programmes.slice(0,20).map(p=>({programmeCode:p.code,institutionCode:p.institutionCode,status:'submitted'}));assert.equal(storage.decodeStudyPlan({version:1,entries:many},data).length,12)
    })
    await suite.test('the finder explains privacy, admissions boundaries and links back to controlled credential sharing in both languages',async()=>{
      const {StudyOptionsContent}=await server.ssrLoadModule('/src/pages/StudyOptions.tsx')
      const render=()=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:['/study-options?q=6121BX006']},createElement(StudyOptionsContent,{data})))
      const en=render();assert.match(en,/without an account, student ID/);assert.match(en,/Official admissions guide/);assert.match(en,/does not submit applications/);assert.match(en,/Remember this plan on this device/);assert.match(en,/href="\/student\/credentials"/);assert.doesNotMatch(en,/type="file"|student-number|passport-number|<input[^>]*name="fullName"/)
      i18n.setLanguage('lt');const lt=render();assert.match(lt,/Mano studijų planas/);assert.match(lt,/Oficiali priėmimo informacija/);i18n.setLanguage('en')
    })
  }finally{await server.close();delete globalThis.localStorage}
})
