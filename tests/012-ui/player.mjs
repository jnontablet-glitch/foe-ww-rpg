// Run from repository root after node sandbox012/build.mjs
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'/tmp/ww12-player'
fs.mkdirSync(dir,{recursive:true})
const server=createServer((req,res)=>{
 const key=req.url.split('/').at(-1)||'index.html'
 const root=['index.html','player.mjs','terminal.css'].includes(key)?'player012/':
 ['worker.mjs','entry.mjs','locale.json'].includes(key)?'sandbox012/dist/':null
 if(!root)return res.writeHead(404).end()
 res.setHeader('Content-Type',key.endsWith('mjs')?'text/javascript':key.endsWith('css')?'text/css':key.endsWith('html')?'text/html':'application/json')
 res.end(fs.readFileSync(root+key))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port+'/local/'
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
const p=await browser.newPage()
p.setDefaultTimeout(4000)
const errors=[]
const {track,dismissal,floor}=await import('./dismissal.mjs')
await track(p)
p.on('pageerror',e=>errors.push(e.message))
const key=k=>p.keyboard.press(k), get=s=>p.locator(s).first()
const click=s=>get(s).click(), text=s=>get(s).innerText()
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'})
const btn=s=>p.getByRole('button',{name:s}).first().click()
const ready=()=>p.waitForFunction(()=>!document.querySelector('main').hidden&&document.querySelector('.me'))
async function start(){
 await p.goto(url);await btn('New campaign');await ready()
}
async function walk(x,y){
 await click('.tile[title$="at '+x+', '+y+'"]')
 await click('#menu .primary');await at(x,y)
}
async function at(x,y){
 await p.waitForFunction(v=>document.querySelector('.me')?.title.endsWith('at '+v),x+', '+y)
}
async function clear(){
 assert(await p.evaluate(()=>{
  const a=document.querySelector('#menu').getBoundingClientRect()
  return [...document.querySelectorAll('.selected,.me,.person')].every(e=>{
   const b=e.getBoundingClientRect()
   return a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right
  })&&a.top>=0&&a.bottom<=innerHeight&&a.right<=innerWidth
 }))
}
async function tab(selector){
 for(let i=0;i<30;i++){
  if(await p.evaluate(s=>document.activeElement.matches(s),selector))return
  await key('Tab')
 }
 throw Error('Tab unreachable '+selector)
}
async function close(kb){
 if(kb){await tab('#closeRound');await key('Enter');await key('Enter')}
 else {await click('#closeRound');await click('#body .primary')}
 await p.waitForFunction(()=>document.querySelector('#closeRound').disabled)
}
try{
if(!process.env.VISITS)for(const [width,height] of [[1024,700],[1360,960],[1280,768]]){
 await p.setViewportSize({width,height})
 await start();await at(5,16)
 await shot('spawn-'+width)
 await dismissal(p,'Fair Weight')
 await dismissal(p,'Scale plate')
 await floor(p)
 for(let i=0;i<3;i++)await click('#minus')
 await walk(5,10);await walk(13,10);await walk(15,10)
 await dismissal(p,'Loading door')
 await start();await at(5,16)
 await click('.person');await clear();await btn('Preview approach')
 await get('#menu .primary').waitFor()
 await p.waitForFunction(()=>document.querySelector('#menu').textContent.includes('Walk 15'))
 await clear();await shot('approach-'+width)
 await click('#menu .primary');await at(8,16)
 assert(await p.evaluate(()=>document.activeElement.id==='map'&&document.querySelector('#menu').hidden))
 await click('.person');await clear();await shot('talk-'+width)
 await click('#menu .primary');await get('#panel[open]').waitFor()
 assert.match(await text('#body'),/red figures/)
 await shot('answer-'+width)
 await btn('Leave');await close(false)
 assert.match(await text('time'),/08:10/)
 await shot('clock-'+width)
 await p.reload();await btn('Resume campaign');await at(8,16)
 await click('#notes');await click('#body button')
 await p.waitForFunction(()=>document.querySelector('#body').textContent.includes('red figures'))
 await key('Escape')
 console.log('PASS approach, reply, close, resume, notebook',width)
}
const {routes}=JSON.parse(fs.readFileSync('sandbox012/frozen/inputs/WWTRPG-012-A2-WORLD-Evidence-v0.1.json'))
for(const kb of [false,true]){
 await p.goto(url)
 if(kb){await tab('#body button:not(.primary)');await key('Enter')}
 else await btn('New campaign')
 await at(5,16)
 if(kb){await key('-');await key('-');await key('-')}
 else for(let i=0;i<3;i++)await click('#minus')
 let feet=0,visits=0
 for(const leg of routes[kb?'reverse':'tour'].sightLimitedLegs){
  let n=0
  for(let i=1;i<leg.length;i++){
   const [x,y]=leg[i]
   if(i!==leg.length-1&&!['14,5','25,4'].includes(String(leg[i])))continue
   const cost=5*(i-n)
   if(kb){
    for(let j=n+1;j<=i;j++){
     const [a,b]=leg[j-1],[c,d]=leg[j]
     await key(c>a?'ArrowRight':c<a?'ArrowLeft':d>b?'ArrowDown':'ArrowUp')
    }
    await key('Enter')
   }else await click('.tile[title$="at '+x+', '+y+'"]')
   await get('#menu .primary').waitFor()
   assert.equal(await text('#menu .primary'),'Walk '+cost+' ft','destination '+x+','+y)
   if(kb)await key('Enter')
   else await click('#menu .primary')
   await at(x,y);feet+=cost;n=i
   const stop={'8,16':['Fair Weight',1,0],'14,5':['Blue Carbon',1,0],'25,4':['Line Feed',0,1]}[[x,y]]
   if(process.env.VISITS&&stop&&!(x===8&&feet>15&&!kb)){
    if(kb){
     await key(stop[1]?'ArrowRight':'ArrowDown')
     await key('Enter');await key('Enter')
    }else{await click('.person');await click('#menu .primary')}
    await get('#panel[open]').waitFor()
    assert.equal(await text('#title'),stop[0]);visits++
    await shot('visit-'+kb+'-'+visits)
    if(kb)await key('Escape')
    else await btn('Leave')
    await close(kb)
   }
   if(x===26&&y===10)await shot('fog-'+kb)
  }
 }
 assert.equal(feet,480)
 if(process.env.VISITS){
  assert.equal(visits,3)
  assert.match(await text('#notes'),/3/)
  assert.match(await text('time'),/08:30/)
  console.log('PASS 480 ft plus three speakers and closes',kb?'keyboard':'mouse')
  continue
 }
 assert.match(await text('#stats'),/2,520/)
 console.log('PASS 480 ft',kb?'keyboard':'mouse')
}
if(!process.env.VISITS){
// Check a one-ended barrier via ordinary clicks.
await start()
for(let i=0;i<3;i++)await click('#minus')

await walk(5,10);await walk(13,10);await walk(15,10)
assert.equal(await p.locator('[title$="at 15, 9"]').count(),0)
await click('.door');await shot('door')
await btn('Open door')
await get('[title$="at 15, 9"]').waitFor();await at(15,10)
assert.match(await text('#targets'),/Blue Carbon/)
await shot('opened')
await click('#files')
const [download]=await Promise.all([p.waitForEvent('download'),btn('Export verified')])
assert.ok(JSON.parse(fs.readFileSync(await download.path())).length>1)
await key('Escape')
console.log('PASS closed door, disclosure, verified export')

// Test-only setup through an independent real B1 worker, never bundled.
async function setup(mode){
 await p.evaluate(async mode=>{
  const worker=new Worker('./entry.mjs',{type:'module'})
  const call=data=>new Promise(ok=>{
   const ch=new MessageChannel()
   ch.port1.onmessage=e=>{ch.port1.close();ok(e.data)}
   worker.postMessage(data,[ch.port2])
  })
  const {session}=await call({control:'create'})
  const base={session,version:'ww12.wire.1'}
  let {frame:f}=await call(JSON.stringify({...base,op:'View'}))
  async function write(op,args={}){
   const r=await call(JSON.stringify({...base,op,expectedRevision:f.revision,actor:f.actor,requestId:crypto.randomUUID().replaceAll('-',''),...args}))
   if(!r.frame)throw Error(op+' '+r.outcome)
   f=r.frame
  }
  function walk(steps){
   const first=f.terrain.find(c=>c.handle===f.actors[0].cell)
   const other=f.terrain.find(c=>c.y===16&&c.x===(first.x===5?6:5))
   return write('Walk',{path:Array.from({length:steps+1},(_,i)=>i%2?other.handle:first.handle)})
  }
  if(mode==='pause')await walk(598)
  else{
   for(let i=0;i<95;i++){await walk(1);await write('CloseRound')}
   await walk(1)
  }
  localStorage.setItem('ww12.player.campaigns.1',JSON.stringify([{id:session,stamp:f.clock.time,revision:f.revision}]))
  worker.terminate()
 },mode)
 await p.reload();await btn('Resume campaign');await ready()
}
await setup('pause')
await click('.person');await btn('Preview approach');await btn('Walk 10 ft')
await at(7,16);await shot('paused')
assert.match(await text('#pending'),/5 ft pending/)
await p.reload();await btn('Resume campaign');await at(7,16)
await shot('reload')
await dismissal(p,'Fair Weight')
assert.match(await text('time'),/08:00/)
await close(false);await at(7,16);await shot('pending')
await btn('Confirm remaining');await at(8,16)
assert.match(await text('#stats'),/2,995/)
await setup('pause')
await click('.person');await btn('Preview approach');await btn('Walk 10 ft');await at(7,16)
await btn('Cancel route')
await p.waitForFunction(()=>!document.querySelector('#pending').textContent)
assert.match(await text('time'),/08:00/)
await at(7,16)
console.log('PASS partial walk, reload, close, explicit continuation and cancel')
await setup('night')
assert.match(await text('time'),/23:50/)
await close(false)
assert.match(await text('time'),/DAY 2 · 00:00/)
await shot('midnight')
console.log('PASS day rollover')
// Keyboard selection, explicit conversation and recovery.
await start()
for(let i=0;i<4;i++)await key('ArrowRight')
await key('Enter');await key('Enter')
await p.waitForFunction(()=>document.querySelector('#menu').textContent.includes('Walk 15'))
await key('Enter');await at(8,16)
await key('ArrowRight');await key('Enter');await key('Enter')
await get('#panel[open]').waitFor()
assert.match(await text('#body'),/red figures/)
await key('Escape');await close(true)
await click('#files');await click('summary')
await get('input[type=number]').fill('1')
await btn('Recover a separate copy');await ready();await at(8,16)
assert.match(await text('time'),/08:00/)
assert.match(await text('#notes'),/0/)
console.log('PASS keyboard conversation, explicit prefix recovery')

// Simulate a late preview at the transport boundary. Use a real worker for all results.
await p.evaluate(()=>{
 const original=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,ports){
  if(typeof data!=='string'||JSON.parse(data).op!=='Preview')return original.call(this,data,ports)
  Worker.prototype.postMessage=original
  const ch=new MessageChannel()
  ch.port1.onmessage=e=>{window.release=()=>ports[0].postMessage(e.data)}
  original.call(this,data,[ch.port2])
 }
})
await click('.tile[title$="at 7, 16"]')
await p.waitForFunction(()=>!!window.release)
await click('.person')
await p.evaluate(()=>window.release())
await p.waitForTimeout(100)
assert.match(await text('#menu'),/Fair Weight/)
assert.match(await text('#menu'),/Why are/)
await key('Escape')
assert(await p.evaluate(()=>document.activeElement.id==='map'))
console.log('PASS late preview cannot replace a newer speaker menu')

// Drop one real commit acknowledgment and deliver a mismatch instead.
await p.evaluate(()=>{
 const original=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,ports){
  if(typeof data!=='string'||JSON.parse(data).op!=='Walk')return original.call(this,data,ports)
  Worker.prototype.postMessage=original
  const ch=new MessageChannel()
  ch.port1.onmessage=e=>ports[0].postMessage({...e.data,requestId:'0'.repeat(32)})
  original.call(this,data,[ch.port2])
 }
})
await click('.tile[title$="at 7, 16"]');await click('#menu .primary')
await click('#retry');await at(7,16)
assert.match(await text('#log'),/Already saved/)
assert.match(await text('#stats'),/2,980/)
console.log('PASS unmatched write acknowledgment, exact retry, no duplicate movement')
}
}finally{
 console.log(errors)
 await browser.close();server.close()
}
assert.deepEqual(errors,[])
