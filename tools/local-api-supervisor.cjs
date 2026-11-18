const http=require('node:http')
const net=require('node:net')
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')

function portOpen(port,host='127.0.0.1') {
  return new Promise(resolve=>{
    const socket=net.connect({port,host})
    let finished=false
    const done=value=>{if(finished)return;finished=true;socket.destroy();resolve(value)}
    socket.setTimeout(800,()=>done(true)) // A slow listener is not a free port.
    socket.once('connect',()=>done(true));socket.once('error',()=>done(false))
  })
}
function healthy(url) {
  return new Promise(resolve=>{
    const request=http.get(url,response=>{
      let body='';response.setEncoding('utf8')
      response.on('data',chunk=>{body+=chunk;if(body.length>4096)request.destroy()})
      response.on('end',()=>{try{resolve(response.statusCode===200&&JSON.parse(body).database==='connected')}catch{resolve(false)}})
      response.on('error',()=>resolve(false))
    })
    request.setTimeout(2000,()=>request.destroy());request.on('error',()=>resolve(false))
  })
}
function launchApi(root) {
  // The existing review launcher holds this workspace's signing-key and DB
  // compatibility settings. Reuse it rather than changing existing sessions.
  const existing=path.join(root,'.thesis-review/start-api.cjs')
  const entry=fs.existsSync(existing)?existing:path.join(root,'backend/dist/index.js')
  if(!fs.existsSync(entry))throw Error('Build the backend before starting Credelith.')
  return spawn(process.execPath,[entry],{cwd:path.join(root,'backend'),windowsHide:true,stdio:['ignore','inherit','inherit']})
}
function createSupervisor({root=path.resolve(__dirname,'..'),port=4000,intervalMs=2000,probePort=()=>portOpen(port),probeHealth=()=>healthy(`http://127.0.0.1:${port}/api/health`),launch=()=>launchApi(root),log=message=>console.log(message)}={}) {
  let child=null,timer=null,checking=null,recovery=null,closed=false,nextStart=0,healthyUntil=0
  async function ensureRunning() {
    if(closed)return false
    if(checking)return checking
    checking=(async()=>{
      if(await probePort())return true
      healthyUntil=0
      if(child || Date.now()<nextStart)return false
      nextStart=Date.now()+2000
      try {
        log('[Credelith] Starting the local document service.')
        child=launch()
        const owned=child
        const exited=()=>{if(child===owned){child=null;healthyUntil=0;nextStart=Date.now()+2000}}
        child.once('exit',exited);child.once('error',exited)
      }catch {log('[Credelith] The document service could not start. Check the backend configuration.')}
      return false
    })().finally(()=>{checking=null})
    return checking
  }
  async function ready(timeoutMs=8000) {
    if(closed)return false
    // Check the listener even during a healthy cache window, so a crashed API
    // is not mistaken for a ready service and passed straight to the proxy.
    if(await probePort()){
      if(Date.now()<healthyUntil)return true
      if(await probeHealth()){healthyUntil=Date.now()+5000;return true}
    }
    if(recovery)return recovery
    recovery=(async()=>{
      const deadline=Date.now()+timeoutMs
      do {
        if(closed)return false
        await ensureRunning()
        if(await probePort() && await probeHealth()){healthyUntil=Date.now()+5000;return true}
        await new Promise(resolve=>setTimeout(resolve,200))
      }while(Date.now()<deadline)
      return false
    })().finally(()=>{recovery=null})
    return recovery
  }
  return {
    start(){if(timer||closed)return;void ensureRunning();timer=setInterval(()=>void ensureRunning(),intervalMs);timer.unref?.()},
    ready,
    close(){closed=true;if(timer)clearInterval(timer);timer=null;const owned=child;child=null;if(owned&&!owned.killed)owned.kill()},
  }
}
function localApiPlugin() {
  let supervisor
  function configure(server) {
    supervisor=createSupervisor();supervisor.start()
    // This middleware precedes Vite's /api proxy in both dev and preview.
    server.middlewares.use((request,response,next)=>{
      if(!/^\/api(?:\/|\?|$)/.test(request.url||''))return next()
      supervisor.ready().then(ready=>{
        if(response.destroyed||response.writableEnded)return
        if(ready)return next()
        response.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store','Retry-After':'2'})
        response.end(JSON.stringify({error:'Document services are reconnecting. Please try again shortly.',code:'service_unavailable'}))
      }).catch(()=>{
        if(response.destroyed||response.writableEnded)return
        response.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store','Retry-After':'2'})
        response.end(JSON.stringify({error:'Document services are reconnecting. Please try again shortly.',code:'service_unavailable'}))
      })
    })
    server.httpServer?.once('close',()=>supervisor.close())
  }
  return {name:'credelith-local-api',configureServer:configure,configurePreviewServer:configure,closeBundle(){supervisor?.close()}}
}
module.exports={createSupervisor,localApiPlugin,portOpen,healthy}
