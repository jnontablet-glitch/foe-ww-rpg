import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server=createServer((req,res)=>{
 const key=req.url==='/'?'index.html':req.url.slice(1)
 if(!/^[a-z]+\.(mjs|html|json)$/.test(key)||!fs.existsSync('dist/'+key))return res.writeHead(404).end()
 res.setHeader('content-type',key.endsWith('mjs')?'text/javascript':key.endsWith('html')?'text/html':'application/json')
 res.end(fs.readFileSync('dist/'+key))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??await chrome.executablePath(),args:chrome.args})
const context=await browser.newContext(),page=await context.newPage()
page.setDefaultTimeout(15000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
try{
 await page.goto(url)
 await page.click('#create')
 await page.waitForFunction(()=>document.querySelector('#out').textContent.includes('terrain'))
 await page.click('#send')
 const result=await page.evaluate(async()=>{
  const {Client}=await import('./client.mjs')
  const reports=[]
  const ok=(x,msg)=>{if(!x)throw Error(msg);reports.push(msg)}
  const token=()=>crypto.randomUUID().replaceAll('-','')
  const at=(f,x,y)=>f.terrain.find(t=>t.x===x&&t.y===y)?.handle
  const write=(f,op,fields={})=>({version:'ww12.wire.1',op,session:f.session,actor:f.actor,expectedRevision:f.revision,requestId:token(),...fields})
  const view=c=>c.send({version:'ww12.wire.1',op:'View',session:c.session})
  const a=new Client(),b=new Client()
  const f=(await a.open({control:'create'})).frame
  const session=f.session
  const load={control:'load',session}
  const g=(await b.open(load)).frame
  ok(f.actor!==g.actor,'independent epochs')
  const walk=frame=>write(frame,'Walk',{path:[5,6,7,8].map(x=>at(frame,x,16))})
  const rac=await Promise.all([a.send(walk(f)),b.send(walk(g))])
  ok(rac.filter(r=>r.outcome==='committed').length===1&&rac.filter(r=>r.outcome==='rejected').length===1,'two real workers, single CAS winner')
  const w=(await view(a)).frame
  const p=w.actors.find(x=>x.name==='Fair Weight')
  const talk=write(w,'Talk',{target:p.handle,topic:p.topics[0].handle})
  const accepted=await a.send(talk)
  ok(accepted.frame.primary===0&&accepted.revision===2,'Talk committed')
  a.worker.terminate()
  const c=new Client()
  const restored=(await c.open(load)).frame
  ok(restored.notebook[0].text===accepted.frame.notebook[0].text&&restored.actor!==w.actor,'reload durable answer, reissued handles')
  const stale={...talk,requestId:token()}
  const refusal=await c.send(stale)
  ok(refusal.requestId===stale.requestId&&!refusal.frame&&!refusal.receipt&&refusal.reason==='unavailable','correlated redacted refusal')
  const closed=await c.send(write(restored,'CloseRound'))
  const retry=await c.send(talk)
  ok(retry.receipt.revision===2&&retry.revision===3&&retry.frame.clock.time==='08:10:00'&&retry.facts.length===0,'advanced-head retry')
  const oldCall=c.call.bind(c)
  let release
  const hold=new Promise(ok=>release=ok)
  c.call=async data=>{const reply=await oldCall(data);if(reply.outcome==='rejected')await hold;return reply}
  const delayed=c.send(stale)
  const latest=await view(c)
  release()
  ok(!await delayed&&latest.revision===3,'superseded rejection ignored')
  c.call=oldCall
  const malformed=await c.call(JSON.stringify({...stale,session:token()}))
  ok(!malformed.requestId&&!malformed.frame,'wrong session no echo')
  const db=await new Promise(ok=>{const r=indexedDB.open('ww12-sandbox-v1');r.onsuccess=()=>ok(r.result)})
  const exported=await c.call({control:'export'})
  ok(exported.records.length===7,'verified export')
  await new Promise((ok,no)=>{
   const t=db.transaction('records','readwrite')
   t.objectStore('records').put('{}',[session,'snapshot',3]);t.oncomplete=ok;t.onabort=no
  })
  const quarantine=await c.call(load)
  ok(quarantine.error==='unavailable','corrupt snapshot quarantined')
  const recovered=await c.open({control:'recover',session,through:2})
  ok(recovered.frame.session!==session&&recovered.revision===2&&recovered.frame.notebook.length===1,'explicit recovery to new session')
  ok((await c.call(load)).error==='unavailable','damaged original preserved')
  let f2=(await c.open({control:'create'})).frame
  const pause=await c.send(write(f2,'Walk',{path:Array.from({length:603},(_,i)=>at(f2,5+i%2,16))}))
  const pend=(await c.open({control:'load',session:f2.session})).frame
  ok(pause.outcome==='paused'&&pend.pending.feetRequested===10&&pend.pending.needsClose,'durable pending suffix')
  const post=(await c.send(write(pend,'CloseRound'))).frame
  const resume=await c.send(write(post,'ConfirmRemaining',{pending:post.pending.handle}))
  ok(resume.frame.usedFeet===10&&!resume.frame.pending&&resume.revision===3,'fresh confirm after close')
  return {reports,clock:closed.frame.clock,receipt:retry.receipt}
 })
 // Fault injection exists only in this test worker wrapper. Load unmodified built entry.
 await page.route('**/fault.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
 const put=IDBObjectStore.prototype.put
 let armed=true
 IDBObjectStore.prototype.put=function(v,k){
  const result=put.call(this,v,k)
  if(armed&&k[1]==='head'&&JSON.parse(v).generation===1){armed=false;this.transaction.abort()}
  return result
 }
 ${fs.readFileSync('dist/entry.mjs','utf8')}
 `}))
 const abort=await page.evaluate(async()=>{
  const worker=new Worker('./fault.mjs',{type:'module'})
  const call=data=>new Promise(resolve=>{
   const c=new MessageChannel()
   c.port1.onmessage=e=>resolve(e.data)
   worker.postMessage(data,[c.port2])
  })
  const {session}=await call({control:'create'})
  const view=JSON.stringify({version:'ww12.wire.1',session,op:'View'})
  const {frame:f}=await call(view)
  const write=JSON.stringify({version:f.version??'ww12.wire.1',session,actor:f.actor,op:'Walk',expectedRevision:0,requestId:'a'.repeat(32),path:[5,6].map(x=>f.terrain.find(t=>t.x===x&&t.y===16).handle)})
  const a=await call(write),b=await call(view),c=await call(write)
  return [a.outcome,a.requestId,b.revision,c.outcome,c.revision]
 })
 assert.deepEqual(abort,['storageFailure','a'.repeat(32),0,'committed',1])
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({browser:browser.version(),...result,abort,errors},null,2))
}finally{await browser.close();server.close()}
