const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process')
const {portOpen,healthy}=require('./local-api-supervisor.cjs')
const root=path.resolve(__dirname,'..'),frontend=path.join(root,'frontend'),backend=path.join(root,'backend')
const url='http://127.0.0.1:4173'
let preview
function newest(file){
  if(!fs.existsSync(file))return 0
  const stat=fs.statSync(file)
  return stat.isDirectory()?Math.max(0,...fs.readdirSync(file).map(name=>newest(path.join(file,name)))):stat.mtimeMs
}
function run(script,args,cwd){return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[script,...args],{cwd,windowsHide:true,stdio:'inherit'})
  child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('The project build failed. Check the messages above.')))
})}
async function main(){
  const vite=path.join(frontend,'node_modules/vite/bin/vite.js')
  if(!fs.existsSync(vite)||!fs.existsSync(path.join(backend,'node_modules/typescript/bin/tsc')))throw Error('Install dependencies with npm ci --prefix frontend and npm ci --prefix backend, then try again.')
  if(newest(path.join(backend,'src'))>newest(path.join(backend,'dist/index.js'))){
    console.log('Building the document service...');await run(path.join(backend,'node_modules/typescript/bin/tsc'),['-p','tsconfig.json'],backend)
  }
  if(Math.max(newest(path.join(frontend,'src')),newest(path.join(frontend,'public')),newest(path.join(frontend,'vite.config.ts')),newest(path.join(frontend,'index.html')))>newest(path.join(frontend,'dist/index.html'))){
    console.log('Building the latest website...')
    await run(path.join(frontend,'node_modules/typescript/bin/tsc'),['--noEmit'],frontend)
    await run(vite,['build'],frontend)
  }
  if(await portOpen(4173)){
    const page=await(await fetch(url)).text()
    if(!/Credelith/i.test(page))throw Error('Port 4173 is occupied by a different application. It has not been stopped.')
    console.log('Using the existing Credelith website.')
  }else{
    preview=spawn(process.execPath,[vite,'preview'],{cwd:frontend,windowsHide:true,stdio:'inherit'})
    preview.once('error',error=>{console.error(error.message);process.exitCode=1})
    preview.once('exit',code=>{if(code)process.exitCode=code})
  }
  console.log('Waiting for the website and document service...')
  let ready=false
  for(let attempt=0;attempt<40;attempt++){
    if(await healthy(url+'/api/health')){ready=true;break}
    await new Promise(resolve=>setTimeout(resolve,500))
  }
  if(!ready)throw Error('The document service is unavailable. Keep this window open and check the backend configuration and internet connection, then try again.')
  console.log('Credelith is ready: '+url)
  console.log('Keep this window open while using your local project.')
  if(!process.argv.includes('--no-open'))spawn('powershell.exe',['-NoProfile','-Command',`Start-Process '${url}' -WindowStyle Hidden`],{windowsHide:true,stdio:'ignore'})
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{preview?.kill();process.exit(0)})
main().catch(error=>{console.error(error.message);process.exitCode=1})
