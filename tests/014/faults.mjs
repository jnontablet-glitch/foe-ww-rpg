import {url,browser,server,assert} from '../013/harness.mjs'
import {verify} from './conformance.mjs'
import {canon} from '../../core013/codec.mjs'
const ctx=await browser.newContext(),page=await ctx.newPage()
const init=async p=>{
 await p.goto(url)
 await p.evaluate(async()=>{
  const post=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(data,...args){
   window.worker=this
   return post.call(this,{...data,injection:window.inject??{}},...args)
  }
  window.client=await (await import('./transport.mjs')).connect()
  window.readDB=async(name,key,value)=>{
   const get=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
   const db=await get(indexedDB.open('ww15-creator-v3'))
   try{
    if(name){
     const s=db.transaction(name,value?'readwrite':'readonly').objectStore(name)
     if(value)return await get(s.put(value,key))
     return key?JSON.parse(await get(s.get(key))??'null'):await get(s.count())
    }
    const rows={}
    for(const n of db.objectStoreNames){
     const s=db.transaction(n).objectStore(n)
     rows[n]=await Promise.all([get(s.getAllKeys()),get(s.getAll())])
    }
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows))))).join('.')
   }finally{db.close()}
  }
 })
}
function intercept(){
 let control,count
 self.addEventListener('message',e=>{
  control=e.data.injection;delete e.data.injection
  count=0
  if(control.drop)e.ports[0].postMessage=()=>{}
 })
 const now=Date.now
 Date.now=()=>now()+(control?.offset??0)
 const rand=crypto.getRandomValues.bind(crypto)
 crypto.getRandomValues=a=>control?.collision?a.fill(0):control?.low&&a.length===1?a.fill(0):rand(a)
 for(const k of ['put','add','delete']){
  const orig=IDBObjectStore.prototype[k]
  IDBObjectStore.prototype[k]=function(...args){
   const q=orig.apply(this,args)
   if(++count===control.abort){
    const tx=this.transaction
    q.addEventListener('success',()=>tx.abort())
   }
   return q
  }
 }
}
await ctx.route('**/entry.mjs',async r=>{
 const response=await r.fetch()
 await r.fulfill({response,body:'('+intercept.toString()+')();\n'+await response.text()})
})
try{
 await init(page)
 const id=()=>crypto.randomUUID().replaceAll('-','')
 const db=(...args)=>page.evaluate(a=>readDB(...a),args)
 const inject=x=>page.evaluate(x=>{window.inject=x},x)
 const send=(c,p=page,k='creator')=>p.evaluate(([c,k])=>client.send(c,k),[c,k])
 const ok=async c=>{const r=await send(c);verify('Response',r);assert.ok(r.ok,c.op+' '+r.error);return r.result}
 const write=(op,args={})=>({op,requestId:id(),...args})
 const identity={name:'Twin',age:30,sex:'Female'}
 const begin=(method='buy')=>write('Begin',{method,identity})
 const stamp=({draft,rev})=>({draft,rev})
 const pick=(field,slot,option)=>({field,slot,option,quantity:1})
 const chem=[pick('species','species','s229'),pick('background','background','b366'),pick('branch','b366.branch0','skill.survival'),...['per','agi','int','lck'].map(k=>pick('penalty','b366.penalty',k))]
 const edit=(d,picks=chem)=>ok({op:'Propose',...stamp(d),edit:{kind:'choices',choices:{...identity,picks}}})
 const replacement=async d=>write('Replace',{...stamp(d),proposal:(await edit(d)).proposal})
 const complete=async d=>write('Complete',{...stamp(d),review:(await ok({op:'Preview',...stamp(d)})).review})
 const make=async()=>complete(await ok(await replacement(await ok(begin()))))
 const grid=async(c,preflight=false,channel='creator')=>{
  const before=await db()
  for(let n=1;n<50;n++){
   await inject({abort:n})
   const r=await send(c,page,channel)
   await inject({})
   if(preflight&&n===5){
    assert.equal(r.error,'storage')
    assert.ok(await db('intents',c.requestId))
    console.log('PASS Start allocation 4 writes and durable pending')
    return
   }
   if(r.ok){
    assert.ok(n>1)
    const committed=await db()
    assert.deepEqual(await send(c,page,channel),r)
    assert.equal(await db(),committed)
    console.log('PASS rollback each write, retry, no duplicate',c.op,n-1)
    return r.result
   }
   assert.equal(r.error,'storage',c.op+' '+n+' '+r.error)
   assert.equal(await db(),before,c.op+' partial write '+n)
  }
  assert.fail('write grid')
 }
 const lost=async c=>{
  await inject({drop:true})
  await page.evaluate(c=>{client.send(c).catch(()=>{})},c)
  for(let i=0;!await db("receipts",c.requestId);i++){assert.ok(i<500);await new Promise(ok=>setTimeout(ok,10))}
  const before=await db()
  await init(page)
  const r=await page.evaluate(()=>client.recover())
  verify('Response',r)
  assert.ok(r.ok,c.op+' '+r.error)
  assert.equal(await db(),before)
  assert.deepEqual(await send(c),r)
  console.log('PASS lost '+c.op+' reply, reload, identical receipt')
  return r.result
 }
 const race=async(a,b)=>{
  const pair=await page.evaluate(async raws=>Promise.all(raws.map(raw=>new Promise(resolve=>{
   const {port1,port2}=new MessageChannel()
   port1.onmessage=e=>resolve(JSON.parse(e.data))
   worker.postMessage({channel:'creator',tab:JSON.parse(sessionStorage.getItem('ww15.creator.3.intent')).tab,raw},[port2])
  }))),[a,b].map(command=>canon({version:'ww15.creator.1',command})))
  assert.equal(pair.filter(v=>v.ok).length,1,JSON.stringify(pair.map(v=>v.error)))
  assert.ok(['conflict','stale','unavailable'].includes(pair[1].error))
  return pair[0].result
 }
 await ok({op:'Catalog'})
 const roll=await grid(begin('roll'))
 const rolled=await grid(write('Reroll',{...stamp(roll),ability:'STR'}))
 assert.equal(rolled.scores.remaining,2)
 await grid(write('Cancel',stamp(rolled)))
 const d=await ok(begin()),built=await grid(await replacement(d))
 const finish=await complete(built)
 const {completion}=await grid(finish)
 await grid(write('DecideSave',{completion,save:false}))
 const sel=await ok({op:'Select',source:{kind:'session',completion},libraryRev:0})
 const start=write('Start',{selection:sel.selection,libraryRev:0})
 await grid(start,true)
 const intent=await db('intents',start.requestId)
 const {session}=await grid(start)
 assert.equal(session,intent.session)
 const root=await db('sessions',[session,'genesis',0])
 verify('Genesis',root.genesis)
 assert.throws(()=>verify('Genesis',{...root.genesis,secret:1}))
 assert.throws(()=>verify('Inspection',{audience:'observed',sheet:root.genesis.starter}))
 assert.throws(()=>verify('Response',{version:'ww15.creator.1',ok:true,op:'Start',result:{session,revision:1}}))
 assert.equal(root.genesis.withdrawal.draw.index,intent.index)
 assert.equal(await db('sessions'),2)
 assert.equal((await send(finish)).error,'unavailable')
 const view=async()=> (await send({op:'View',session},page,'play')).result
 const frame=await view()
 const act=write('Act',{session,revision:0,handle:frame.choices[0].handle})
 await grid(act,false,'play')
 assert.equal((await send({...act,requestId:id()},page,'play')).error,'stale')
 // Verify both direct and warm reads after an append, including rollover.
 for(let i=1;i<65;i++){
  const current=await view()
  assert.equal(current.revision,i)
  const choice=current.choices.find(x=>x.feet===5)
  assert.ok((await send(write('Act',{session,revision:i,handle:choice.handle}),page,'play')).ok)
 }
 for(const key of [['journal',1],['journal',65],['snapshot',32],['snapshot',64],['head',0],['genesis',0]]){
  const k=[session,...key],original=await db('sessions',k)
  assert.equal((await view()).revision,65)
  await db('sessions',k,canon({...original,extra:1}))
  assert.equal((await send({op:'View',session},page,'play')).ok,false)
  await db('sessions',k,canon(original))
 }
 assert.equal((await view()).revision,65)
 console.log('PASS warm journal and both retained snapshot checks at revision 65')
 const cmd=await make(),f=await lost(cmd)
 const yes=write('DecideSave',{save:true,completion:f.completion,libraryRev:0})
 const saved=await grid(yes)
 const target={entry:saved.entry.entry,edition:1}
 const originalListing=await db('listings',target.entry)
 const list={op:'List',archived:false,cursor:null}
 for(const patch of [{name:'Different'},{unlisted:true},{edition:2},{actions:[]},{archived:true}]){
  await db('listings',target.entry,canon({...originalListing,...patch}))
  assert.equal((await send(list)).ok,false)
  await db('listings',target.entry,canon(originalListing))
  assert.deepEqual((await ok(list)).entries,[originalListing])
 }
 const pendingDraft=await ok(begin()),profile=await db('metadata','profile')
 for(const patch of [{name:'Different'},{rev:9},{unexpected:1}]){
  const other=structuredClone(profile)
  Object.assign(other.drafts.find(x=>x.draft===pendingDraft.draft),patch)
  await db('metadata','profile',canon(other))
  assert.equal((await send({op:'Catalog'})).ok,false)
  await db('metadata','profile',canon(profile))
  assert.deepEqual((await ok({op:'Catalog'})).drafts,[{...stamp(pendingDraft),name:identity.name}])
 }
 await ok(write('Cancel',stamp(pendingDraft)))
 console.log('PASS A03 A27 summary controls and original restoration')
 const stored=await db('entries',target.entry)
 verify('Stored',stored)
 for(const alter of [
  s=>s.proof.trace=id(),s=>s.proof.receipt=id(),s=>s.book.draws[0].index=99,
  s=>s.definition.issuance.push(s.definition.issuance[0]),s=>s.ref[2]=id(),
  s=>s.definition.items.value.entries.reverse(),s=>s.proof.recipe.release=id()
 ]){
  const bad=structuredClone(stored);alter(bad)
  assert.notEqual(canon(stored),canon(bad))
  await db('entries',target.entry,canon(bad))
  assert.equal((await send({op:'ReadStarter',...target})).error,'invalid')
 }
 await db('entries',target.entry,canon(stored))
 assert.deepEqual((await ok({op:'ReadStarter',...target})).sheet,f.sheet)
 const selected=await ok({op:'Select',source:{kind:'saved',target},libraryRev:1})
 const start2=write('Start',{selection:selected.selection,libraryRev:1})
 await lost(start2)
 assert.equal((await send({...start2,libraryRev:2})).error,'conflict')
 const next=await ok(await make())
 const no=write('DecideSave',{save:false,completion:next.completion})
 const declined=await lost(no)
 const ss=await ok({op:'Select',source:declined.source,libraryRev:1})
 const release=write('Release',{completion:next.completion})
 await race(release,write('Start',{selection:ss.selection,libraryRev:1}))
 assert.equal((await send(no)).error,'unavailable')
 const other=await ok(await make())
 const n=write('DecideSave',{save:false,completion:other.completion})
 const chosen=await race(n,{...yes,requestId:id(),completion:other.completion})
 const sc=await ok({op:'Select',source:chosen.source,libraryRev:1})
 const run=()=>write('Start',{selection:sc.selection,libraryRev:1})
 const winner=await race(run(),run())
 assert.ok(winner.session)
 assert.equal(await db('entries'),1)
 assert.equal(await db('intents'),0)
 console.log('PASS opposite dispositions, release vs start, competing starts, forged graph/receipt, chem identity and withdrawal')
 const pre=await make()
 const oldState=await db()
 assert.equal(await page.evaluate(async c=>{
  const set=Storage.prototype.setItem
  Storage.prototype.setItem=()=>{throw Error('quota')}
  try{await client.send(c)}catch(e){return e.message}finally{Storage.prototype.setItem=set}
 },pre),'quota')
 assert.equal(await db(),oldState)
 await grid(write('Release',{completion:(await ok(pre)).completion}))
 console.log('PASS session persistence unavailable before Complete, safe retry')
 const live=await ok(await make())
 const second=await ctx.newPage()
 await second.goto(url)
 const key='ww15.creator.3.intent'
 const savedTab=await page.evaluate(k=>sessionStorage.getItem(k),key)
 assert.ok(!savedTab.includes('sheet'))
 assert.equal(await second.evaluate(async([k,v])=>{
  sessionStorage.setItem(k,v)
  try{await (await import('./transport.mjs')).connect()}catch(e){return e.message}
 },[key,savedTab]),'conflict')
 await second.evaluate(()=>sessionStorage.clear())
 await init(second)
 const scan=async offset=>second.evaluate(async offset=>{
  window.inject={offset}
  const r=await client.send({op:'Catalog'});if(!r.ok)throw Error(r.error)
 },offset)
 await scan(0);await scan(400000)
 assert.equal(await db('completions'),1)
 await page.evaluate(()=>client.close())
 await scan(0)
 await init(page)
 assert.equal((await page.evaluate(()=>client.recover())).result.completion,live.completion)
 await ok(write('DecideSave',{completion:live.completion,save:false}))
 await page.evaluate(()=>client.close())
 await scan(0);await scan(400000)
 assert.equal(await db('completions'),0)
 assert.equal(await db('entries'),1)
 assert.equal((await db('reservations',live.completion)).kind,'completion')
 await init(page)
 assert.equal((await page.evaluate(()=>client.recover())).error,'unavailable')
 console.log('PASS live lease, copied nonce refusal, grace recovery, abandoned decline purged without publication')
 await inject({collision:true})
 const zero=await ok(begin())
 assert.equal((await send(begin())).error,'conflict')
 await inject({})
 await ok(write('Cancel',stamp(zero)))
 await inject({low:true})
 const low=await ok(begin('roll'))
 await inject({})
 assert.equal(low.scores.base[2],3)
 const dead=await ok(await replacement(low))
 assert.equal(dead.status,'deadOnArrival')
 verify('Dead',dead)
 assert.equal((await send({op:'Preview',...stamp(dead)})).error,'unavailable')
 const restarted=await ok({...begin(),op:'Restart',...stamp(dead)})
 assert.notEqual(dead.draft,restarted.draft)
 assert.equal((await send({op:'Resume',draft:dead.draft})).error,'stale')
 console.log('PASS forced token collision and DOA restart')
}finally{await browser.close();server.close()}
