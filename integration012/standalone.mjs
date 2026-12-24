// Serve only actual extracted files. Browser-side probes never enter the archive.
import { chromium } from 'playwright'
import chrome from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createServer} from 'node:http'
import {resolve,extname} from 'node:path'
const root=resolve(process.argv[2])
const files=fs.readdirSync(root,{recursive:true}).filter(k=>fs.statSync(resolve(root,k)).isFile())
assert.equal(files.length,10)
const bad=[],log=[]
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json'}
const server=createServer((req,res)=>{
 const key=new URL(req.url,'http://localhost').pathname.slice(1).replace(/^private\/game\//,'')||'index.html'
 if(!files.includes(key)){
  if(key!=='favicon.ico')bad.push(key)
  return res.writeHead(404).end()
 }
 res.writeHead(200,{'content-type':types[extname(key)]})
 res.end(fs.readFileSync(resolve(root,key)))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:['--disable-dev-shm-usage']})
const origin='http://127.0.0.1:'+server.address().port
const at=(p,x)=>p.waitForFunction(x=>document.querySelector('.me')?.title.endsWith('at '+x+', 16'),x)
const click=(p,name)=>p.getByRole('button',{name}).first().click()
async function open(ctx,url){
 const p=await ctx.newPage()
 p.setDefaultTimeout(10000)
 p.on('pageerror',err=>bad.push(err.message))
 p.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('blob:'))bad.push(r.url())})
 await p.goto(url)
 return p
}
async function select(p){
 await p.click('.person');await click(p,'Preview approach')
 await p.locator('#menu .primary').filter({hasText:'Walk 15'}).waitFor()
}
async function close(p){
 await p.click('#closeRound');await p.click('#body .primary')
 await p.locator('time').filter({hasText:'08:10'}).waitFor()
}
try{
 for(const prefix of ['/','/private/game/']){
  const ctx=await browser.newContext({viewport:{width:1280,height:768}})
  const url=origin+prefix
  const a=await open(ctx,url)
  await a.click('a[href="./last-dispatch/index.html"]')
  assert.equal(a.url(),url+'last-dispatch/index.html')
  await a.click('#start');await a.click('#clerk');await a.click('#act')
  await a.locator('#head').filter({hasText:'R1 · Unsaved'}).waitFor()
  const p=await open(ctx,url)
  await click(p,'New campaign');await at(p,5)
  const stale=await open(ctx,url)
  await click(stale,'Resume campaign');await at(stale,5)
  await select(stale)
  await select(p)
  await p.click('#menu .primary');await at(p,8)
  await stale.click('#menu .primary')
  await at(stale,8)
  await stale.locator('#log').filter({hasText:'Unavailable'}).waitFor()
  assert(await stale.evaluate(()=>document.activeElement.id==='map'&&document.querySelector('#menu').hidden))
  await p.click('.person');await p.click('#menu .primary')
  await p.locator('#body').filter({hasText:'red figures'}).waitFor()
  await click(p,'Leave')
  await close(p)
  await p.reload();await click(p,'Resume campaign');await at(p,8)
  assert.match(await p.innerText('#notes'),/1/)
  assert.match(await a.innerText('#head'),/R1 · Unsaved/)
  await a.click('#save');await a.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  await p.click('#files');await p.click('a[href="./last-dispatch/index.html"]')
  await p.click('#files');await p.click('#reload')
  await p.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  await p.goto(url);await click(p,'Resume campaign');await at(p,8)
  assert.match(await p.innerText('time'),/08:10/)
  log.push({prefix,legacyLink:true,dirtyPreserved:true,manualSave:true,staleRefresh:true,reselect:true,notebook:1,clock:'08:10'})
  await ctx.close()
 }
 // A lost acknowledgment followed by advancement in another tab.
 const ctx=await browser.newContext()
 const p=await open(ctx,origin+'/')
 await click(p,'New campaign');await at(p,5)
 await select(p)
 await p.evaluate(()=>{
  const original=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(q,ports){
   if(typeof q!=='string'||JSON.parse(q).op!=='Walk')return original.call(this,q,ports)
   Worker.prototype.postMessage=original
   const ch=new MessageChannel()
   ch.port1.onmessage=e=>ports[0].postMessage({...e.data,requestId:'mismatch'})
   original.call(this,q,[ch.port2])
  }
 })
 await p.click('#menu .primary');await p.locator('#retry').waitFor()
 const other=await open(ctx,origin+'/')
 await click(other,'Resume campaign');await at(other,8);await close(other)
 await p.click('#retry');await at(p,8)
 assert.match(await p.innerText('time'),/08:10/)
 assert.match(await p.innerText('#log'),/Already saved/)
 assert.doesNotMatch(await p.innerText('#log'),/Walked/)
 log.push({advancedHeadRetry:true,duplicateMovementLog:false})
 await ctx.close()
 assert.deepEqual(bad,[])
 console.log(JSON.stringify({browser:browser.version(),log,bad},null,2))
}finally{await browser.close();server.close()}
