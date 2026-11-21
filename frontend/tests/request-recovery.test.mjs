import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from './helpers/server.mjs'

test('document request reads recover safely without retrying submissions or access errors',async suite=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
  try{
    const {readRequestWorkspace}=await server.ssrLoadModule('/src/lib/requestRead.ts')
    const success={data:{issuer:null,requests:[]}}
    await suite.test('transient outages retry the read, then return the valid workspace',async()=>{
      let calls=0;const delays=[]
      const result=await readRequestWorkspace(new AbortController().signal,async()=>{calls++;if(calls<3)throw {response:{status:503}};return success},async delay=>{delays.push(delay)})
      assert.deepEqual(result,success.data);assert.equal(calls,3);assert.deepEqual(delays,[500,1500])
    })
    await suite.test('recovery is bounded and authorization or validation failures are not retried',async()=>{
      for(const status of [401,403,404,422,500,502,503,504]){
        let calls=0
        await assert.rejects(readRequestWorkspace(new AbortController().signal,async()=>{calls++;throw {response:{status}}},async()=>{}))
        assert.equal(calls,[500,502,503,504].includes(status)?3:1)
      }
    })
    await suite.test('a cancelled page stops waiting and never sends another read',async()=>{
      const controller=new AbortController();let calls=0
      const read=readRequestWorkspace(controller.signal,async()=>{calls++;throw {code:'ERR_NETWORK'}})
      setTimeout(()=>controller.abort(),10)
      await assert.rejects(read,{name:'AbortError'});assert.equal(calls,1)
    })
    await suite.test('malformed success responses are rejected instead of clearing or corrupting the workspace',async()=>{
      for(const data of [{},{issuer:null},{requests:[]},{issuer:{id:'x'},requests:[]}]){
        let calls=0
        await assert.rejects(readRequestWorkspace(new AbortController().signal,async()=>{calls++;return {data}},async()=>{}),/unexpected response/)
        assert.equal(calls,1)
      }
    })
  }finally{await server.close()}
})
