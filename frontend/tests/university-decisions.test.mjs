import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router-dom'
import {createServer} from './helpers/server.mjs'
import react from '@vitejs/plugin-react'
import ts from 'typescript'

test('university decision evidence keeps fees, world rankings and student opinions distinct',async suite=>{
  const previous=globalThis.localStorage
  globalThis.localStorage={getItem(){return null}}
  const data=JSON.parse(fs.readFileSync('public/reference/education-catalogue.json','utf8'))
  const server=await createServer({configFile:false,plugins:[react()],server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try{
    const helper=await server.ssrLoadModule('/src/lib/universityDecisions.ts'),i18n=await server.ssrLoadModule('/src/lib/i18n.ts'),ui=await server.ssrLoadModule('/src/components/UniversityDecisionInfo.tsx')
    const evidence=helper.decisionEvidence
    const render=(Component,props)=>renderToStaticMarkup(createElement(MemoryRouter,{},createElement(Component,props)))
    const programme=(i,c)=>data.programmes.find(p=>p.institutionCode===i&&p.code===c)
    await suite.test('all 17 provider records have dated evidence and only verified programme pairings',()=>{
      assert.equal(evidence.version,1);assert.equal(evidence.checkedOn,'2026-11-07')
      assert.deepEqual(Object.keys(evidence.institutions).sort(),data.institutions.map(i=>i.code).sort())
      const records=Object.values(evidence.institutions)
      assert.equal(records.filter(i=>i.fees.length).length,14)
      assert.equal(records.filter(i=>i.globalRank).length,6)
      assert.equal(records.filter(i=>i.rating?.score!=null).length,12)
      for(const [code,record] of Object.entries(evidence.institutions)){
        assert.equal(new URL(record.tuitionUrl).protocol,'https:')
        for(const fee of record.fees){
          assert.ok(Object.hasOwn(evidence.feeSources,fee.source));assert.ok(Number.isFinite(fee.min)&&fee.min>0&&fee.max>=fee.min)
          assert.ok(['programme','level-range','level-rate','institution-charge'].includes(fee.scope))
          for(const id of fee.programmes||[]){const p=programme(code,id);assert.ok(p,code+':'+id);assert.ok(fee.levels.includes(p.level),id)}
        }
        if(record.globalRank){assert.equal(record.globalRank.edition,2027);assert.match(record.globalRank.rank,/^=?\d+(?:-\d+)?$/);const domain=new URL(record.globalRank.source).hostname;assert.ok(['www.topuniversities.com','www.timeshighereducation.com'].includes(domain))}
        if(record.rating){assert.equal(record.rating.scale,5);assert.ok(Number.isInteger(record.rating.reviewCount)&&record.rating.reviewCount>=0);assert.ok(record.rating.score===null?record.rating.reviewCount===0:record.rating.score>0&&record.rating.score<=5&&record.rating.reviewCount>0);assert.equal(new URL(record.rating.source).hostname,'www.mastersportal.com')}
      }
      for(const source of Object.values(evidence.feeSources)){assert.equal(new URL(source.url).protocol,'https:');assert.ok(['year','semester','unspecified'].includes(source.period));assert.ok(source.academicYear===null||/202[56]/.test(source.academicYear))}
    })
    await suite.test('programme-specific offers cannot leak to another course, level or institution',()=>{
      const bachelor=programme('211950810','6121BX006'),master=programme('211950810','6211BX006')
      assert.deepEqual(helper.tuitionOptions('211950810',bachelor).map(f=>f.min),[4201,4560])
      assert.deepEqual(helper.tuitionOptions('211950810',master).map(f=>f.min),[5641,6000])
      assert.deepEqual(helper.tuitionOptions('211950810',{...bachelor,code:'not-a-published-course'}),[])
      assert.deepEqual(helper.tuitionOptions('111950581',bachelor),[])
      assert.equal(helper.universityDecision('unknown'),null);assert.equal(helper.universityDecision('__proto__'),null)
      assert.equal(helper.tuitionSummary('211950810',bachelor).categories,2)
    })
    await suite.test('semester charges, unknown periods and source cohorts are never silently converted',()=>{
      const ism=programme('111963319','6121LX008')
      const summary=helper.tuitionSummary('111963319',ism)
      assert.equal(summary.min,3570);assert.equal(summary.max,3570);assert.equal(summary.source.period,'semester')
      const markup=render(ui.TuitionSummary,{code:'111963319',programme:ism})
      assert.match(markup,/per semester/);assert.doesNotMatch(markup,/7,140|per academic year/)
      const ku=render(ui.TuitionSummary,{code:'211951150',programme:programme('211951150','6121BX028')})
      assert.match(ku,/Payment period not stated/);assert.match(ku,/Academic year not stated/)
      const master=programme('111950581',data.programmes.find(p=>p.institutionCode==='111950581'&&p.level==='Master').code)
      const old=render(ui.TuitionFees,{data,code:'111950581',programme:master})
      assert.match(old,/2025\/2026/);assert.match(old,/later entrant cohort/)
    })
    await suite.test('reference ranges are labelled and staged medicine fees keep both yearly amounts',()=>{
      const ktu=data.programmes.find(p=>p.institutionCode==='111950581'&&p.level==='Bachelor')
      const range=render(ui.TuitionFees,{data,code:'111950581',programme:ktu})
      assert.match(range,/university reference ranges/);assert.match(range,/particular programme has not been verified/)
      const medicine=programme('302536989','6011GX001'),fees=helper.tuitionOptions('302536989',medicine)
      assert.equal(fees.length,1);assert.equal(fees[0].min,12800);assert.equal(fees[0].max,13300)
      const detail=render(ui.TuitionFees,{data,code:'302536989',programme:medicine})
      assert.match(detail,/Years 1–3: EUR 12,800 per year; years 4–6: EUR 13,300 per year/)
      assert.doesNotMatch(detail,/5,600|university reference ranges/)
    })
    await suite.test('overall rank bands, editions, review samples and missing scores remain honest',()=>{
      const vu=render(ui.UniversityMeasures,{code:'211950810'})
      assert.match(vu,/#=465/);assert.match(vu,/QS World University Rankings 2027/);assert.match(vu,/4\.2/);assert.match(vu,/74 reported reviews/);assert.match(vu,/2026-11-07/)
      const lsmu=render(ui.UniversityMeasures,{code:'302536989'})
      assert.match(lsmu,/#1001-1200/);assert.match(lsmu,/THE World University Rankings 2027/);assert.doesNotMatch(lsmu,/QS World University Rankings/)
      const small=render(ui.UniversityMeasures,{code:'111968775'});assert.match(small,/5 reported reviews/);assert.match(small,/Small review sample/)
      const none=render(ui.UniversityMeasures,{code:'111950624'});assert.match(none,/No published reviews/);assert.doesNotMatch(none,/0\.0|#0/)
      const unknown=render(ui.DecisionSummary,{code:'111950439'});assert.match(unknown,/Tuition fee not verified/);assert.match(unknown,/Global rank not verified/);assert.match(unknown,/Student rating not verified/);assert.doesNotMatch(unknown,/€0|0\.0|#0/)
      assert.equal(helper.universityDecision('300975749').globalRank,null)
    })
    await suite.test('cards, details and comparison context expose sources while keeping credential actions',async()=>{
      const {ProgrammeDetailContent,UniversityDetailContent}=await server.ssrLoadModule('/src/pages/StudyDetail.tsx'),{UniversityCard}=await server.ssrLoadModule('/src/components/StudyDiscoveryUI.tsx')
      const p=programme('211950810','6121BX006'),i=data.institutions.find(i=>i.code===p.institutionCode)
      const card=render(UniversityCard,{institution:i,count:100})
      assert.match(card,/Programme fee example/);assert.match(card,/Software Engineering/);assert.match(card,/Global university ranking/);assert.match(card,/Student review rating/)
      const details=render(ProgrammeDetailContent,{data,institutionCode:i.code,programmeCode:p.code})
      assert.match(details,/Published programme route/);assert.match(details,/Foreign|Non-EU/);assert.match(details,/Request proof of existing studies/);assert.ok(details.includes('/student/credentials'))
      assert.ok(details.includes('https://www.vu.lt/en/studies/bachelor-studies/software-engineering'))
      const university=render(UniversityDetailContent,{data,institutionCode:i.code})
      assert.match(university,/Plan your study budget/);assert.match(university,/QS World University Rankings 2027/)
    })
    await suite.test('every new label, applicant condition and caveat has an equivalent Lithuanian translation',()=>{
      const dictionary={...JSON.parse(fs.readFileSync('src/data/translations-lt.json','utf8')),...JSON.parse(fs.readFileSync('src/data/discovery-lt.json','utf8')),...JSON.parse(fs.readFileSync('src/data/university-decisions-lt.json','utf8'))}
      const variables=text=>[...text.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort()
      for(const [key,value] of Object.entries(JSON.parse(fs.readFileSync('src/data/university-decisions-lt.json','utf8')))){assert.ok(value.trim());assert.deepEqual(variables(key),variables(value),key)}
      const source=ts.createSourceFile('ui.tsx',fs.readFileSync('src/components/UniversityDecisionInfo.tsx','utf8'),ts.ScriptTarget.Latest,true)
      function visit(node){if(ts.isCallExpression(node)&&node.expression.getText(source)==='t'){function check(arg){if(ts.isStringLiteral(arg))assert.ok(dictionary[arg.text],arg.text);else if(ts.isConditionalExpression(arg)){check(arg.whenTrue);check(arg.whenFalse)}}if(node.arguments[0])check(node.arguments[0])}ts.forEachChild(node,visit)}visit(source)
      for(const record of Object.values(evidence.institutions)){if(record.note)assert.ok(dictionary[record.note]);for(const fee of record.fees){assert.ok(dictionary[fee.audience],fee.audience);if(fee.note)assert.ok(dictionary[fee.note],fee.note)}}
      i18n.setLanguage('lt')
      const fee=render(ui.TuitionSummary,{code:'111963319',programme:programme('111963319','6121LX008')}),rating=render(ui.UniversityMeasures,{code:'111968775'})
      assert.match(fee,/už semestrą/);assert.match(rating,/Maža atsiliepimų imtis/);assert.match(rating,/4,4/)
      assert.doesNotMatch(fee,/per semester|Published cohort/);assert.doesNotMatch(rating,/Student review rating|Small review sample/)
      i18n.setLanguage('en')
    })
  }finally{await server.close();globalThis.localStorage=previous}
})
