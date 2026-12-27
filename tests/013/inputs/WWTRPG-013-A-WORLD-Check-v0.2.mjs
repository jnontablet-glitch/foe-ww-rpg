// Review oracle for finite fixtures only. Never ingest arbitrary saves here.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const hash=b=>createHash('sha256').update(b).digest('hex')
const bytes=fs.readFileSync(new URL('./WWTRPG-013-A-WORLD-Vectors-v0.2.json',import.meta.url))
assert.equal(hash(bytes),'1e32e07d67a61ab1334a11f484c2946d031ea66313960f20521eba2a09ac672d')
const v=JSON.parse(bytes), copy=structuredClone, enc=JSON.stringify
function check(ok,error){if(!ok)throw Error(error)}
const key=k=>check(typeof k==='string'&&/^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)*$/.test(k)&&k.length<=64,'grammar')
const registry=new Map()
function register(d){
 key(d.key)
 const k=enc([d.key,d.version])
 if(registry.has(k))check(enc(registry.get(k))===enc(d),'conflict')
 else registry.set(k,copy(d))
}
v.definitions.forEach(register)
function lookup([k,n]){key(k);const d=registry.get(enc([k,n]));check(d,'missing');return d}
function spawn(w,ref,slot,cell=null,main=false){
 const d=lookup(ref),p=d.projection
 key(slot)
 check(!w.rows.some(a=>a.slot===slot),'slot')
 check(d.kind==='template'||!w.rows.some(a=>a.ref[0]===ref[0]),'unique')
 const id=w.id+'.instance.'+slot
 const a={id,slot,ref,cell,main,dead:false,links:[],hp:p?.hp?.[0]??'unknown',sp:Array.isArray(p?.sp)?p.sp[0]:'unknown',
 xp:p?.xp??'unknown',caps:p?.caps??'unknown',raw:copy(p?.raw??'unknown'),
 items:Array.isArray(p?.items)?p.items.map((item,i)=>({id:id+'.item.i'+i,owner:id,seed:item.id,durability:copy(item.durability),equipped:item.equipped})):'unknown'}
 w.rows.push(a);return a
}
function build(id){
 key(id)
 const w={id,pins:copy(v.pins),rows:[],goals:[id+'.goal.test']}
 for(const b of v.bindings)spawn(w,b.definition,'map.'+b.actor,b.cell,b.main)
 for(const [k,n,s] of v.disposable)spawn(w,[k,n],s)
 const pc=w.rows[4]
 pc.links=[{kind:'relation',target:w.rows[5].id},{kind:'goal',target:w.goals[0]}]
 return w
}
function validate(w){
 check(enc(w.pins)===enc(v.pins),'pin')
 const ids=new Set(w.rows.map(a=>a.id)),items=new Set(),unique=new Set(),cells=new Set()
 check(ids.size===w.rows.length,'identity')
 check(w.rows.filter(a=>a.main).length===1,'control')
 for(const a of w.rows){
  const d=lookup(a.ref),p=d.projection
  check(a.id===w.id+'.instance.'+a.slot,'identity')
  if(d.kind==='unique'){check(!unique.has(d.key),'unique');unique.add(d.key)}
  check(enc(a.raw)===enc(p?.raw??'unknown'),'facts')
  check(p?.caps===undefined||p.caps==='unknown'?a.caps==='unknown':Number.isSafeInteger(a.caps)&&a.caps>=0,'wallet')
  for(const k of ['hp','sp']){
   const pool=p?.[k]
   check(Array.isArray(pool)?Number.isSafeInteger(a[k])&&a[k]>=0&&a[k]<=pool[1]:a[k]==='unknown','facts')
  }
  for(const l of a.links)check(l.kind==='relation'?ids.has(l.target):l.kind==='goal'&&w.goals.includes(l.target),'link')
  if(a.items!=='unknown')for(const i of a.items){
   check(i.owner===a.id,'owner');check(!items.has(i.id),'item');items.add(i.id)
  }
  if(a.cell!==null){check(!cells.has(a.cell),'placement');cells.add(a.cell)}
 }
 for(const b of v.bindings){
  const a=w.rows.find(x=>x.slot==='map.'+b.actor)
  check(a&&enc(a.ref)===enc(b.definition)&&a.main===b.main,'binding')
  if(!b.main)check(a.cell===b.cell,'placement')
 }
}
function pick(w,actor,revision,visible){
 check(revision===0,'stale');check(visible.includes(actor),'hidden')
 return w.rows.find(a=>a.slot==='map.'+actor)
}
const A=build('qa.a'),B=build('qa.b'),before=enc(B),defs=enc([...registry])
const balances=a=>[a.caps,a.hp,a.sp]
validate(A);validate(B);assert.deepEqual(A,build('qa.a'))
const pc=A.rows[4],other=B.rows[4]
assert.notEqual(pc.id,other.id);assert.notEqual(pc.items[0].id,other.items[0].id)
assert.deepEqual(balances(pc),v.expected.untouched)
pc.caps--;pc.hp--;pc.sp--;pc.items[0].durability[0]--;pc.xp++;pc.links=[];pc.dead=true
A.rows[0].cell='c08.16'
validate(A);assert.deepEqual(balances(pc),v.expected.afterSpend)
assert.equal(enc(B),before);assert.deepEqual(balances(other),v.expected.untouched)
assert.equal(enc([...registry]),defs);assert.deepEqual(JSON.parse(enc(A)),A)
assert.equal(lookup(B.rows[5].ref).projection.ground,30)
assert.equal(lookup(B.rows[6].ref).projection.printedMods[3],0)
assert.equal(B.rows[7].raw[3],'unknown')
const mutations={
 duplicateUnique:w=>spawn(w,['qa.rules.pc',1],'extra'),
 revisionDuplicate:w=>spawn(w,['qa.rules.pc',2],'extra'),
 duplicateSlot:w=>spawn(w,['qa.rules.scout',1],'sample.one'),
 unknownKey:w=>w.rows[5].ref[0]='qa.none',unknownVersion:w=>w.rows[5].ref[1]=99,
 unsafeKey:w=>w.rows[5].ref[0]='../qa',foreignOwner:w=>w.rows[4].items[0].owner=pc.id,
 doubleItem:w=>w.rows[4].items.push(copy(w.rows[4].items[0])),
 foreignRelation:w=>w.rows[4].links[0].target=pc.id,missingGoal:w=>w.goals=[],
 wrongCell:w=>w.rows[0].cell=w.rows[1].cell,unknownAsZero:w=>w.rows[5].raw[3]=0,
 badPin:w=>w.pins.rules='old',negativeWallet:w=>w.rows[4].caps=-1,secondMain:w=>w.rows[4].main=true,
 duplicateInstance:w=>w.rows[6].id=w.rows[5].id,
 deadRespawn:w=>{w.rows[4].dead=true;spawn(w,['qa.rules.pc',1],'again')},
 unknownGround:w=>check(Number.isSafeInteger(lookup(w.rows[7].ref).projection.ground),'unavailable'),
 staleSelection:w=>pick(w,'weigher',1,v.expected.initialVisible),
 hiddenSelection:w=>pick(w,'printer',0,v.expected.initialVisible),
 collision:()=>register({...v.definitions[0],name:'changed'}),
 misboundActor:w=>[w.rows[1].ref,w.rows[2].ref]=[w.rows[2].ref,w.rows[1].ref]
}
register({...lookup(['qa.rules.pc',1]),version:2})
const pinned=enc([...registry])
for(const c of v.cases){
 const staged=copy(B)
 assert.throws(()=>{mutations[c.test](staged);validate(staged)},e=>e.message===c.reject,c.test)
 assert.equal(enc(B),before);assert.equal(enc([...registry]),pinned)
}
// The nine-row reference graph above is never a playable save or inspection authority.
const self=v.privateReview, [worldA,worldB]=self.campaigns
assert.deepEqual(v.bindings.map(b=>'map.'+b.actor),v.paperweight.slots)
assert.equal(v.bindings.find(b=>b.main).actor,'visitor')
assert.ok(v.disposable.every(([,,slot])=>!v.paperweight.slots.includes(slot)))
assert.deepEqual(v.definitions.slice(5,7).map(d=>d.projection.abilities.length),[3,4])
for(const row of B.rows.slice(5,8))assert.deepEqual([row.items,row.caps],['unknown','unknown'])
function context(source,revision=0){
 validate(source)
 const w={id:source.id,scope:self.scope,branch:'origin',revision,pins:copy(source.pins),rows:[]}
 for(const [slot,cell] of self.placements){
  const a=source.rows.find(x=>x.slot===slot)
  assert.equal(a.cell,null);assert.equal(a.main,false)
  w.rows.push({...copy(a),cell,main:slot===self.main})
 }
 return w
}
const fresh=id=>context(build(id))
const bySlot=(w,s)=>w.rows.find(a=>a.slot===s)
function openView(w){
 const main=w.rows.find(a=>a.main)
 return {session:Symbol(),epoch:Symbol(),scope:w.scope,campaign:w.id,branch:w.branch,revision:w.revision,
  viewer:main.id,controlled:main.id,main:main.id,visible:w.rows.map(a=>a.cell),
  handles:new Map(w.rows.map(a=>[Symbol(),{id:a.id,cell:a.cell,type:'actor'}]))}
}
function select(view,id){
 const handle=[...view.handles].find(([,a])=>a.id===id)?.[0]
 return {handle,session:view.session,epoch:view.epoch,branch:view.branch,campaign:view.campaign,revision:view.revision}
}
const known=value=>({state:'known',value})
function card(w,view,q){
 const a=w.rows.find(a=>a.main),t=view.handles.get(q.handle)
 check(w.scope===self.scope&&self.campaigns.includes(w.id)&&view.scope===w.scope&&
  enc(w.pins)===enc(v.pins)&&w.rows.length===2&&w.rows.filter(x=>x.main).length===1&&
  w.rows.every(x=>self.cells.includes(x.cell))&&new Set(w.rows.map(x=>x.cell)).size===2&&
  t?.type==='actor'&&a&&!a.dead&&a.id===w.id+'.instance.'+self.main&&a.slot===self.main&&
  enc(a.ref)===enc(['qa.rules.pc',1])&&view.campaign===w.id&&view.revision===w.revision&&view.branch===w.branch&&
  ['session','epoch','revision','branch','campaign'].every(k=>q[k]===view[k])&&
  [view.viewer,view.controlled,view.main,t.id].every(id=>id===a.id)&&t.cell===a.cell&&view.visible.includes(t.cell),'deny')
 const p=lookup(a.ref).projection
 assert.equal(p.background,484)
 const pool=k=>({current:known(a[k]),capacity:known(p[k][1])})
 return {audience:'self',species:known(p.species),background:known('Roboticist'),level:known(p.level),
  age:{state:'unknown'},hp:pool('hp'),sp:pool('sp'),caps:known(a.caps),
  special:Object.fromEntries(v.order.map((k,i)=>[k,{raw:known(a.raw[i]),baseMod:known(Math.floor((a.raw[i]-10)/2))}]))}
}
function verifyCard(w,name){
 const view=openView(w),q=select(view,view.main),prior=enc(w)
 assert.deepEqual(card(w,view,q),self.cards[name]);assert.equal(enc(w),prior)
 return [view,q]
}
const sourceA=build(worldA),sourceB=build(worldB),rightBytes=enc(sourceB)
const [initialView,initialQ]=verifyCard(context(sourceA),'worldAInitial')
const owner=bySlot(sourceA,self.main)
owner.hp--;owner.sp--;owner.caps--
const left=context(sourceA,1)
const deny=(w,f,q)=>assert.throws(()=>card(w,f,q),/^Error: deny$/)
deny(left,initialView,initialQ)
const [spent,spentQ]=verifyCard(left,'worldAAfterSpend')
const restored=context(JSON.parse(enc(sourceA)),1)
verifyCard(restored,'worldAReload')
deny(restored,openView(restored),spentQ)
verifyCard(context(JSON.parse(enc(sourceB))),'worldBUnchanged')
assert.equal(enc(sourceB),rightBytes);assert.equal(enc([...registry]),pinned)
assert.equal(owner.cell,null);assert.equal(owner.main,false)
assert.equal(lookup(left.rows[0].ref).name,lookup(left.rows[1].ref).name)
for(const test of self.reject){
 const w=fresh(worldA),f=openView(w),q=select(f,f.main),a=w.rows[0],b=w.rows[1],t=f.handles.get(q.handle)
 const changes={
  foreignWorld:()=>q.campaign=worldB,staleSession:()=>q.session=Symbol(),foreignBranch:()=>q.branch='other',
  staleRevision:()=>q.revision++,oldView:()=>q.epoch=Symbol(),wrongViewer:()=>f.viewer=b.id,
  wrongMain:()=>f.main=b.id,wrongControl:()=>f.controlled=b.id,notVisible:()=>f.visible=[],
  unplaced:()=>a.cell=null,wrongCell:()=>t.cell=b.cell,dead:()=>a.dead=true,
  sameName:()=>Object.assign(q,select(f,b.id)),paperweight:()=>w.scope='ww.c',
  invalidPin:()=>w.pins.rules='stale',otherEdition:()=>a.ref[1]=2,collision:()=>b.cell=a.cell,
  duplicateMain:()=>b.main=true,wrongType:()=>t.type='object'
 }
 changes[test]();const prev=enc(w);deny(w,f,q);assert.equal(enc(w),prev)
}
// Private rebinding invalidates both the prior view and any same-name privilege.
const swapped=copy(restored)
swapped.rows[0].main=false;swapped.rows[1].main=true
deny(swapped,spent,spentQ)
const replacement=openView(swapped)
deny(swapped,replacement,select(replacement,replacement.main))
// A visible non-self can receive only the observed object. Denial above is for self access.
function observed(w,f,q){
 const t=f.handles.get(q.handle),main=w.rows.find(x=>x.main),target=w.rows.find(x=>x.id===t?.id)
 check(w.scope===self.scope&&self.campaigns.includes(w.id)&&enc(w.pins)===enc(v.pins)&&
  w.rows.filter(x=>x.main).length===1&&main&&!main.dead&&target&&!target.dead&&target!==main&&
  [f.main,f.viewer,f.controlled].every(x=>x===main.id)&&f.campaign===w.id&&f.branch===w.branch&&
  f.scope===self.scope&&f.revision===w.revision&&t.type==='actor'&&target.cell===t.cell&&
  self.cells.includes(main.cell)&&main.cell!==target.cell&&self.cells.includes(t.cell)&&f.visible.includes(t.cell)&&
  ['session','epoch','revision','branch','campaign'].every(k=>q[k]===f[k]),'deny')
 return {audience:'observed'}
}
assert.deepEqual(observed(left,spent,select(spent,left.rows[1].id)),{audience:'observed'})
assert.deepEqual(observed(swapped,replacement,select(replacement,swapped.rows[0].id)),{audience:'observed'})
assert.throws(()=>observed(swapped,replacement,spentQ),/deny/)
const sibling=copy(restored);sibling.branch='sibling';sibling.rows[0].caps=5
deny(sibling,spent,spentQ);assert.equal(owner.caps,24)
for(const [field,kind] of Object.entries(v.links)){
 const accepts=ref=>check(ref.kind===v.links[field]&&ref.pin===v.pins.rules,'link')
 accepts({kind,pin:v.pins.rules})
 assert.throws(()=>accepts({kind:kind==='goal'?'faction':'goal',pin:v.pins.rules}),/link/)
}
console.log('PASS four private self cards, '+self.reject.length+' denial vectors, reload/control/branch isolation, seven link kind checks')

