import {charge} from '../../packages/local/clock.ts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {loadLocale} from '../world.mjs'
import {parse,canon,token,handle,digest,wire,request,sized} from '../codec.mjs'
import {resolve,initial,clock} from '../reducer.mjs'
import {project} from '../frame.mjs'
import {reserve,advance,genesis,replay} from '../records.mjs'
const mode=process.argv[2]??'native'
const {connect,verifiedExport,recover}=await import(mode==='native'?'../engine.mjs':'../dist/engine.mjs')
const read=p=>JSON.parse(fs.readFileSync(p))
const pins=read('dist/pins.json'),raw=fs.readFileSync('dist/locale.json'),w=await loadLocale(raw)
const evidence=process.env.EVIDENCE??'dist/results'
fs.mkdirSync(evidence,{recursive:true})
const save=(file,data)=>fs.writeFileSync(evidence+'/'+mode+'-'+file+'.json',JSON.stringify(data,null,1))
const groups=[]
function pass(s){groups.push(s);console.log('PASS',s)}
const tour=read('test/WWTRPG-012-A2-WORLD-Comparison-v0.2.json')
class Memory{
 sessions=new Map()
 async head(id){return this.sessions.get(id)?.find(r=>r[0]==='head')?.[2]}
 async read(id){return structuredClone(this.sessions.get(id)??[])}
 async cas(id,head,rows,drop){
  const old=this.sessions.get(id)??[]
  if(old.find(r=>r[0]==='head')?.[2]!==head)return false
  const keep=old.filter(([k,i])=>k!=='head'&&!(k==='snapshot'&&i===drop))
  if(this.abort)throw Error('quota')
  this.sessions.set(id,[...keep,...rows])
  if(this.lost)throw Error('lost acknowledgement')
  return true
 }
}
function normalized(x){
 const m=new Map()
 return JSON.parse(JSON.stringify(JSON.parse(canon(x)),(_,v)=>{
  if(!handle(v))return v
  if(!m.has(v))m.set(v,'ref'+m.size)
  return m.get(v)
 }))
}
const ref=(f,x,y)=>f.terrain.find(c=>c.x===x&&c.y===y)?.handle
const actor=(f,name)=>f.actors.find(a=>a.name===name)
const write=['Walk','Open','Talk','CloseRound','ConfirmRemaining','CancelRemaining']
async function driver(db=new Memory(),id,world=w){
 const c=await connect(world,pins,db,id)
 const d={db,c}
 d.raw=q=>c.send(typeof q==='string'?q:JSON.stringify(q))
 d.make=(op,fields={})=>({version:wire,op,session:c.session,...op==='View'?{}:{actor:d.f.actor,expectedRevision:d.f.revision},...write.includes(op)?{requestId:token()}:{},...fields})
 d.run=async(op,fields={},expected=write.includes(op)?'committed':'query')=>{
  const q=d.make(op,fields),r=await d.raw(q)
  assert.equal(r.outcome,expected,JSON.stringify([op,r.outcome,r.reason,d.f?.revision]))
  assert.equal(r.requestId,q.requestId)
  if(r.frame)d.f=r.frame
  return r
 }
 d.walk=(leg,expected)=>d.run('Walk',{path:leg.map(p=>{const h=ref(d.f,...p);assert(h,'unknown '+p);return h})},expected)
 d.restore=async()=>driver(db,c.session,world)
 await d.run('View')
 return d
}
for(const [k,p] of Object.entries({engineDigest:'worker.mjs',reducerDigest:'reducer.mjs',rngFormatDigest:'rng.json'}))assert.equal(pins[k],await digest(fs.readFileSync('dist/'+p)))
assert.equal(w.G.size,768);assert.equal(w.E.size,1480)
await assert.rejects(loadLocale(raw.subarray(1)))
const malformed=Buffer.from(raw);malformed[50]^=1;await assert.rejects(loadLocale(malformed))
for(const invalid of ['{"a":1,"\\u0061":2}','01','1.0','-0','1e2','2147483648','"\\ud800"','[0,]','['.repeat(16)+'1'+']'.repeat(16),JSON.stringify(Array(65537).fill(1)),JSON.stringify(Object.fromEntries(Array.from({length:65},(_,i)=>[i,1])))]){
 assert.throws(()=>parse(invalid,8<<20),invalid.slice(0,30))
}
pass('Pinned engine, reducer, RNG, exact map and malformed JSON')
const start=await driver()
const f0=start.f
const q=start.make('Walk',{path:[ref(f0,5,16),ref(f0,6,16)]})
for(const bad of [{...q,session:token()},{...q,actor:42},{...q,requestId:'abc'},{...q,expectedRevision:true},{...q,extra:null},{...q,path:[]},{...q,path:Array(4098).fill(q.path[0])},{...q,op:'Eval'},JSON.stringify(q)+' '.repeat(192<<10)]){
 const r=await start.raw(bad);assert.equal(r.outcome,'rejected');assert(!('requestId'in r))
}
for(const bad of [{...q,actor:token()},{...q,path:[...q.path,token()]},{...q,path:[q.path[0],ref(f0,9,16)]}]){
 assert.deepEqual(await start.raw(bad),{version:wire,requestId:q.requestId,revision:0,outcome:'rejected',reason:'unavailable',facts:[]})
}
assert.deepEqual(start.f,(await start.run('View')).frame)
const who=actor(start.f,'Fair Weight')
await start.run('Select',{target:who.handle})
await start.run('Talk',{target:who.handle,topic:token()},'rejected')
const preview=(await start.run('Preview',{approach:who.handle})).result
assert.equal(preview.totalFeet,15)
const route=(await start.run('Preview',{destination:preview.stop})).result
assert.deepEqual(preview,route)
await start.run('Walk',{path:route.path})
const west=start.f,person=actor(west,'Fair Weight')
const talk=start.make('Talk',{target:person.handle,topic:person.topics[0].handle})
const accepted=await start.raw(talk);assert.equal(accepted.outcome,'committed')
const after=await start.restore()
const stale={...talk,requestId:token()}
assert.deepEqual(await after.raw(stale),{version:wire,outcome:'rejected',revision:2,requestId:stale.requestId,reason:'unavailable',facts:[]})
const retry=await after.raw(talk)
assert.deepEqual(retry.receipt,{outcome:'committed',revision:2})
assert.deepEqual(retry.facts,[])
assert.equal((await after.raw({...talk,topic:token()})).outcome,'rejected')
assert.equal((await after.run('Read',{fact:after.f.notebook[0].handle})).result.text,after.f.notebook[0].text)
await after.run('CloseRound')
const late=await start.raw(talk)
assert.equal(late.outcome,'retry');assert.equal(late.receipt.revision,2);assert.equal(late.revision,3);assert.equal(late.frame.clock.time,'08:10:00')
assert.equal(late.frame.usedFeet,0);assert.equal(late.frame.primary,1)
save('correlation',{stale:await after.raw(stale),retry:retry.receipt,advanced:{revision:late.revision,receipt:late.receipt}})
pass('Approach, fresh reselect, one Talk, read, exact retry, stale/conflict and advanced head')
const samples={spawn:f0,west,answered:accepted.frame,answeredRestore:retry.frame}
for(const [name,x,y] of [['loadingClosed',15,10],['partition',26,5],['counter',15,6],['printWest',14,5],['printEast',16,5],['bindNorth',25,4],['bindSouth',25,6],['weighNorth',9,15],['sign',7,16],['swing',10,8]]){
 const a=[...w.C.values()].find(c=>c.x===x&&c.y===y).id
 const state={...initial(w),at:a,seen:[...w.sight(a,[]).cells].sort()}
 const frame=project(w,state,token()).frame
 samples[name]=frame
 if(name==='loadingClosed'){
  const edge=frame.edges.find(e=>e.label==='Loading door')
  assert(!edge.far&&edge.direction==='N'&&!ref(frame,15,9))
  const cmd={op:'Open',edge:'e15.09-15.10'}
  const next=resolve(w,state,cmd).state
  assert.throws(()=>resolve(w,next,cmd))
  assert.throws(()=>resolve(w,next,{op:'CloseRound'}))
  samples.loadingOpened=project(w,next,token()).frame
  assert(ref(samples.loadingOpened,15,9))
 }
}
for(const [k,v] of Object.entries(samples))assert.deepEqual(normalized(v),normalized(read('test/views/'+k+'.json').frame),k)
save('frames',samples)
pass('Accepted projection specimens, visible counter, partition, one-sided loading edge and disclosure')
for(const name of ['tour','reverse'])for(const conversations of [false,true]){
 let d=await driver(),distance=0,index=0
 const trace=[]
 const {legs,stops}=tour.routes[name]
 for(const leg of legs){
  const walk=await d.walk(leg);distance+=walk.facts[0].feet
  index++;const stop=stops.find(t=>t.afterLeg===index)
  trace.push({leg,revision:d.f.revision,distance})
  if(stop&&conversations){
   if(!d.f.primary)await d.run('CloseRound')
   const p=actor(d.f,w.entities.get(stop.resident).name)
   await d.run('Talk',{target:p.handle,topic:p.topics[0].handle})
   trace.push({name:p.name,reply:d.f.notebook.at(-1).text,revision:d.f.revision})
  }
 }
 assert.equal(distance,480)
 assert.equal(d.f.notebook.length,conversations?3:0)
 assert.equal(d.f.clock.elapsedSeconds,conversations?1200:0)
 assert.deepEqual(normalized((await d.restore()).f),normalized(d.f))
 save(name+'-'+conversations,trace);pass(name+' 480ft conversations='+conversations)
}
const zig=(f,n)=>Array.from({length:n+1},(_,i)=>ref(f,5+i%2,16))
const trace=[]
let d=await driver()
const record=()=>trace.push([d.f.revision,d.f.terrain.find(t=>t.handle===d.f.actors[0].cell).x,d.f.usedFeet,(d.f.pending?.feetRequested??0)/5,d.f.clock.elapsedSeconds,d.f.clock.roundOrdinal])
await d.run('CloseRound',{},'rejected')
await d.run('Walk',{path:zig(d.f,598)})
await d.walk([[5,16],[5,15]])
await d.run('Walk',{path:[ref(d.f,5,15),ref(d.f,5,16),ref(d.f,7,16)]},'rejected')
await d.walk([[5,15],[5,16]])
assert.equal(d.f.usedFeet,3000);assert(!d.f.pending);assert.equal(d.f.clock.elapsedSeconds,0)
await d.run('CloseRound')
pass('Full disclosed tail rejection, exact fit, no automatic reset')
d=await driver()
// Reach A with odd step count by first starting a fresh round at B.
await d.walk([[5,16],[6,16]]);await d.run('CloseRound')
await d.run('Walk',{path:zig(d.f,599).reverse()})
record()
await d.run('Walk',{path:zig(d.f,602)},'paused')
record()
await d.run('ConfirmRemaining',{pending:d.f.pending.handle},'rejected')
for(let i=0;i<2;i++){
 d=await d.restore()
 await d.run('CloseRound');record()
 d=await d.restore()
 await d.run('ConfirmRemaining',{pending:d.f.pending.handle},i?'committed':'paused');record()
}
assert.deepEqual(trace.map(([r,x,u,n,e,o])=>[r-3,x,u,n,e-600,o-1]),[[0,5,2995,0,0,0],[1,6,3000,601,0,0],[2,6,0,601,600,1],[3,6,3000,1,600,1],[4,6,0,1,1200,2],[5,5,5,0,1200,2]])
save('P13',{columns:['revision','x','used','pendingSteps','elapsed','ordinal'],trace})
pass('P13 actual yard 602 edges, 1+600+1 with explicit restore/close/confirm')
d=await driver()
await d.run('Walk',{path:zig(d.f,4096)},'paused')
assert.equal(d.f.pending.feetRequested,17480)
const cancel=d.make('CancelRemaining',{pending:d.f.pending.handle})
await d.raw(cancel)
d=await d.restore()
assert.equal((await d.raw(cancel)).outcome,'retry')
assert.equal(d.f.usedFeet,3000);assert(!d.f.pending)
assert.equal(d.f.revision,2)
await d.run('CloseRound')
pass('4096-edge limit, pause, zero-cost revisioned cancel and reload retry')
d=await driver()
const inspectPath=[[5,16],[6,16],[7,16]]
await d.walk(inspectPath)
const plate=d.f.objects.find(o=>o.label==='Scale plate')
const prior=await d.db.read(d.c.session)
await d.run('Inspect',{target:plate.handle},'noEffect')
await d.run('Read',{fact:plate.handle})
await d.run('Inspect',{target:token()},'rejected')
assert.deepEqual(await d.db.read(d.c.session),prior)
const twin=await d.restore()
await d.run('CloseRound')
assert.equal((await twin.raw(twin.make('CloseRound'))).outcome,'rejected')
pass('Inspect/Read/refusal purity and stale second writer')
const altered=await loadLocale(raw)
for(const k of ['binder','book']){
 altered.blocked.delete(altered.entities.get(k).cell)
 altered.entities.delete(k)
}
const pair=await driver(new Memory(),undefined,altered)
assert.deepEqual(normalized(pair.f),normalized(f0))
const common={requestId:token(),target:token(),topic:token()}
assert.deepEqual(await pair.raw(pair.make('Talk',common)),await startAtSpawn())
async function startAtSpawn(){const b=await driver();return b.raw(b.make('Talk',common))}
const a=await driver()
for(const t of [a,pair])await t.walk(inspectPath)
assert.deepEqual(normalized(a.f),normalized(pair.f))
pass('Paired hidden/absent frames, correlated refusal and next result')
const db=new Memory()
d=await driver(db)
const lost=d.make('Walk',{path:zig(d.f,2)})
db.abort=true
const failure=await d.raw(lost)
assert.equal(failure.requestId,lost.requestId);assert.equal(failure.outcome,'storageFailure')
assert.equal((await d.restore()).f.revision,0)
db.abort=false;db.lost=true
assert.equal((await d.raw(lost)).outcome,'storageFailure')
db.lost=false
assert.equal((await d.raw(lost)).outcome,'retry')
d=await d.restore()
await d.run('CloseRound')
const id=d.c.session
const copy=await verifiedExport(w,pins,db,id)
for(const [kind,index,mutate] of [
 ['head',0,j=>j.pins.localeDigest='wrong'],['head',0,j=>j.version='foreign'],
 ['genesis',0,j=>j.elapsed++],['snapshot',2,j=>j.cursor++],
 ['journal',1,j=>j.cmd.path.reverse()&&j.cmd.path.pop()],['journal',2,j=>j.after='bad'],
 ['journal',2,j=>j.requestId=lost.requestId]]){
 const rows=structuredClone(copy)
 const row=rows.find(([k,i])=>k===kind&&i===index)
 const value=JSON.parse(row[2]);mutate(value);row[2]=canon(value)
 await assert.rejects(replay(w,pins,id,rows))
}
const stored=db.sessions.get(id)
stored.find(([k,i])=>k==='snapshot'&&i===2)[2]='bad'
await assert.rejects(d.restore())
const before=await db.read(id)
const fork=await recover(w,pins,db,id,1)
assert.equal((await driver(db,fork)).f.revision,1)
assert.deepEqual(await db.read(id),before)
pass('Atomic failure, lost ACK, corruption quarantine, prefix fork leaves original intact')
let g=await genesis(w,pins,token())
let pending=await advance(w,g,{op:'Walk',path:Array.from({length:603},(_,i)=>i%2?'c06.16':'c05.16')},token(),'0'.repeat(64))
const r=await reserve(w,pending,'Walk')
const cap=64<<20
const exact=await reserve(w,{...pending,size:pending.size+cap-r.peak},'Walk')
const over=await reserve(w,{...pending,size:pending.size+cap-r.peak+1},'Walk')
assert(exact.ok&&!over.ok&&exact.last===3)
const blocked={...pending.state,ordinal:1,used:0,elapsed:600}
altered.blocked.add('c06.16')
assert.throws(()=>resolve(altered,blocked,{op:'ConfirmRemaining'}))
assert(!resolve(altered,blocked,{op:'CancelRemaining'}).state.pending)
save('capacity',{initial:g.size,pending:pending.size,r,exact,over})
pass('Serialized exit peaks at 64 MiB and one extra byte, blocked suffix cancellable')
let roll=initial(w)
for(let i=0;i<96;i++){
 roll=resolve(w,roll,{op:'Walk',path:['c05.16','c06.16','c05.16']}).state
 roll=resolve(w,roll,{op:'CloseRound'}).state
}
assert.equal(clock(roll,w.d.clock).day,2);assert.equal(clock(roll,w.d.clock).time,'00:00:00')
assert.equal(clock({elapsed:charge(0,"encounter"),ordinal:1},{...w.d.clock,originSecond:85800}).time,'23:50:06')
pass('Day 2 midnight and separate 6-second display control')
// Abstract rules graph exists only in this test module. It never passes the locale reader.
const spec=read('frozen/inputs/WWTRPG-012-A-RULES-Vectors-v0.3.json').fixture
function abstract(){
 const G=new Map(),E=new Map(),C=new Map(),entities=new Map()
 for(const [id,[x,y]] of Object.entries(spec.cells)){
  C.set(id,{x:x+1,y:y+2,walkable:id!=='G',surface:'control'})
  G.set(id,new Map())
 }
 for(const id of spec.edges){
  const [a,b]=id,e={id,ends:[a,b],kind:id==='LK'?'wall':'passage',passable:!['LK','HF','CG','FG'].includes(id),interaction:true}
  E.set(id,e);G.get(a).set(b,e);G.get(b).set(a,e)
 }
 for(const [id,[name,cell,at]] of Object.entries(spec.actors)){
  entities.set(id,{id,name,cell,description:name,approaches:[{cell:at,edge:G.get(at).get(cell).id}],topics:[{id:id+'.topic',question:'Ask',replyKey:id+'.intro',answer:id+'.intro'}]})
 }
 return {G,E,C,entities,d:{clock:{yearAEW:299,originDay:1,originSecond:85800}},player:{id:'driver',cell:'A',name:'Test'},blocked:new Set(['H','M','O']),direction:(a,b)=>C.get(a).x<C.get(b).x?'E':'N',sight:()=>({cells:new Set(C.keys()),edges:new Set(E.values())})}
}
const fixture=abstract()
let run=await driver(new Memory(),undefined,fixture)
const S04=[]
const question=id=>{
 const o=actor(run.f,spec.actors[id][0]);return run.make('Talk',{target:o.handle,topic:o.topics[0].handle})
}
let original
for(const {action} of read('frozen/S04.json').steps){
 if(action.startsWith('talk ')){
  const q=question(action.at(-1))
  if(!original)original=q
  run.f=(await run.raw(q)).frame
 }else if(action.startsWith('walk ')){
  await run.walk([...action.slice(5)].map(k=>[fixture.C.get(k).x,fixture.C.get(k).y]))
 }else if(action==='restore')run=await run.restore()
 else if(action==='close')await run.run('CloseRound')
 else if(action.startsWith('retry')){
  const r=await run.raw(original);assert.equal(r.receipt.revision,1);run.f=r.frame
 }else if(action.startsWith('fresh'))assert.equal((await run.raw({...original,requestId:token()})).outcome,'rejected')
 else if(action!=='start')await run.run('Read',{fact:run.f.notebook[0].handle})
 const rows=await verifiedExport(fixture,pins,run.db,run.c.session)
 const s=JSON.parse(rows.find(([k,i])=>i===run.f.revision&&k===(i?'snapshot':'genesis'))[2])
 const replies={p:null,s:null,w:null}
 for(const a of s.answers)replies[a.actor]=a.reply
 S04.push({action,at:s.at,revision:s.revision,primary:s.primary,used:s.used,elapsed:s.elapsed,ordinal:s.ordinal,replies,draws:s.cursor,job:Object.hasOwn(s,'job')})
}
assert.deepEqual(S04,read('frozen/S04.json').steps)
save('S04',S04);pass('Isolated S04 11 snapshots, corrected T18 R5')
async function visit(x,y){
 const tester=await driver(),dest=[...w.C.values()].find(c=>c.x===x&&c.y===y).id
 const paths=new Map([[w.player.cell,[w.player.cell]]])
 for(const [a,path] of paths){
  if(a===dest)break
  for(const [k,e] of w.G.get(a))if(e.passable&&!w.blocked.has(k)&&!paths.has(k))paths.set(k,[...path,k])
 }
 const path=paths.get(dest)
 for(let i=1;i<path.length;i++){
  const target=w.C.get(path[i])
  await tester.run('Walk',{path:[tester.f.actors[0].cell,ref(tester.f,target.x,target.y)]})
 }
 return tester
}
for(const [x,y,x2,y2] of [[15,10,15,9],[10,8,11,8],[11,8,10,8],[15,9,15,10]]){
 const test=await visit(x,y)
 await test.run('CloseRound')
 const e=test.f.edges.find(e=>e.actions.includes('Open'))
 assert(e)
 if(y===10)assert(!e.far&&!ref(test.f,15,9))
 await test.run('Open',{edge:e.handle})
 assert.equal(test.f.usedFeet,0);assert.equal(test.f.primary,1)
 await test.run('CloseRound',{},'rejected')
 const back=await test.restore()
 await back.walk([[x,y],[x2,y2],[x,y]])
 assert.equal(back.f.usedFeet,10)
}
pass('Both authored doors from both endpoints with persisted state and round-trip')
const obstacle=await visit(15,6)
const printer=actor(obstacle.f,'Blue Carbon')
assert(printer&&!printer.inReach)
await obstacle.run('Talk',{target:printer.handle,topic:token()},'rejected')
await obstacle.walk([[15,6],[15,5]],'rejected')
const blind=await visit(26,5)
assert(!actor(blind.f,'Line Feed'))
await blind.run('Preview',{destination:token()},'rejected')
const plateBlock=await visit(15,16)
await plateBlock.walk([[15,16],[15,15]],'rejected')
pass('Actual walks to counter, opaque partition and ballast drum')
const samples2={}
const alt=await loadLocale(raw)
alt.entities.delete('binder');alt.blocked.delete('c25.05')
// Restore the original free B used by the paired initial-world probe.
altered.blocked.delete('c06.16')
samples2.absent=(await driver(new Memory(),undefined,altered)).f
const blindAt='c26.05'
samples2.partitionAbsent=project(alt,{...initial(alt),at:blindAt,seen:[...alt.sight(blindAt,[]).cells]},token()).frame
const pstate=resolve(w,{...initial(w),used:2990},{op:'Walk',path:['c05.16','c06.16','c07.16','c06.16','c05.16']}).state
samples2.paused=project(w,pstate,token()).frame
samples2.pausedRestore=project(w,structuredClone(pstate),token()).frame
samples2.afterClose=project(w,resolve(w,pstate,{op:'CloseRound'}).state,token()).frame
const away=await driver()
await away.walk([[5,16],[6,16],[7,16],[8,16]])
const speaker=actor(away.f,'Fair Weight')
await away.run('Talk',{target:speaker.handle,topic:speaker.topics[0].handle})
await away.walk([[8,16],[7,16],[6,16],[5,16]])
await away.walk(Array.from({length:8},(_,i)=>[5,16-i]))
samples2.away=away.f
for(const [name,frame] of Object.entries(samples2))assert.deepEqual(normalized(frame),normalized(read('test/views/'+name+'.json').frame),name)
assert.equal(Object.keys({...samples,...samples2}).length,21)
save('frames-extra',samples2)
pass('Remaining six projection fixtures including memory, pause and absent controls')
save('groups',groups)
