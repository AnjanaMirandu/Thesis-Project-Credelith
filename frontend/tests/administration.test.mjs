import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('administrator entry and permission views distinguish host access from student sharing',async suite=>{
  globalThis.localStorage={getItem(){return null}}
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const render=(Page,props={},route='/')=>renderToStaticMarkup(createElement(MemoryRouter,{initialEntries:[route]},createElement(Page,props)))
  try{
    const {default:Login}=await server.ssrLoadModule('/src/pages/Login.tsx')
    const {default:Admin}=await server.ssrLoadModule('/src/pages/AdminDashboard.tsx')
    const {setLanguage}=await server.ssrLoadModule('/src/lib/i18n.ts')
    await suite.test('student and administrator sign-in are separate forms with distinct account labels',()=>{
      const student=render(Login,{},'/student/login');assert.match(student,/Student sign in/);assert.match(student,/Sign in to student wallet/);assert.match(student,/href="\/register"/);assert.doesNotMatch(student,/Administrator sign in|administrator or student|href="\/admin\/login"/)
      const admin=render(Login,{adminOnly:true},'/admin/login');assert.match(admin,/Administrator sign in/);assert.match(admin,/authorised administrator account/);assert.match(admin,/Sign in to administration/);assert.doesNotMatch(admin,/href="\/register"|Student sign in|href="\/student\/login"/)
    })
    await suite.test('administration exposes approval, link, audit and permission sections while protecting unloaded data',()=>{
      const html=render(Admin,{},'/admin?section=approvals');assert.match(html,/Administration centre/);assert.match(html,/aria-pressed="true">Sharing approvals/)
      for(const label of ['Sharing links','Activity log','Access permissions','Document requests','Student accounts'])assert.ok(html.includes(label))
      assert.match(html,/Loading your records/);assert.doesNotMatch(html,/No sharing requests in this view|No student accounts/)
    })
    await suite.test('administration and optional sharing review labels are localised',async()=>{
      setLanguage('lt');assert.match(render(Login,{adminOnly:true}),/Administratoriaus prisijungimas/);assert.match(render(Admin),/Administravimo centras/)
      const {default:Approvals}=await server.ssrLoadModule('/src/components/SharingApprovals.tsx');assert.match(render(Approvals),/neprivaloma|Neprivaloma/);setLanguage('en')
    })
  }finally{await server.close();delete globalThis.localStorage}
})
