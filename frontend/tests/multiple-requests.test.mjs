import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from './helpers/server.mjs'

test('pending request matching distinguishes programme, university and document type',async suite=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try {
    const {matchingPendingRequest:match}=await server.ssrLoadModule('/src/lib/requestIdentity.ts')
    const reference=(institution,programme)=>({institution:{code:institution},programme:{code:programme}})
    const existing={id:'pending',status:'pending',request_type:'degree',programme:'Informatics',catalogue_reference:reference('university-a','bachelor')}
    await suite.test('different universities, levels, types and resolved requests do not disable a new request',()=>{
      for(const [type,programme,ref] of [['degree','Informatics',reference('university-b','bachelor')],['degree','Informatics',reference('university-a','master')],['enrolment','Informatics',existing.catalogue_reference],['degree','Physics',null]])assert.equal(match([existing],type,programme,ref),undefined)
      for(const status of ['cancelled','fulfilled','declined'])assert.equal(match([{...existing,status}],'degree','Informatics',existing.catalogue_reference),undefined)
      assert.equal(match([existing],'degree','',existing.catalogue_reference),undefined)
    })
    await suite.test('catalogue IDs identify a duplicate even if the language or displayed programme name changes',()=>{
      assert.equal(match([existing],'degree','Informatika',existing.catalogue_reference)?.id,'pending')
    })
    await suite.test('manual names are normalised without ignoring known institution identity',()=>{
      const manual={...existing,programme:'  Informatika   ir matematika ',catalogue_reference:null}
      assert.equal(match([manual],'degree','INFORMATIKA IR MATEMATIKA',null)?.id,'pending')
      const accented={...manual,programme:'Žurnalistika'}
      assert.equal(match([accented],'degree','Z\u030curnalistika',null)?.id,'pending')
      assert.equal(match([manual],'degree',manual.programme,{institution:{code:'university-a'}}),undefined)
      assert.equal(match([{...manual,catalogue_reference:{institution:{code:'university-a'}}}],'degree','informatika ir matematika',{institution:{code:'university-a'}})?.id,'pending')
    })
  } finally {await server.close()}
})
