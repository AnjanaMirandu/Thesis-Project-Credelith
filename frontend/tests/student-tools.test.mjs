import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'

test('student tools keep request updates and printable selections within their privacy boundaries',async suite=>{
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  const now='2026-11-11T12:00:00Z'
  try {
    const updates=await server.ssrLoadModule('/src/lib/requestUpdates.ts')
    const summary=await server.ssrLoadModule('/src/lib/recordSummary.ts')
    const sharing=await server.ssrLoadModule('/src/lib/sharing.ts')
    const deadlines=await server.ssrLoadModule('/src/lib/studyDeadline.ts')
    const plan=await server.ssrLoadModule('/src/lib/studyPlan.ts')
    const i18n=await server.ssrLoadModule('/src/lib/i18n.ts')
    const credential={id:'document-a',user_id:'student-a',payload_json:'{"studentId":"WITHHELD-ID"}',issued_at:now,expires_at:null,revoked:0}
    const request={id:'request-a',user_id:'student-a',status:'fulfilled',credential_id:credential.id,resolved_at:now,created_at:now,programme:'Computing'}
    const link={id:'receipt-a',credential_id:credential.id,created_at:now,expires_at:'2026-11-12T12:00:00Z',single_use:false,used:false,cancelled_at:null,status:'active',purpose:'degree',url:'/verify/SECRET-BEARER-TOKEN',attributes:[{attribute_name:'degree',attribute_value:'Bachelor <img src=x onerror=alert(1)> & qualification'}]}
    await suite.test('updates require the current owner and an active issued document, while declines remain visible',()=>{
      const requests=[request,{...request,id:'other',user_id:'student-b'},{...request,id:'pending',status:'pending'},{...request,id:'missing',credential_id:'missing'},{...request,id:'declined',status:'declined',credential_id:null}]
      assert.deepEqual(updates.documentRequestUpdates(requests,[credential],'student-a',Date.parse(now)).map(r=>r.id),['request-a','declined'])
      for(const changed of [{...credential,user_id:'student-b'},{...credential,revoked:1},{...credential,expires_at:'2026-11-10T12:00:00Z'},{...credential,expires_at:'invalid'}])assert.deepEqual(updates.documentRequestUpdates([request],[changed],'student-a',Date.parse(now)),[])
      assert.notEqual(updates.requestUpdateKey(request),updates.requestUpdateKey({...request,resolved_at:'2026-11-11T13:00:00Z'}))
      for(const value of [null,'bad','{}','[1,null,{}]'])assert.deepEqual(updates.readDismissedUpdates(value),[])
    })
    await suite.test('printed summaries escape record text and exclude bearer links and unselected information in both languages',()=>{
      for(const language of ['en','lt']) {
        i18n.setLanguage(language)
        const html=summary.recordSummaryHtml(link,now)
        assert.match(html,/Bachelor &lt;img src=x onerror=alert\(1\)&gt; &amp; qualification/)
        assert.doesNotMatch(html,/SECRET-BEARER-TOKEN|\/verify\/|WITHHELD-ID|<img|<script|src="https:/)
        assert.match(html,/receipt-a/)
        assert.match(html,new RegExp('lang="'+language+'"'))
      }
      i18n.setLanguage('en')
      assert.match(summary.recordSummaryHtml({...link,cancelled_at:now},now),/Cancelled/)
      assert.match(summary.recordSummaryHtml(link,'2026-11-13T12:00:00Z'),/Link expired/)
      assert.match(summary.recordSummaryHtml(link,now),/not an official university diploma/)
    })
    await suite.test('sharing messages use only the chosen link and lifetime; identity reminders respect the selection',()=>{
      const payload={degree:'Bachelor',fullName:'PRIVATE-NAME',studentId:'PRIVATE-ID',programme:'Computing',email:'PRIVATE-EMAIL'}
      assert.deepEqual(sharing.selectedIdentityFields(sharing.selectedDisclosures(payload,{degree:true,studentId:true,fullName:false,email:false})),['studentId'])
      assert.deepEqual(sharing.selectedIdentityFields(sharing.selectedDisclosures(payload,sharing.presetSelection(payload,'degree'))),[])
      assert.deepEqual(sharing.selectedIdentityFields([{attribute_name:'student_id'},{attribute_name:'dateOfBirth'},{attribute_name:'programme'}]),['student_id','dateOfBirth'])
      for(const language of ['en','lt']) {
        i18n.setLanguage(language)
        const message=sharing.sharingMessage('https://fixture.invalid/verify/selected',link.expires_at,true)
        assert.match(message,/https:\/\/fixture.invalid\/verify\/selected/)
        assert.doesNotMatch(message,/PRIVATE-NAME|PRIVATE-ID|PRIVATE-EMAIL|\{date\}|\{url\}/)
        assert.ok(message.includes(i18n.t('This is a single-use link. Please open it only when you are ready to check the record.')))
        assert.ok(!sharing.sharingMessage('https://fixture.invalid/verify/selected',link.expires_at,false).includes(i18n.t('This is a single-use link. Please open it only when you are ready to check the record.')))
      }
      i18n.setLanguage('en')
    })
    await suite.test('personal deadlines preserve old plans, reject impossible dates and retain the storage whitelist',()=>{
      const data=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8')),p=data.programmes[0]
      const entry={institutionCode:p.institutionCode,programmeCode:p.code,status:'preparing'}
      assert.deepEqual(plan.decodeStudyPlan({version:1,entries:[entry]},data),[entry])
      for(const deadline of ['2026-02-29','2026-13-01','2026-04-31','2026-11-11T00:00:00Z','not a date',null,{},'1999-12-31']) {
        assert.equal(deadlines.validDeadline(deadline),false)
        assert.deepEqual(plan.decodeStudyPlan({version:1,entries:[{...entry,deadline,fullName:'PRIVATE',sharingToken:'SECRET'}]},data),[entry])
      }
      const saved=JSON.parse(plan.serialiseStudyPlan([{...entry,deadline:'2028-02-29',fullName:'PRIVATE',sharingToken:'SECRET'}],data))
      assert.deepEqual(saved.entries,[{...entry,deadline:'2028-02-29'}])
      const localNoon=new Date(2026,10,11,12)
      assert.equal(deadlines.deadlineDays('2026-11-10',localNoon),-1)
      assert.equal(deadlines.deadlineDays('2026-11-11',localNoon),0)
      assert.equal(deadlines.deadlineDays('2026-11-12',localNoon),1)
    })
    await suite.test('calendar downloads use all-day dates, escape source text and fold UTF-8 without adding attendees',()=>{
      const entry={institutionCode:'university',programmeCode:'programme',deadline:'2026-12-31'}
      const name='Žinių, komunikacijos; studijos '+('ą'.repeat(80))+'\r\nATTENDEE:malicious@example.invalid'
      const calendar=deadlines.deadlineCalendar(entry,name,'University','https://fixture.invalid/admissions',new Date(now))
      const unfolded=calendar.replace(/\r\n /g,'')
      assert.match(unfolded,/DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/)
      assert.match(unfolded,/TRIGGER:-P1D/)
      assert.match(unfolded,/DTSTAMP:20261111T120000Z/)
      assert.match(unfolded,/Žinių\\, komunikacijos\\; studijos/)
      assert.doesNotMatch(calendar,/\r\nATTENDEE:|\r\nORGANIZER:/)
      assert.equal((calendar.match(/\r\nBEGIN:VEVENT/g)||[]).length,1)
      for(const line of calendar.split('\r\n'))assert.ok(Buffer.byteLength(line,'utf8')<=75,line)
      assert.doesNotMatch(deadlines.deadlineCalendar(entry,'Programme','University','javascript:alert(1)',new Date(now)),/javascript:/)
      assert.throws(()=>deadlines.deadlineCalendar({...entry,deadline:'2026-02-29'},'Programme','University','',new Date(now)))
    })
    await suite.test('new student-facing labels have Lithuanian translations with matching parameters',()=>{
      const files=['translations-lt.json','discovery-lt.json','university-decisions-lt.json','student-tools-lt.json']
      const dictionary=Object.assign({},...files.map(file=>JSON.parse(fs.readFileSync('src/data/'+file,'utf8'))))
      const additions=JSON.parse(fs.readFileSync('src/data/student-tools-lt.json','utf8'))
      const parameters=value=>[...value.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort()
      for(const [key,value] of Object.entries(additions)) {assert.ok(value.trim());assert.deepEqual(parameters(key),parameters(value),key);assert.doesNotMatch(value,/\uFFFD|Ã|â€/);assert.equal((value.match(/\?/g)||[]).length,(key.match(/\?/g)||[]).length,key)}
      for(const file of ['components/ProgrammeNextSteps.tsx','components/RequestUpdates.tsx','components/SharingMessage.tsx','components/SharingIdentityReminder.tsx','components/StudyDeadline.tsx','lib/recordSummary.ts','lib/studyDeadline.ts']) {
        const source=ts.createSourceFile(file,fs.readFileSync('src/'+file,'utf8'),ts.ScriptTarget.Latest,true)
        function visit(node) {if(ts.isCallExpression(node)&&node.expression.getText(source)==='t'&&ts.isStringLiteral(node.arguments[0]))assert.ok(dictionary[node.arguments[0].text],node.arguments[0].text);ts.forEachChild(node,visit)}
        visit(source)
      }
    })
  }finally{await server.close()}
})