console.log('PASS two isolated worlds, nine instances each, '+v.cases.length+' staged rejections')
if(!process.argv[2])console.log('SKIP external pins and C source replay')
else {
 const file=p=>resolve(process.argv[2],p)
 function read(path,pin){const b=fs.readFileSync(path);assert.equal(hash(b),v.pins[pin]);return b}
 const rules=JSON.parse(read(process.argv[3],'rules'))
 read(process.argv[4],'authority')
 read(process.argv[5],'sources')
 if(process.argv[6]){
  const {fixture,...cards}=JSON.parse(read(process.argv[6],'comparisonUI')).proposedSelfExamples
  assert.deepEqual(cards,self.cards)
  console.log('PASS UI v0.2 four exact payloads')
 }
 assert.equal(rules.version,v.rulesVersion)
 assert.deepEqual(rules.order,v.order)
 assert.deepEqual(rules.records,v.definitions.filter(d=>d.source==='rules').map(d=>d.projection))
 assert.deepEqual(JSON.parse(read(file('docs/012-c/profile.json'),'profile')),v.profile)
 const mod=name=>import(pathToFileURL(file('core012c/'+name+'.mjs')))
 const {loadLocale}=await mod('world'),{initial,resolve:step}=await mod('reducer'),{project,decode}=await mod('frame')
 const w=await loadLocale(read(file('sandbox012/frozen/ww12.locale.1.json'),'locale'))
 assert.equal(w.d.actors.length,v.bindings.length)
 for(const b of v.bindings){
  const o=w.d.actors.find(x=>x.id===b.actor),d=lookup(b.definition)
  assert.deepEqual([o.id,o.name,o.description,o.cell,o.controlled],[d.record,d.name,d.description,b.cell,b.main])
 }
 let s=initial(w),view=project(w,s,'review')
 const request=r=>decode(w,s,view,{actor:view.frame.actor,expectedRevision:s.revision,...r})
 const visible=view.frame.actors.map(a=>view.rev.get(a.handle))
 assert.deepEqual(visible,v.expected.initialVisible)
 for(const a of view.frame.actors){
  const snapshot=enc(s),result=request({op:'Select',target:a.handle}).result
  assert.equal(lookup(pick(B,view.rev.get(result.handle),s.revision,visible).ref).name,result.name)
  assert.equal(enc(s),snapshot)
 }
 const old=view.refs.get('weigher')
 s=step(w,s,request({op:'Walk',path:['c05.16','c06.16','c07.16','c08.16'].map(k=>view.refs.get(k))})).state
 view=project(w,s,'review')
 assert.throws(()=>request({op:'Select',target:old}))
 const t=view.frame.actors.find(a=>a.handle===view.refs.get('weigher'))
 s=step(w,s,request({op:'Talk',target:t.handle,topic:t.topics[0].handle})).state
 assert.equal(s.answers[0].actor,'weigher')
 assert.deepEqual([s.elapsedSeconds,s.carry.p,s.carry.q],v.expected.afterTalk)
 console.log('PASS RULES v0.3, four C bindings, initial visibility, Select, stale handle, Walk and Talk')
}
