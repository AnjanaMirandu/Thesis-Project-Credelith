import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'
import ts from 'typescript'

test('Lithuania study discovery connects research to private credential sharing',async suite=>{
  const previous=globalThis.localStorage
  globalThis.localStorage={getItem(){return null}}
  const data=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try{
    const discovery=await server.ssrLoadModule('/src/lib/discovery.ts'),subjects=await server.ssrLoadModule('/src/lib/studySubjects.ts'),helper=await server.ssrLoadModule('/src/lib/studyOptions.ts'),i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    const {DiscoveryHomeContent:Home}=await server.ssrLoadModule('/src/pages/LandingPage.tsx'),{StudyOptionsContent:Finder}=await server.ssrLoadModule('/src/pages/StudyOptions.tsx'),{UniversitiesContent:Directory}=await server.ssrLoadModule('/src/pages/Universities.tsx'),{ProgrammeDetailContent:Detail,UniversityDetailContent:University}=await server.ssrLoadModule('/src/pages/StudyDetail.tsx'),{StudyWorkspaceContext}=await server.ssrLoadModule('/src/lib/StudyWorkspace.tsx')
    const render=(Page,props={},route='/',context)=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},context?createElement(StudyWorkspaceContext.Provider,{value:context},createElement(Page,{data,...props})):createElement(Page,{data,...props})))
    const p=data.programmes.find(p=>p.code==='6121BX006'),i=data.institutions.find(i=>i.code===p.institutionCode)
    await suite.test('browse groups cover each published university programme without inventing programmes',()=>{
      const results=discovery.discoveryResults(data)
      assert.equal(results.length,data.programmes.length)
      assert.equal(discovery.discoveryUniversities(data).length,17)
      for(const row of results)assert.equal(subjects.studySubjects.filter(s=>subjects.inStudySubject(row.programme,s.id)).length,1,row.programme.field)
      assert.deepEqual(discovery.discoveryResults(data,{subject:'unrecognised-subject'}),[])
    })
    await suite.test('subject, university, location, language, duration and level filters intersect with programme identity intact',()=>{
      const filters={subject:'computing',institution:i.code,city:subjects.universityLocation(i),level:p.level,language:p.languages[0],duration:p.duration}
      const rows=discovery.discoveryResults(data,filters)
      assert.ok(rows.some(row=>row.programme.code===p.code))
      assert.ok(rows.every(row=>row.institution.code===i.code&&row.programme.level===p.level&&row.programme.duration===p.duration&&row.programme.languages.includes(p.languages[0])&&subjects.inStudySubject(row.programme,'computing')))
      assert.deepEqual(discovery.discoveryResults(data,{...filters,city:'not-a-city'}),[])
      assert.deepEqual(discovery.discoveryResults(data,{institution:'unknown'}),[])
      const result=discovery.discoveryResults(data,{query:'computer science'})
      const scores=result.map(row=>helper.programmeMatch(row.programme,'computer science').score)
      assert.deepEqual(scores,[...scores].sort((a,b)=>b-a))
    })
    await suite.test('stale colleges and mismatched programme/university paths cannot become discovery profiles',()=>{
      const college={...i,code:'college',group:'college'},course={...p,code:'college-course',institutionCode:'college',studyType:'College studies'}
      const stale={...data,institutions:[...data.institutions,college],programmes:[...data.programmes,course]}
      assert.equal(discovery.discoveryRecord(stale,'college','college-course'),null)
      assert.equal(discovery.discoveryRecord(data,'111950581',p.code),null)
      assert.equal(discovery.discoveryUniversities(stale).length,17)
      const invalid=render(Detail,{institutionCode:'111950581',programmeCode:p.code})
      assert.match(invalid,/Study option not found/);assert.doesNotMatch(invalid,/Request a document|Save to study plan/)
      assert.equal(discovery.discoveryRecord(data,i.code,p.code).programme,p)
    })
    await suite.test('home and directory offer real discovery routes, source totals and explicit wallet access',()=>{
      const home=render(Home)
      assert.match(home,/Find programmes/);assert.match(home,/href="\/study-options\?subject=computing"/)
      assert.match(home,/href="\/universities"/);assert.match(home,/href="\/student\/credentials"/)
      assert.ok(home.includes(String(data.programmes.length)));assert.match(home,/Dated reference catalogue/)
      assert.doesNotMatch(home,/type="file"|acceptance rate|match percentage/i)
      const directory=render(Directory,{},'/universities?q=VU')
      assert.match(directory,new RegExp('href="/universities/'+i.code+'"'))
      assert.match(render(Directory,{},'/universities?city=not-a-city'),/No matching universities/)
    })
    await suite.test('results paginate programmes and show labelled related matches while empty filters have recovery',()=>{
      const first=render(Finder,{},'/study-options'),second=render(Finder,{},'/study-options?page=2')
      const codes=html=>[...html.matchAll(/data-programme="([^"]+)"/g)].map(match=>match[1])
      assert.equal(codes(first).length,12);assert.equal(codes(second).length,12)
      assert.ok(codes(first).every(code=>!codes(second).includes(code)))
      const related=render(Finder,{},'/study-options?q=computer%20science')
      assert.match(related,/Related computing subject; review the programme details/)
      assert.match(render(Finder,{},'/study-options?subject=unknown'),/No matching programmes/)
    })
    await suite.test('programme and university profiles link to official sources and retain record-request boundaries',()=>{
      const detail=render(Detail,{institutionCode:i.code,programmeCode:p.code})
      assert.match(detail,/Programme overview/);assert.match(detail,/240 ECTS/);assert.match(detail,/Official admissions guide/)
      assert.match(detail,/Fees, deadlines and entry requirements are not inferred/)
      assert.match(detail,new RegExp('/student/requests\\?programme='+p.code+'&amp;institution='+i.code))
      assert.match(detail,/They are not admission applications/)
      assert.doesNotMatch(detail,/type="file"|type="email"|Tuition fee:.*\d/)
      const profile=render(University,{institutionCode:i.code})
      assert.match(profile,/Faculties &amp; academic units/);assert.match(profile,/Listing does not mean an institution is connected as a credential issuer/)
      assert.match(profile,new RegExp('/study-options\\?institution='+i.code))
    })
    await suite.test('shared shortlist and comparison state appear on linked pages without uploading personal information',()=>{
      const noop=()=>{},context={entries:[[{programmeCode:p.code,institutionCode:i.code,status:'researching'}],noop],remember:[false,noop],ready:[true,noop],storageError:['',noop],comparison:[[`${i.code}:${p.code}`],noop]}
      const finder=render(Finder,{},'/study-options?q='+p.code,context),detail=render(Detail,{institutionCode:i.code,programmeCode:p.code},subjects.programmePath(p),context)
      for(const html of [finder,detail]){assert.match(html,/Saved to study plan/);assert.match(html,/Remove from comparison/);assert.match(html,/Compare selected/);assert.match(html,/href="\/study-options#study-comparison"/)}
      assert.match(finder,/Remember this plan on this device/)
      const remember=finder.match(/<label class="study-remember"><input[^>]*>/)?.[0]
      assert.ok(remember);assert.doesNotMatch(remember,/checked/)
      assert.match(finder,new RegExp('href="'+subjects.programmePath(p)+'"'))
    })
    await suite.test('new content has complete Lithuanian text and matching translation parameters',()=>{
      const dictionary={...JSON.parse(fs.readFileSync('src/data/translations-lt.json','utf8')),...JSON.parse(fs.readFileSync('src/data/discovery-lt.json','utf8')),...JSON.parse(fs.readFileSync('src/data/university-decisions-lt.json','utf8'))}
      const variables=value=>[...value.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort()
      for(const [key,value] of Object.entries(JSON.parse(fs.readFileSync('src/data/discovery-lt.json','utf8')))){assert.ok(value.trim());assert.deepEqual(variables(key),variables(value),key)}
      for(const file of ['pages/LandingPage.tsx','pages/StudyOptions.tsx','pages/Universities.tsx','pages/StudyDetail.tsx','components/StudyDiscoveryUI.tsx','lib/studySubjects.ts']){
        const source=ts.createSourceFile(file,fs.readFileSync('src/'+file,'utf8'),ts.ScriptTarget.Latest,true)
        function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(source)==='t'&&ts.isStringLiteral(node.arguments[0]))assert.ok(dictionary[node.arguments[0].text],node.arguments[0].text);if(ts.isPropertyAssignment(node)&&['label','title','text','all'].includes(node.name.getText(source))&&ts.isStringLiteral(node.initializer))assert.ok(dictionary[node.initializer.text],node.initializer.text);ts.forEachChild(node,visit)}visit(source)
      }
      i18n.setLanguage('lt')
      const home=render(Home),detail=render(Detail,{institutionCode:i.code,programmeCode:p.code})
      assert.match(home,/Studijos Lietuvoje/);assert.match(home,/Ieškoti programų/);assert.match(detail,/Programos apžvalga/);assert.ok(detail.includes(p.nameLt))
      assert.doesNotMatch(detail,/Programme overview|Admissions &amp; practical details|Save to study plan/)
      i18n.setLanguage('en')
    })
  }finally{await server.close();globalThis.localStorage=previous}
})
