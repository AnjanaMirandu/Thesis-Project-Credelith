import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('catalogue links identify the correct institution and programme',async suite=>{
  const catalogue=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  const published=JSON.parse(fs.readFileSync('src/data/catalogue-links.json','utf8'))
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const render=(Component,props,route='/catalogue')=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(Component,props)))
  try {
    const links=await server.ssrLoadModule('/src/lib/catalogueLinks.ts')
    const i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    i18n.setLanguage('en')
    const {CatalogueContent}=await server.ssrLoadModule('/src/pages/QualificationCatalogue.tsx')
    await suite.test('every higher-education entry points to its own published AIKOS identifier',()=>{
      const entries=catalogue.institutions.filter(row=>row.group!=='school')
      assert.equal(entries.length,17)
      for(const entry of entries){
        const source=links.institutionSource(entry.code),url=new URL(source.href)
        assert.equal(source.kind,'record');assert.equal(url.hostname,'www.aikos.smm.lt')
        assert.equal(url.searchParams.get('o'),'INST');assert.equal(url.searchParams.get('key'),String(entry.registryId))
      }
      assert.equal(new URL(links.institutionSource('111968775').href).searchParams.get('f'),'InstEn')
    })
    await suite.test('all programmes resolve to their exact record, their own institution list or an honestly labelled dataset',()=>{
      const byCode=new Map(catalogue.programmes.map(row=>[row.code,row]))
      assert.ok(Object.keys(published.programmes).length>0)
      for(const [code,record] of Object.entries(published.programmes)){
        assert.equal(byCode.get(code)?.institutionCode,record.institutionCode)
        const url=new URL(record.url)
        assert.equal(url.protocol,'https:');assert.equal(url.hostname,'www.aikos.smm.lt')
        assert.equal(url.searchParams.get('o'),'PROG');assert.match(url.searchParams.get('key'),/^\d+$/)
      }
      const counts={record:0,list:0,dataset:0}
      for(const row of catalogue.programmes){
        const source=links.programmeSource(row.code,row.institutionCode)
        counts[source.kind]++
        assert.doesNotMatch(source.href,/get\.data\.gov\.lt/)
        if(source.kind==='list'){
          const institution=catalogue.institutions.find(entry=>entry.code===row.institutionCode)
          assert.equal(new URL(source.href).searchParams.get('key'),String(institution.registryId))
          assert.equal(source.label,'Institution programmes (AIKOS)')
        }
        if(source.kind==='dataset')assert.equal(source.href,links.programmeDataset)
      }
      assert.equal(counts.record,Object.keys(published.programmes).length);assert.ok(counts.list>0);assert.equal(counts.record+counts.list+counts.dataset,catalogue.programmes.length)
      const code=Object.keys(published.programmes)[0]
      assert.notEqual(links.programmeSource(code,'unrelated-institution').href,published.programmes[code].url)
      assert.equal(links.programmeSource(code,'unrelated-institution').kind,'dataset')
    })
    await suite.test('retired domains and the archived academy home are replaced without changing institution identities',()=>{
      const byCode=new Map(catalogue.institutions.map(entry=>[entry.code,entry]))
      assert.equal(byCode.get('300975749').website,'https://wilno.uwb.edu.pl/en/')
      assert.equal(byCode.get('300548028').website,'https://en.ehuniversity.lt/')
      assert.equal(byCode.get('111950624').website,'https://lmta.lt/')
      assert.equal(byCode.has('111960928'),false)
      assert.equal(byCode.get('211951150').unitsSource,'https://www.ku.lt/en/university/structure-1-1')
      for(const entry of catalogue.institutions.filter(row=>row.group!=='school' && row.entryRole==='Institution'))assert.ok(entry.website,entry.code)
      assert.equal(catalogue.metadata.retrievedOn,'2026-10-29')
    })
    await suite.test('catalogue and existing request references never send a visitor to a machine API',async()=>{
      const {default:Reference}=await server.ssrLoadModule('/src/components/RequestCatalogueReference.tsx')
      const {default:Picker}=await server.ssrLoadModule('/src/components/RequestCataloguePicker.tsx')
      const programme=catalogue.programmes.find(row=>published.programmes[row.code])
      const institution=catalogue.institutions.find(row=>row.code===programme.institutionCode)
      const reference={version:1,retrievedOn:catalogue.metadata.retrievedOn,relation:'institution-programme',institution,programme}
      const original=JSON.stringify(reference)
      const pages=[render(CatalogueContent,{data:catalogue}),render(CatalogueContent,{data:catalogue},'/catalogue?type=school'),render(CatalogueContent,{data:catalogue},'/catalogue?view=programmes'),render(Reference,{reference}),render(Picker,{data:catalogue,value:{institutionCode:institution.code,programmeCode:programme.code},onChange(){}})]
      for(const html of pages){
        assert.doesNotMatch(html,/href="https:\/\/get\.data\.gov\.lt/)
        assert.doesNotMatch(html,/href="https:\/\/(www\.)?uwb\.lt/)
        for(const anchor of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g))assert.match(anchor[0],/rel="noopener noreferrer"/)
      }
      assert.equal(JSON.stringify(reference),original)
      i18n.setLanguage('lt')
      const lithuanian=render(Reference,{reference})
      assert.match(lithuanian,/Studijų programos įrašas \(AIKOS\)/)
      assert.ok(lithuanian.includes(links.programmeSource(programme.code,institution.code).href.replaceAll('&','&amp;')))
      i18n.setLanguage('en')
    })
  } finally {await server.close()}
})
