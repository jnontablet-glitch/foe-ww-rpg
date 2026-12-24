// Exercise the unmodified worker and legacy reader on one origin, including a nested mount.
// The empty transport document is supplied only by this test and never included in a build.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import chrome from '@sparticuz/chromium'
const root=resolve(process.argv[2])
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'}
const misses=[]
const server=createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.replace(/^\/nested\/ww\//,'/').slice(1)
  if(name==='transport.html')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Transport test</title>')
  if(name==='client.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end(readFileSync('sandbox012/dist/client.mjs'))
  const file=resolve(root,name)
  try {
    assert(file.startsWith(root+sep)&&statSync(file).isFile())
    res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'})
    res.end(readFileSync(file))
  }catch{
    if(name!=='favicon.ico')misses.push(name)
    res.writeHead(404).end()
  }
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:['--disable-dev-shm-usage']})
const evidence={browser:browser.version(),runs:[],errors:[]}
async function portable(page){
  await page.click('#files')
  const [d]=await Promise.all([page.waitForEvent('download'),page.click('#export')])
  return JSON.parse(readFileSync(await d.path(),'utf8'))
}
async function run(variant,prefix){
  const ctx=await browser.newContext()
  ctx.setDefaultTimeout(10000)
  const open=async path=>{
    const page=await ctx.newPage()
    page.on('pageerror',e=>evidence.errors.push(e.message))
    await page.goto(origin+prefix+path)
    return page
  }
  const legacy=await open('last-dispatch/index.html')
  await legacy.selectOption('#variant',variant)
  await legacy.click('#start')
  await legacy.click('#clerk')
  await legacy.click('#act')
  await legacy.locator('#head').filter({hasText:'R1 · Unsaved'}).waitFor()
  const before=await portable(legacy)
  const doc=await open('transport.html')
  const spec=await doc.evaluate(async()=>{
    const {Client}=await import('./client.mjs')
    const client=new Client()
    const {frame:start}=await client.open({control:'create'})
    const session=start.session
    const cmd=(f,op,args)=>({version:'ww12.wire.1',session,actor:f.actor,expectedRevision:f.revision,op,...args})
    const write=(f,op,args)=>({...cmd(f,op,args),requestId:crypto.randomUUID().replaceAll('-','')})
    const actor=start.actors.find(a=>a.name==='Fair Weight')
    const preview=await client.send(cmd(start,'Preview',{approach:actor.handle}))
    const walk=await client.send(write(start,'Walk',{path:preview.result.path}))
    const person=walk.frame.actors.find(a=>a.inReach)
    const question=write(walk.frame,'Talk',{target:person.handle,topic:person.topics[0].handle})
    const answer=await client.send(question)
    const closed=await client.send(write(answer.frame,'CloseRound'))
    client.worker.terminate()
    const fresh=new Client()
    const loaded=await fresh.open({control:'load',session})
    const retry=await fresh.send(question)
    const refusal=await fresh.send({...question,requestId:crypto.randomUUID().replaceAll('-','')})
    const exported=await fresh.call({control:'export'})
    fresh.worker.terminate()
    return {start:start.clock.time,previewFeet:preview.result.totalFeet,used:walk.frame.usedFeet,primary:answer.frame.primary,
      after:closed.frame.clock.time,load:loaded.revision,reissued:loaded.frame.actor!==closed.frame.actor,
      notebook:loaded.frame.notebook.length,retry:retry.receipt.revision,head:retry.revision,facts:retry.facts.length,
      refusal:refusal.outcome,redacted:!refusal.frame&&!refusal.receipt,records:exported.records.length}
  })
  assert.deepEqual(spec,{start:'08:00:00',previewFeet:15,used:15,primary:0,after:'08:10:00',load:3,reissued:true,
    notebook:1,retry:2,head:3,facts:0,refusal:'rejected',redacted:true,records:7})
  assert.deepEqual(await portable(legacy),before)
  const other=await open('last-dispatch/index.html')
  await other.click('#files');await other.click('#reload')
  await other.locator('#head').filter({hasText:'R0 · Saved'}).waitFor()
  await legacy.click('#save')
  await legacy.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  await other.click('#files');await other.click('#reload')
  await other.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  assert.deepEqual(await portable(other),before)
  await other.click('#files');await other.click('#previous')
  await other.locator('#head').filter({hasText:'R0 · Recovery pending'}).waitFor()
  evidence.runs.push({variant,prefix,spec,dirtyPreserved:true,manualSave:true,previous:true})
  await ctx.close()
}
try{
  for(const prefix of ['/','/nested/ww/'])for(const variant of ['standard','exact'])await run(variant,prefix)
  assert.deepEqual(misses,[]);assert.deepEqual(evidence.errors,[])
  console.log(JSON.stringify(evidence,null,2))
}finally{await browser.close();server.close()}
