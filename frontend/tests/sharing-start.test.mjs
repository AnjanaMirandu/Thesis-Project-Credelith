import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('sharing entry reflects issued documents and review status without creating false credentials',async suite=>{
  globalThis.localStorage={getItem(){return null}}
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try {
    const {default:Start}=await server.ssrLoadModule('/src/components/SharingStart.tsx')
    const {setLanguage}=await server.ssrLoadModule('/src/lib/i18n.ts')
    const now=Date.parse('2026-10-31T12:00:00Z')
    const document={id:'issued-fixture',user_id:'student',payload_json:JSON.stringify({degree:'Bachelor of Computing',programme:'Computing',university:'Fixture University',studentId:'PRIVATE-ID'}),issued_at:'2026-10-30T12:00:00Z',expires_at:null,revoked:0}
    const render=(props)=>renderToStaticMarkup(createElement(MemoryRouter,{},createElement(Start,{credentials:[],requests:[],now,...props})))
    await suite.test('empty wallets offer a request instead of a choose-credential dead end',()=>{
      const html=render({});assert.match(html,/An issued document is needed first/);assert.match(html,/href="\/student\/requests"/);assert.doesNotMatch(html,/share-credential-choice|Choose details and create link/)
    })
    await suite.test('pending review is explicit and a submitted request never becomes shareable',()=>{
      const html=render({requests:[{id:'pending',status:'pending'},{id:'cancelled',status:'cancelled'}]})
      assert.match(html,/Your document is awaiting review/);assert.match(html,/Awaiting review: 1/);assert.match(html,/View my requests/);assert.doesNotMatch(html,/share-credential-choice|Choose details and create link/)
    })
    await suite.test('only usable issued documents appear in the selector and identity fields are not exposed',()=>{
      const html=render({credentials:[document,{...document,id:'revoked',revoked:1},{...document,id:'expired',expires_at:'2026-10-30T12:00:00Z'},{...document,id:'bad',expires_at:'bad-date'},{...document,id:'empty',payload_json:'{}'}]})
      assert.match(html,/value="issued-fixture" selected/);assert.match(html,/href="\/student\/credentials\/issued-fixture"/);assert.match(html,/Choose details and create link/)
      assert.doesNotMatch(html,/PRIVATE-ID|value="revoked"|value="expired"|value="bad"|value="empty"/)
    })
    await suite.test('unavailable and unresolved data have an honest recovery path',()=>{
      assert.match(render({credentials:[{...document,revoked:1}]}),/No documents are available to share/)
      const html=render({requestsUnavailable:true});assert.match(html,/Request status could not be checked/);assert.doesNotMatch(html,/Your document is awaiting review/)
      assert.match(render({credentials:[document],requestsUnavailable:true}),/Choose details and create link/)
    })
    await suite.test('review and selection states are translated in Lithuanian',()=>{
      setLanguage('lt')
      assert.match(render({requests:[{status:'pending'}]}),/Jūsų dokumento prašymas laukia peržiūros/)
      assert.match(render({credentials:[document]}),/Pasirinkti duomenis ir sukurti nuorodą/)
      setLanguage('en')
    })
  }finally{await server.close();delete globalThis.localStorage}
})
