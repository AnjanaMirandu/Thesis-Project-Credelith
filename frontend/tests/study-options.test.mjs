import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('programme-first study discovery preserves provider identity and ranking scope',async suite=>{
  globalThis.localStorage={getItem(){return null}}
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const data=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  try {
    const helper=await server.ssrLoadModule('/src/lib/studyOptions.ts')
    const request=await server.ssrLoadModule('/src/lib/requestCatalogue.ts')
    const i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    const {StudyOptionsContent}=await server.ssrLoadModule('/src/pages/StudyOptions.tsx')
    const {default:Picker}=await server.ssrLoadModule('/src/components/RequestCataloguePicker.tsx')
    const {default:Insight}=await server.ssrLoadModule('/src/components/InstitutionInsight.tsx')
    const render=(component,props,route='/')=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(component,props)))
    await suite.test('subject search finds multiple institutions without institution selection, in both languages',()=>{
      for(const query of ['informatics','informatika','economics']) {
        const matches=helper.studyProviders(data,{query})
        assert.ok(matches.length>1,query)
        assert.ok(matches.every(row=>row.programmes.every(p=>p.institutionCode===row.institution.code)))
      }
      const matches=helper.studyProviders(data,{query:'6121BX006'})
      assert.equal(matches.length,1);assert.equal(matches[0].institution.code,'211950810')
      assert.deepEqual(matches[0].programmes.map(p=>p.code),['6121BX006'])
      assert.deepEqual(helper.studyProviders(data,{query:'nonexistent-course-999'}),[])
    })
    await suite.test('level, provider type and language filters cannot leak other study routes',()=>{
      const matches=helper.studyProviders(data,{level:'Master',language:'English'})
      assert.ok(matches.length>0)
      assert.ok(matches.every(row=>row.institution.group==='university' && row.programmes.every(p=>p.level==='Master' && p.languages.includes('English'))))
      assert.deepEqual(helper.studyProviders(data,{group:'college'}),[])
      assert.deepEqual(helper.studyProviders(data,{level:'Professional bachelor'}),[])
      // Even a stale mixed-sector snapshot must not reintroduce removed providers or study types.
      const mixed={...data,institutions:[...data.institutions,{...data.institutions[0],code:'removed-college',group:'college'}],programmes:[...data.programmes,{...data.programmes[0],code:'removed-course',institutionCode:'removed-college',studyType:'College studies'},{...data.programmes[0],code:'university-college-course',studyType:'College studies'}]}
      assert.equal(helper.studyProviders(mixed).flatMap(row=>row.programmes).some(p=>['removed-course','university-college-course'].includes(p.code)),false)
      assert.ok(helper.studyProviders(data).every(row=>['Institution','Foreign university branch'].includes(row.institution.entryRole)))
      const p=helper.studyProviders(data,{query:'6121BX006'})[0].programmes[0]
      const url=new URL(helper.studyRequestLink(p),'https://example.test')
      assert.equal(request.resolveRequestChoice(data,{institutionCode:url.searchParams.get('institution'),programmeCode:url.searchParams.get('programme')}).programme.code,p.code)
    })
    await suite.test('evidence covers current universities and removes college ranking profiles',()=>{
      const roots=data.institutions.filter(i=>i.group==='university' && ['Institution','Foreign university branch'].includes(i.entryRole))
      assert.equal(roots.length,17)
      for(const i of roots) {
        const profile=helper.institutionInsight(i.code);assert.ok(profile,i.name)
        assert.ok(profile.en && profile.lt && /^https:\/\//.test(profile.source))
      }
      assert.deepEqual(helper.nationalRanking('211950810'),{position:1,group:'university'})
      assert.equal(helper.nationalRanking('111965131'),null)
      assert.equal(helper.institutionInsight('111965131'),null)
      assert.equal(helper.institutionInsight('291823650'),null)
      assert.equal('privateCollegePositions' in helper.insights,false)
      assert.equal(helper.institutionInsight('unknown'),null)
      assert.equal(helper.nationalRanking('unknown'),null)
    })
    await suite.test('request search is enabled before institution choice; study pages expose evidence in English and Lithuanian',()=>{
      i18n.setLanguage('en')
      const picker=render(Picker,{data,value:{institutionCode:'',programmeCode:''},onChange(){}})
      const input=picker.match(/<input[^>]*id="request-course-search"[^>]*>/)?.[0]
      assert.ok(input);assert.doesNotMatch(input,/disabled/)
      assert.ok(picker.indexOf('id="request-course-search"')<picker.indexOf('id="request-institution"'))
      const page=render(StudyOptionsContent,{data},'/study-options?q=6121BX006')
      assert.match(page,/Software Engineering/);assert.match(page,/Lithuania #1/)
      assert.match(page,/Universities · overall/);assert.match(page,/Reitingai 2026/)
      assert.match(page,/2026-10-30/);assert.match(page,/does not confirm an open intake/)
      assert.doesNotMatch(page,/get\.data\.gov\.lt/)
      const unknownPage=render(Insight,{code:'300548028'})
      assert.match(unknownPage,/National position not verified/)
      assert.doesNotMatch(page,/Private colleges|College-study providers|study-type/)
      i18n.setLanguage('lt')
      const lt=render(StudyOptionsContent,{data},'/study-options?q=6121BX006')
      assert.match(lt,/Pradėkite nuo to, ką norite studijuoti/)
      assert.match(lt,/1 vieta Lietuvoje/);assert.doesNotMatch(lt,/Compare programme|What the institution offers/)
      i18n.setLanguage('en')
    })
  } finally {await server.close();delete globalThis.localStorage}
})
