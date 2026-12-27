import {client} from './rpc.mjs'
import {fs,out,server,browser,assert as a} from './harness.mjs'
import {registry} from '../../packages/characters013/service.mjs'
import {disclosure} from '../../packages/characters013/project.mjs'
import {canon,digest} from '../../core013/codec.mjs'
import trusted from './private.json' with {type:'json'}
import ui from './inputs/WWTRPG-013-A-UI-Examples-v0.2.json' with {type:'json'}
import world from './inputs/WWTRPG-013-A-WORLD-Vectors-v0.2.json' with {type:'json'}
try{
 const {page,rpc,load,move}=await client(true)
 const test=(action,campaign)=>rpc({control:'test',action,campaign})
 const svc=await registry(trusted),seed=canon(svc.entries)
 const A=(await test('seed','qa.a')).session,B=(await test('seed','qa.b')).session
 a.ok(A&&B&&A!==B)
 const beforeB=await load(B),originalB=await test('read')
 const f=await load(A)
 const snapshots={worldAInitial:await test('read'),worldAAfterSpend:await test('spend')}
 await page.evaluate(()=>restart())
 const g=await load(A);snapshots.worldAReload=await test('read')
 await load(B);snapshots.worldBUnchanged=await test('read')
 a.deepEqual(snapshots.worldAReload,snapshots.worldAAfterSpend)
 a.deepEqual(snapshots.worldBUnchanged,originalB)
 const mask=x=>JSON.stringify({...x,revision:0}).replace(/[0-9a-f]{32}/g,'HANDLE')
 a.equal(mask(f),mask(g));a.equal(mask(f),mask(beforeB))
 const evidence={}
 for(const [label,{head,raw,state,session}] of Object.entries(snapshots)){
  a.equal(await digest(raw),head.stateHash)
  a.equal(head.generation,state.revision);a.equal(head.session,session)
  const source=canon(state),d=state.domain
  a.equal(d.campaign,session===A?'qa.a':'qa.b')
  a.deepEqual(d.ledger,svc.stage(d.campaign).ledger)
  a.equal(d.actors.length,9);a.equal(d.actors.filter(x=>x.placement).length,4)
  a.deepEqual(d.items,svc.stage(d.campaign).items)
  a.equal(d.main[1],'map.visitor')
  const [pc,other]=['sample.pc','sample.second'].map((slot,i)=>{
   const actor=structuredClone(svc.row(d,[d.campaign,slot]));a.equal(actor.placement,null)
   a.equal(svc.resolve(actor.definition).name,'Copper Gauge')
   actor.placement={cell:i?'fixture-right':'fixture-left',footprint:1};return actor
  })
  const scope={kind:'test-only',campaign:d.campaign,session,branch:head.chain,head:head.stateHash,revision:state.revision}
  const live=new Set(['fixture-left','fixture-right'])
  const open=(main=pc,actors=[pc,other],viewer=main.id)=>disclosure(svc,{campaign:d.campaign,pins:d.pins,main:main.id,actors},scope,live,viewer,[main.id],main.id)
  const p=open(),q=p.select(pc.id),o=p.select(other.id),card=p.inspect(q)
  a.deepEqual(card,world.privateReview.cards[label]);a.deepEqual(card,ui.proposedSelfExamples[label]);a.deepEqual(p.inspect(o),{audience:'observed'})
  for(const k of Object.keys(q))a.throws(()=>p.inspect({...q,[k]:'foreign'}))
  const switched=open(other);a.throws(()=>switched.inspect(q))
  a.deepEqual(switched.inspect(switched.select(pc.id)),{audience:'observed'})
  a.throws(()=>open(pc,[pc,other],other.id))
  a.throws(()=>open(pc,[pc,pc]));a.throws(()=>open(pc,[pc,{...other,placement:pc.placement}]))
  a.throws(()=>open({...pc,values:{...pc.values,dead:{state:'known',value:true}}},[{...pc,values:{...pc.values,dead:{state:'known',value:true}}},other]))
  live.delete('fixture-right');a.throws(()=>p.inspect(o));p.revoke();a.throws(()=>p.inspect(q))
  a.equal(source,canon(state));evidence[label]={head,card,ledger:d.ledger,owner:d.items[0].owner}
 }
 await load(A)
 for(const op of ['wear','progress','relation','death'])a.ok((await test(op)).head,op)
 const end=(await test('read')).state.domain,pc=svc.row(end,['qa.a','sample.pc'])
 a.equal(end.items[0].durability.current.value,19);a.equal(pc.values.xp.value.amount,1)
 a.equal(pc.values.dead.value,true);a.equal(end.links[0].status.state,'known')
 const fork=(await rpc({control:'recover',session:A,through:1})).session
 const v=await load(fork);a.equal((await rpc(move(v))).outcome,'committed')
 a.equal((await test('read')).state.domain.main[1],'map.visitor')
 await load(A);a.deepEqual((await test('read')).state.domain,end)
 await load(B);a.deepEqual(await test('read'),originalB);a.equal(canon(svc.entries),seed)
 fs.writeFileSync(out+'/snapshots.json',JSON.stringify(evidence,null,2))
 console.log('PASS two disposable worker campaigns, four verified snapshots, private disclosure, fork and mutation isolation')
}finally{await browser.close();server.close()}
