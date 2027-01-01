import {verify,coverage} from './conformance.mjs'
import {url,browser,server,assert} from '../013/harness.mjs'
try{
 const page=await browser.newPage()
 page.on('console',msg=>console.log(msg.text()))
 page.on('pageerror',e=>console.error(e))
 const boot=async()=>{
  await page.goto(url)
  await page.evaluate(async()=>{window.client=await (await import('./transport.mjs')).connect()})
 }
 await boot()
 const id=()=>crypto.randomUUID().replaceAll('-','')
 const rpc=async(command,channel='creator',error=null)=>{
  const r=await page.evaluate(([c,k])=>client.send(c,k),[command,channel])
  if(channel==='creator')verify('Response',r)
  if(command.op==='View'&&r.ok)for(const actor of r.result.actors)verify('Inspection',actor.inspection)
  if(error){assert.equal(r.error,error,command.op);return}
  assert.ok(r.ok,command.op+' '+r.error)
  return r.result
 }
 const call=(op,args={},err)=>rpc({op,...args},'creator',err)
 const play=(op,args={},err)=>rpc({op,...args},'play',err)
 const identity={name:' River Stone ',age:24,sex:'Female'}
 const begin=async(method='buy')=>call('Begin',{method,identity,requestId:id()})
 const stamp=d=>({draft:d.draft,rev:d.rev})
 const pick=(field,slot,option,quantity=1)=>({field,slot,option,quantity})
 const change=async(d,picks)=>call('Propose',{...stamp(d),edit:{kind:'choices',choices:{...d.choices,picks}}})
 const apply=async(d,p)=>{
  assert.ok(p.canApply,JSON.stringify(p.after.issues))
  return call('Replace',{...stamp(d),proposal:p.proposal,requestId:id()})
 }
 const edit=async(d,picks)=>apply(d,await change(d,picks))
 const preview=d=>call('Preview',stamp(d))
 const complete=async d=>{
  const p=await preview(d)
  assert.ok(p.ready,JSON.stringify(p.issues))
  return call('Complete',{...stamp(d),review:p.review,requestId:id()})
 }
 const save=async(d,rev)=>call('DecideSave',{completion:d.completion,save:true,libraryRev:rev,requestId:id()})
 const select=(s,rev)=>call('Select',{source:{kind:'saved',target:{entry:s.entry.entry,edition:1}},libraryRev:rev})
 const start=async s=>{
  const arg={selection:s.selection,libraryRev:s.libraryRev,requestId:id()}
  const a=await call('Start',arg)
  assert.deepEqual(a,await call('Start',arg))
  return a.session
 }
 const view=session=>play('View',{session})
 const step=async(session,label)=>{
  const v=await view(session),handle=v.choices.find(x=>x.label===label)?.handle
  assert.ok(handle,label)
  await play('Act',{session,revision:v.revision,requestId:id(),handle})
  return view(session)
 }
 assert.equal((await call('Catalog')).nodes.length,18)
 const d=await begin()
 assert.equal(d.sheet.name,'River Stone')
 const picks=[pick('species','species','s220'),pick('background','background','b296'),pick('free','b296.free0','str'),pick('free','b296.free1','cha'),...[0,1,2].map(n=>pick('branch','b296.branch'+n,'skill.leadership'))]
 const built=await edit(d,picks)
 const done=await complete(built)
 const saved=await save(done,0)
 const a=await start(await select(saved,1)),b=await start(await select(saved,1))
 assert.notEqual(a,b)
 assert.deepEqual((await view(a)).actors[1].inspection,{audience:'observed'})
 for(const cell of ['c11.05','c10.05','c09.05'])await step(a,cell)
 const talked=await step(a,'Who runs this crossing?')
 assert.equal(talked.clock.elapsedSeconds,600)
 assert.deepEqual(talked.clock.carry,['1','2'])
 assert.equal((await view(b)).answer,null)
 await boot()
 assert.equal((await view(a)).answer,talked.answer)
 await step(a,'c10.05')
 const back=await step(a,'c11.05')
 assert.deepEqual(back.clock.carry,['5','6'])
 console.log('PASS real worker lifecycle, two worlds, exact Talk and return across reload')
 const prefix=await play('Recover',{session:a,through:3,requestId:id()})
 assert.equal((await view(prefix.session)).answer,null)
 assert.equal((await view(a)).answer,talked.answer)
 const archived=await call('Archive',{entry:saved.entry.entry,edition:1,libraryRev:1,archived:true,requestId:id()})
 assert.equal(archived.libraryRev,2)
 assert.equal((await call('List',{archived:true,cursor:null})).entries.length,1)
 const restored=await call('Archive',{entry:saved.entry.entry,edition:1,libraryRev:2,archived:false,requestId:id()})
 assert.equal(restored.libraryRev,3)
 console.log('PASS prefix branch and archive restore')
 const careful=pick('parameter','stable-bred.careful-training.skill','skill.leadership')
 const stable=[pick('species','species','s266'),pick('background','background','b354'),pick('free','b354.free1','int'),
  ...['repair','sneak','repair'].map((k,i)=>pick('branch','b354.branch'+i,'skill.'+k)),pick('extra','extra.n0','skill.leadership'),
  pick('specialty','stable-bred','stable-bred.careful-training'),careful]
 let draft=await edit(await begin(),stable)
 const base=(await preview(draft))
 assert.ok(base.ready,JSON.stringify(base.issues))
 const branch=v=>v.slots.find(x=>x.slot==='b354.branch1').options
 const repair=branch(base).find(x=>x.key==='skill.repair')
 assert.equal(repair.enabled,false)
 assert.match(repair.reason,/differ from education/)
 assert.equal(branch(base).find(x=>x.key==='skill.sneak').enabled,true)
 assert.equal(base.slots.find(x=>x.slot==='b354.branch2').options.find(x=>x.key==='skill.repair').enabled,true)
 console.log('PASS conflicting upbringing disabled with reason, separate third grant enabled')
 const lead=s=>s.skills.find(t=>t.label==='Leadership')
 assert.equal(base.sheet.leadership.value,lead(base.sheet).baseline.value+2)
 const broken=await change(draft,stable.map(p=>p.field==='extra'?{...p,option:'skill.medicine'}:p))
 assert.deepEqual(broken.after.removed,[careful])
 assert.ok(broken.after.issues.some(p=>p.slot===careful.slot))
 await call('Discard',{...stamp(draft),proposal:broken.proposal})
 const lore=await change(draft,stable.map(p=>p.field==='specialty'?{...p,option:'stable-bred.technical-education'}:p))
 assert.deepEqual(lore.after.removed,[careful])
 assert.ok(lore.after.sheet.effects.some(e=>e.detail.includes('deferred')))
 assert.equal(lore.after.sheet.leadership.value,base.sheet.leadership.value-2)
 draft=await apply(draft,lore)
 assert.ok((await preview(draft)).ready)
 draft=await edit(draft,stable)
 const frozen=await complete(draft)
 const shelf=await save(frozen,3),chosen=await select(shelf,4)
 assert.deepEqual(chosen.sheet,frozen.sheet)
 const sid=await start(chosen)
 await boot()
 assert.deepEqual((await view(sid)).actors[0].inspection.sheet,frozen.sheet)
 console.log('PASS trained bonus, visible removal, Lore, reselect, freeze, start and inspection after reload')
 let roller=await begin('roll')
 for(let i=0;i<3;i++){
  const args={...stamp(roller),ability:'STR',requestId:id()}
  roller=await call('Reroll',args)
  assert.deepEqual(await call('Reroll',args),roller)
  await call('Reroll',{...args,ability:'END'},'conflict')
 }
 await call('Reroll',{...stamp(roller),ability:'STR',requestId:id()},'unavailable')
 await boot()
 assert.deepEqual((await call('Resume',{draft:roller.draft})).scores,roller.scores)
 const reset=await call('Restart',{...stamp(roller),identity,method:'buy',requestId:id()})
 const randomized=await call('Randomize',{...stamp(reset),field:'species',requestId:id()})
 assert.equal(randomized.choices.picks.length,1)
 await call('Cancel',{...stamp(randomized),requestId:id()})
 await call('Resume',{draft:reset.draft},'stale')
 console.log('PASS reroll budget, retry conflict, restart, randomize and cancel')
 // Use the approved haul9 grant words. A random pair can already exceed
 // the target before the test buys the remaining load.
 async function beginDriver(picks){
  await page.route('**/entry.mjs',async route=>{
   const response=await route.fetch()
   const harness='const haulWords=[13,42],haulRand=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1&&haulWords.length?a.fill(haulWords.shift()):haulRand(a);'
   await route.fulfill({response,body:harness+'\n'+await response.text()})
  })
  try{await boot();return await edit(await begin(),picks)}
  finally{await page.unroute('**/entry.mjs')}
 }
 const carrier=[pick('species','species','s220'),pick('background','background','b477'),pick('traits','traits','trait.hoarder')]
 let driver=await beginDriver(carrier)
 for(let i=0;i<2;i++)driver=await apply(driver,await call('Propose',{...stamp(driver),edit:{kind:'point',step:{ability:'STR',delta:1}}}))
 const initial=await preview(driver)
 assert.ok(initial.ready,JSON.stringify(initial.issues))
 const n=13-initial.sheet.load.value.chargedBulk
 assert.ok(n>=0&&n<=16)
 const loadTo=async bulk=>{
  driver=await edit(driver,[...carrier,pick('buy','purchase','i2695',n+bulk-13)])
  const v=await preview(driver)
  assert.ok(v.ready,JSON.stringify(v.issues))
  const s=v.sheet
  assert.deepEqual([s.load.value.soft,s.load.value.hard,s.load.value.chargedBulk],[17,22,bulk])
  assert.equal(s.scores[0].raw.value,16)
  assert.equal(s.scores[0].effectiveMod.value,bulk===13?2:3)
  return s
 }
 const active=await loadTo(13)
 const inactive=await loadTo(14)
 assert.deepEqual(active.hp,inactive.hp)
 assert.notEqual(active.scores[2].effectiveMod.value,inactive.scores[2].effectiveMod.value)
 assert.deepEqual(await loadTo(13),active)
 await boot()
 assert.deepEqual((await preview(driver)).sheet,active)
 const completeDriver=await complete(driver)
 const decline=await call('DecideSave',{completion:completeDriver.completion,save:false,requestId:id()})
 await boot()
 assert.deepEqual((await page.evaluate(()=>client.recover())).result,decline)
 const sel=await call('Select',{source:decline.source,libraryRev:4})
 const world=await start(sel)
 assert.deepEqual((await view(world)).actors[0].inspection.sheet,active)
 await call('Select',{source:decline.source,libraryRev:4},'unavailable')
 console.log('PASS 13-14-13 Hoarder, original grants, restart of worker, same-tab unsaved source, single consumption')
 const abandon=await complete(await edit(await begin(),picks))
 await call('Release',{completion:abandon.completion,requestId:id()})
 console.log('PASS all 19 command operations')
 // Abort the live IndexedDB transaction in a test-only instrumented copy of this worker.
 await page.route('**/entry.mjs',async route=>{
  const original=await route.fetch()
  const instrumentation=`
   const insert=IDBObjectStore.prototype.add
   IDBObjectStore.prototype.add=function(v,k){
    const q=insert.call(this,v,k)
    if(this.name==='sessions'&&k[1]==='genesis')q.onsuccess=()=>this.transaction.abort()
    return q
   }
  `
  await route.fulfill({response:original,body:instrumentation+await original.text()})
 })
 await boot()
 const faultStart=await select(saved,4)
 const beforeAbort=await page.evaluate(async()=>{
  const get=q=>new Promise(ok=>q.onsuccess=()=>ok(q.result))
  const db=await get(indexedDB.open('ww15-creator-v1'))
  const count=await get(db.transaction('sessions').objectStore('sessions').count())
  db.close();return count
 })
 const requestId=id()
 await call('Start',{requestId,selection:faultStart.selection,libraryRev:4},'storage')
 const pending=await page.evaluate(async id=>{
  const get=q=>new Promise(ok=>q.onsuccess=()=>ok(q.result))
  const db=await get(indexedDB.open('ww15-creator-v1'))
  const count=await get(db.transaction('sessions').objectStore('sessions').count())
  const intent=JSON.parse(await get(db.transaction('intents').objectStore('intents').get(id)))
  db.close();return {count,session:intent.session}
 },requestId)
 assert.equal(pending.count,beforeAbort)
 await page.unroute('**/entry.mjs')
 await boot()
 const retry=await page.evaluate(()=>client.recover())
 assert.equal(retry.result.session,pending.session)
 assert.equal((await view(pending.session)).revision,0)
 console.log('PASS aborted genesis atomic rollback, private intent and original session recovery')
 const original=await page.evaluate(async session=>{
  const get=q=>new Promise(ok=>q.onsuccess=()=>ok(q.result))
  const db=await get(indexedDB.open('ww15-creator-v1'))
  const store=()=>db.transaction('sessions','readwrite').objectStore('sessions')
  const k=[session,'head',0],raw=await get(store().get(k)),head=JSON.parse(raw)
  head.state.at='c03.03'
  await get(store().put(JSON.stringify(head),k))
  db.close()
  return raw
 },a)
 await play('View',{session:a},'invalid')
 const repaired=await play('Recover',{session:a,through:4,requestId:id()})
 assert.equal((await view(repaired.session)).answer,talked.answer)
 assert.equal((await view(b)).answer,null)
 console.log('PASS altered head refused, verified prefix recovered, sibling unaffected')
 const entered=await begin()
 const duplicateInput={...stamp(entered),edit:{kind:'choices',choices:{...entered.choices,picks:stable.map(o=>o.slot==='b354.branch1'?{...o,option:'skill.repair'}:o)}}}
 const denied=await call('Propose',duplicateInput)
 assert.equal(denied.canApply,false)
 assert.ok(denied.after.issues.some(i=>i.slot==='b354.branch1'))
 await call('Cancel',{...stamp(entered),requestId:id()})
 const chemPicks=[pick('species','species','s220'),pick('background','background','b366'),pick('branch','b366.branch0','skill.survival'),
 ...['per','agi','int','lck'].map(k=>pick('penalty','b366.penalty',k))]
 const person=await edit(await begin(),chemPicks)
 const chem=await complete(person)
 const accepted=await save(chem,4)
 const w=await start(await select(accepted,5))
 const now=await view(w)
 assert.deepEqual(now.actors[0].inspection.sheet.hp,chem.sheet.hp)
 await boot()
 assert.deepEqual((await view(w)).actors,now.actors)
 console.log('PASS distinct upbringing, full health through Chem Addict start and reopen')
 const background=(n,s=220)=>[pick('species','species','s'+s),pick('background','background','b'+n)]
 const debt=[...background(457),pick('free','b457.free0','cha'),pick('penalty','b457.penalty','per'),pick('branch','b457.branch1','skill.sneak'),pick('specialty','b457.specialty','f465'),pick('buy','debtor','i1265'),pick('buy','purchase','i1265')]
 let borrower=await begin()
 const first=await change(borrower,debt)
 const second=await change(borrower,debt)
 await call('Replace',{...stamp(borrower),proposal:first.proposal,requestId:id()},'stale')
 const setDebt={...stamp(borrower),proposal:second.proposal,requestId:id()}
 borrower=await call('Replace',setDebt)
 assert.deepEqual(await call('Replace',setDebt),borrower)
 const prior=await preview(borrower)
 assert.ok(prior.ready,JSON.stringify(prior.issues))
 assert.equal(prior.settlement.value.charged,25)
 assert.equal(prior.settlement.value.personalUsed,0)
 const water=prior.sheet.items.filter(i=>i.label.includes('Dirty'))
 assert.deepEqual(water.map(i=>i.origin).sort(),['grant','purchase'])
 assert.equal(new Set(water.map(i=>i.ordinal)).size,2)
 const dropped=await change(borrower,[...background(347),...debt.slice(2)])
 assert.ok(dropped.after.removed.some(v=>v.slot==='debtor'))
 borrower=await apply(borrower,dropped)
 assert.ok(!borrower.sheet.obligations.some(i=>i.label==='Debt'))
 assert.ok(!borrower.sheet.items.some(i=>i.origin==='grant'))
 borrower=await edit(borrower,debt)
 await boot()
 assert.deepEqual((await preview(borrower)).sheet,prior.sheet)
 const invalid=await change(borrower,[...debt,pick('buy','purchase','unknown')])
 assert.equal(invalid.canApply,false)
 await call('Cancel',{...stamp(borrower),requestId:id()})
 console.log('PASS A-B-A debtor payment, separate identical water, receipt reuse, supersession and forged option')
 const courier=await edit(await begin(),background(347))
 const envelope=await complete(courier)
 const publishOnce=async f=>{
  const {source}=await call('DecideSave',{completion:f.completion,save:false,requestId:id()})
  return start(await call('Select',{source,libraryRev:5}))
 }
 const mail=await publishOnce(envelope)
 const mailView=await view(mail)
 assert.ok(mailView.actors[0].inspection.sheet.obligations.some(i=>i.label==='Mail'&&i.detail==='3 pending'))
 assert.ok(!/targets|mailTargets|receipt|serial|holder|issuance|originDayPrivate/.test(JSON.stringify(mailView)))
 const stale=mailView.choices[0].handle
 await view(mail)
 await play('Act',{session:mail,revision:0,handle:stale,requestId:id()},'stale')
 assert.equal((await view(mail)).revision,0)
 console.log('PASS pending mail and no targets, invalidated previous frame')
 for(const bulk of [9,14]){
  const base=background(477)
  let e=await beginDriver(base)
  for(let i=0;i<2;i++)e=await apply(e,await call('Propose',{...stamp(e),edit:{kind:'point',step:{ability:'STR',delta:1}}}))
  e=await apply(e,await call('Propose',{...stamp(e),edit:{kind:'point',step:{ability:'AGI',delta:1}}}))
  const delta=bulk-e.sheet.load.value.chargedBulk
  assert.ok(delta>0)
  e=await edit(e,[...base,pick('buy','purchase','i2695',delta)])
  const snap=await preview(e)
  assert.equal(snap.sheet.load.value.chargedBulk,bulk)
  assert.deepEqual([snap.sheet.rates[0].feet.value,snap.sheet.dodge.value],bulk===9?[30,13]:[20,12])
  const run=await publishOnce(await complete(e))
  for(const cell of ['c11.05','c10.05','c09.05','Who runs this crossing?'])await step(run,cell)
  await boot()
  assert.deepEqual((await view(run)).actors[0].inspection.sheet,snap.sheet)
  await step(run,'c10.05')
  const {clock}=await step(run,'c11.05')
  assert.equal(clock.elapsedSeconds+6*Number(clock.carry[0])/Number(clock.carry[1]),bulk===9?605:607.5)
  console.log('PASS Earth Driver',bulk,clock)
 }
 await call('ReadStarter',{entry:saved.entry.entry,edition:1})
 coverage()
}finally{await browser.close();server.close()}
