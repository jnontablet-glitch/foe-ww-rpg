import {url,browser,server,assert} from '../013/harness.mjs'
const origin=new URL(url).origin
const id=()=>crypto.randomUUID().replaceAll('-','')
const pick=(field,slot,option,quantity=1)=>({field,slot,option,quantity})
try{
 for(const variant of 'base bonus check price threshold raw feed talk cadence load'.split(' ')){
  const p=await browser.newPage()
  // Test-only call tracing. Production has no trace endpoint or console output.
  const calls=[]
  if(variant==='base'){
   p.on('console',m=>{if(m.text().startsWith('PRIVATE '))calls.push(JSON.parse(m.text().slice(8)))})
   await p.route('**/entry.mjs',async route=>{
    const original=await route.fetch()
    const src=(await original.text()).replace('const inputHash = await digest(channel + raw);','globalThis.currentOp=c.op;const inputHash = await digest(channel + raw);')
     .replace(/calls.push\(\{ name, release: [^;]+;/,'$& console.debug("PRIVATE "+JSON.stringify({op:globalThis.currentOp,...calls.at(-1)}));')
    await route.fulfill({response:original,body:src})
   })
  }
  const boot=async()=>{
   await p.goto(origin+'/'+variant+'/index.html')
   await p.evaluate(async()=>{window.client=await (await import('./transport.mjs')).connect()})
  }
  await boot()
  const call=async(op,args={},channel='creator')=>{
   const r=await p.evaluate(([command,channel])=>client.send(command,channel),[{op,...args},channel])
   assert.ok(r.ok,variant+' '+op+' '+r.error)
   return r.result
  }
  const identity={name:'Trial',age:25,sex:'Female'}
  const initial=await call('Begin',{identity,method:'buy',requestId:id()})
  const draft=initial.draft
  const stable=[pick('species','species','s220'),pick('background','background','b354'),pick('free','b354.free1','str'),
   ...['repair','sneak','leadership'].map((k,i)=>pick('branch','b354.branch'+i,'skill.'+k)),
   pick('specialty','stable-bred','stable-bred.careful-training'),pick('parameter','stable-bred.careful-training.skill','skill.leadership'),
   pick('traits','traits','trait.hoarder'),pick('traits','traits','t526'),pick('buy','purchase','i2695')]
  const driver=[pick('species','species','s220'),pick('background','background','b477')]
  const gun=[pick('species','species','s220'),pick('background','background','b384'),pick('specialty','b384.specialty','f390')]
  const citizen=[pick('species','species','s220'),pick('background','background','b296'),pick('free','b296.free0','str'),pick('free','b296.free1','cha'),...[0,1,2].map(i=>pick('branch','b296.branch'+i,'skill.leadership'))]
  const picks=variant==='load'?driver:variant==='feed'?gun:variant==='threshold'?citizen:stable
  const {proposal}=await call('Propose',{draft,rev:0,edit:{kind:'choices',choices:{...identity,picks}}})
  await call('Replace',{draft,rev:0,proposal,requestId:id()})
  const v=await call('Preview',{draft,rev:1})
  assert.ok(v.ready,JSON.stringify(v.issues))
  const {sheet,completion}=await call('Complete',{draft,rev:1,review:v.review,requestId:id()})
  assert.deepEqual(sheet,v.sheet)
  const {entry}=await call('DecideSave',{completion,save:true,libraryRev:0,requestId:id()})
  const target={entry:entry.entry,edition:1}
  const chosen=await call('Select',{libraryRev:1,source:{kind:'saved',target}})
  assert.deepEqual(chosen.sheet,sheet)
  const {session}=await call('Start',{libraryRev:1,selection:chosen.selection,requestId:id()})
  const view=()=>call('View',{session},'play')
  let frame=await view()
  assert.deepEqual(frame.actors[0].inspection.sheet,sheet)
  for(const label of ['c11.05','c10.05','c09.05','Who runs this crossing?']){
   const forecast=frame.choices.find(c=>c.label===label).forecast
   await call('Act',{session,revision:frame.revision,requestId:id(),handle:frame.choices.find(c=>c.label===label).handle},'play')
   frame=await view()
   assert.deepEqual(frame.clock,forecast)
  }
  await boot()
  const reopened=await view()
  if(variant==='base'){
   await p.goto(origin+'/bonus/index.html')
   const mixed=await p.evaluate(async()=>{const c=await (await import('./transport.mjs')).connect();return c.send({op:'Catalog'})})
   assert.equal(mixed.error,'version')
   await boot()
   assert.deepEqual((await view()).actors,reopened.actors)
  }
  assert.deepEqual(reopened.actors[0].inspection.sheet,sheet)
  assert.deepEqual(reopened.clock,frame.clock)
  if(variant==='load')assert.equal(sheet.load.value.packHauler,2)
  else if(variant==='threshold')assert.equal(sheet.leadership.value,4)
  else if(variant==='feed')assert.equal(sheet.feeds[0].rounds.capacity.value,11)
  else{
   assert.equal(v.settlement.value.charged,variant==='price'?51:50)
   assert.equal(sheet.load.value.hard,variant==='bonus'?18:17)
   assert.equal(sheet.hp.capacity.value,variant==='raw'?6:7)
   assert.equal(sheet.leadership.value,variant==='check'?6:5)
   assert.equal(frame.clock.elapsedSeconds,variant==='talk'?610:600)
   assert.equal(frame.clock.lastDue,variant==='cadence'?0:1)
  }
  console.log('PASS',variant,JSON.stringify({release:v.rules,hp:sheet.hp.capacity.value,lead:sheet.leadership.value,load:sheet.load.value,clock:frame.clock}))
  if(variant==='base'){
   for(const op of ['Preview','Complete','Select','Start','Act','View']){
    const evidence=calls.filter(row=>row.op===op)
    assert.ok(evidence.length,op)
    assert.ok(evidence.every(row=>row.inputHash&&row.outputHash&&row.release===v.rules))
    console.log('TRACE',op,JSON.stringify(evidence.slice(-4)))
   }
  }
  await p.close()
 }
}finally{await browser.close();server.close()}
