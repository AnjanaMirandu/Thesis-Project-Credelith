const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {createSupervisor,portOpen,healthy}=require('../local-api-supervisor.cjs')
const pause=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds))
async function unusedPort(){const server=http.createServer();server.listen(0,'127.0.0.1');await once(server,'listening');const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
test('a stopped local API is restarted once and concurrent reads wait for the same recovery',async()=>{
  const port=await unusedPort(),children=[]
  const supervisor=createSupervisor({port,intervalMs:50,log(){},launch(){
    const child=spawn(process.execPath,['-e',`require('node:http').createServer((q,r)=>{r.setHeader('Content-Type','application/json');r.end(JSON.stringify({database:'connected'}))}).listen(${port},'127.0.0.1')`],{windowsHide:true,stdio:'ignore'})
    children.push(child);return child
  }})
  try{
    supervisor.start();assert.equal(await supervisor.ready(5000),true);assert.equal(children.length,1)
    const first=children[0],exited=once(first,'exit');first.kill();await exited
    assert.deepEqual(await Promise.all([supervisor.ready(5000),supervisor.ready(5000),supervisor.ready(5000)]),[true,true,true])
    assert.equal(children.length,2)
    supervisor.close();for(let i=0;i<30&&await portOpen(port);i++)await pause(30)
    assert.equal(await portOpen(port),false)
  }finally{supervisor.close();for(const child of children)if(!child.killed)child.kill()}
})
test('an existing healthy API is reused and never terminated by the preview',async()=>{
  const server=http.createServer((q,r)=>r.end(JSON.stringify({database:'connected'})))
  server.listen(0,'127.0.0.1');await once(server,'listening');const port=server.address().port
  let launched=0;const supervisor=createSupervisor({port,log(){},launch(){launched++;throw Error('must not launch')}})
  try{supervisor.start();assert.equal(await supervisor.ready(),true);supervisor.close();assert.equal(launched,0);assert.equal(await healthy(`http://127.0.0.1:${port}`),true)}finally{supervisor.close();await new Promise(resolve=>server.close(resolve))}
})
test('an unhealthy listening API is not replaced or treated as a ready service',async()=>{
  const server=http.createServer((q,r)=>{r.statusCode=503;r.end(JSON.stringify({database:'unavailable'}))})
  server.listen(0,'127.0.0.1');await once(server,'listening');const port=server.address().port
  let launched=0;const supervisor=createSupervisor({port,intervalMs:30,log(){},launch(){launched++;throw Error('must not launch')}})
  try{supervisor.start();assert.equal(await supervisor.ready(150),false);assert.equal(launched,0);assert.equal(await portOpen(port),true)}finally{supervisor.close();await new Promise(resolve=>server.close(resolve))}
})
test('the idle watchdog does not query the cloud database or prevent scale-to-zero',async()=>{
  let healthChecks=0
  const supervisor=createSupervisor({intervalMs:20,probePort:async()=>true,probeHealth:async()=>{healthChecks++;return true},log(){}})
  try{supervisor.start();await pause(100);assert.equal(healthChecks,0);assert.equal(await supervisor.ready(),true);assert.equal(healthChecks,1)}finally{supervisor.close()}
})
