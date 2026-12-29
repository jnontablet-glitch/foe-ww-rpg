import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {compileRelease} from '../../content/014/compile.mjs'
import {evaluateBuild,deriveLoad,advanceClock} from '../../packages/characters014/rules.mjs'
const R=await compileRelease()
const data=JSON.parse(read(new URL('WWTRPG-014-A-RULES-Vectors-v0.3.3.json',import.meta.url)))
function inputOf(x,r=R){
 const evidence=x.method==='buy'?{method:x.method,steps:x.evidence.steps.map(([ability,delta])=>({ability,delta}))}:
 {method:x.method,initial:x.evidence.initial,replacements:x.evidence.rerolls.map(([ability,faces])=>({ability,faces}))}
 const {draws,cart,...rest}=x;return {...rest,evidence,release:r.id,rev:1,purchase:Object.entries(cart).map(([key,count])=>({key,id:+key,count}))}
}
function build(x,r=R){return evaluateBuild(r,inputOf(x,r))}
let failures=0
for(const [id,{input,expected}] of Object.entries(data.positive)){
 try{
 const result=build(input)
 for(const k of ['base','afterAllocation','afterBackground','raw','mods','creditHalfUnits','points','slots','totalsBeforeEffects','leadership','preLoadSpeeds','spells','learningCosts','actions','size','natural'])assert.deepEqual(result[k],expected[k],k)
 assert.equal(result.hp,expected.hp[0])
 assert.equal(result.sp,expected.natural?expected.sp[0]:null)
 }catch(e){console.log(id,e.message,e.stack.split('\n').find(x=>x.includes('rules.mjs')));failures++}
}
assert.equal(failures,0)
console.log('actor vectors',Object.keys(data.positive).length)
import {planEquipment,issueEquipment,validateLedger,summarize,settleBasket} from '../../packages/characters014/gear.mjs'
for(const [id,{input,expected}] of Object.entries(data.positive)){
 try{
 const actor=build(input),g=expected.gear
 const x={...input,rev:1,purchase:Object.entries(input.cart).map(([key,count])=>({key,id:+key,count}))}
 let i=0
 const plan=await planEquipment(R,x,actor,(_,pool)=>pool[input.draws[i++]])
 assert.equal(i,input.draws.length)
 const rows=issueEquipment(R,plan),s=summarize(R,x,actor,plan,rows)
 for(const k of ['grossLight','chargedBulk','soft','hard'])assert.equal(s.load[k],g[k],k)
 assert.equal(s.preLoadDC,g.preLoadDC)
 assert.equal(s.dodge,g.dc)
 assert.equal(s.dt,g.dt)
 assert.equal(plan.wallet,g.wallet)
 assert.equal(plan.settlement.charged,g.spent)
 assert.deepEqual(s.speeds,expected.speeds)
 }catch(e){console.log(id,e.message,e.actual,e.expected,e.stack.split('\n').find(x=>x.includes('gear.mjs')));failures++}
}
assert.equal(failures,0)
console.log('kit and load vectors',Object.keys(data.positive).length)
import {canon,digest} from '../../core013/codec.mjs'
import {receipt} from '../../packages/characters014/gear.mjs'
for(const [strength,donkey,hoarder,perk,limits] of data.thresholdCases){
 const {load}=deriveLoad(R,{strength,donkey,perk,hoarder,grossLight:0,packedLight:0,worn:true,preLoadSpeeds:[30],preLoadDC:10})
 assert.deepEqual([load.soft,load.hard],limits)
}
for(const [id,route] of Object.entries(data.route)){
 let state=R.site.clock,feet=0
 const rate=data.positive[id].expected.speeds[0]
 for(const [distance,num,den] of route){
  while(feet<distance){
   state=advanceClock(R,state,'Walk',rate)
   feet+=R.site.grid.cellFeet
  }
  if(distance===15)state=JSON.parse(canon(advanceClock(R,state,'Talk')))
  const [n,d]=state.carry.map(Number)
  assert.equal((state.elapsedSeconds*d+6*n)*den,num*d)
 }
}
console.log('load controls',data.thresholdCases.length,'routes (clock only)',Object.keys(data.route).length)
const driver=data.positive.driver.input,actor=build(driver)
async function scenario(draws,purchase=[]){
 const x={...driver,rev:1,purchase}
 let i=0
 const plan=await planEquipment(R,x,actor,(_,opts)=>{
  const item=draws[i++];assert.ok(opts.includes(item),String(item));return item
 })
 assert.equal(i,draws.length)
 const rows=issueEquipment(R,plan)
 const result=summarize(R,x,actor,plan,rows.toReversed())
 for(const field of ['serial','slot','origin','id','count']){
  const bad=structuredClone(rows)
  bad.at(-1)[field]=field==='origin'?'other':-1
  assert.throws(()=>validateLedger(R,plan,bad))
 }
 return {rows,result,plan}
}
for(const id of R.c.pools.caravanKeys){
 const draw=[id],child=R.c.pools.children[id]
 if(child)draw.push(child.rarity?1:R.c.magic.naturalPriced[0])
 if(id===1606)draw.push(1429)
 await scenario([...draw,...draw])
}
const darts=[1429,1431,1433,1435]
for(const a of darts)for(const b of darts){
 const {rows,result}=await scenario([1606,a,1606,b])
 assert.deepEqual(rows.filter(r=>r.id===1606).map(r=>[r.variant,r.rounds,r.count]),[[a,5,1],[b,5,1]])
 assert.equal(new Map(result.balances).get(a).loaded,a===b?10:5)
}
const paid=await scenario([1176,1176],[{key:'dart',id:1429,count:1}])
assert.equal(paid.rows.at(-1).origin,'purchase')
assert.equal(paid.rows.at(-1).id,1429)
assert.equal(paid.rows.filter(r=>r.id===1176).length,2)
const hvp=await scenario([1871,1871])
assert.equal(new Map(hvp.result.groups).get('3.5MW ZL TaliCell'),2)
assert.deepEqual(hvp.result.balances,[['2mm HVP',{loose:0,loaded:40,total:40}]])
const devices=hvp.rows.filter(r=>r.id===1871)
for(const field of ['cell','projectile']){
 const bad=structuredClone(hvp.rows)
 bad[devices[0].serial-1][field]=devices[1][field]
 assert.throws(()=>validateLedger(R,hvp.plan,bad))
}
const book={draft:'a'.repeat(32),release:R.id,draws:[]}
const first=await receipt(R,book,'a',darts,true)
await receipt(R,book,'b',darts,true)
assert.equal(await receipt(R,book,'a',darts,false),first)
assert.equal(book.draws.length,2)
book.draws[0].index=9
await assert.rejects(receipt(R,book,'a',darts,false))
assert.equal(settleBasket(R,[{id:1429,count:2}],0).charged,3)
assert.equal(settleBasket(R,[{id:'ammo:9mm',variant:1106,count:1},{id:'ammo:10mm',variant:1106,count:1}],0).charged,51)
const q=settleBasket(R,[{id:'ammo:12 Gauge',variant:1113,count:1}],0)
assert.deepEqual(q.exactCaps,{numerator:15,denominator:8})
assert.equal(q.exactHundredths,null)
assert.throws(()=>build({...data.positive.stable.input,specialty:361}))
assert.throws(()=>build({...data.positive.stable.input,branch:['Repair','Repair','Sorcery']}))
assert.throws(()=>build({...driver,traits:[553],gift:['STR','STR']}))
console.log('421 duplicate parent draws, 16 ordered dart pairs, paid dart and HVP, rejection checks, exact pricing and receipt reuse passed')
import {evaluateRevision,mapLedger,checkMapping,projectAuthorized} from '../../packages/characters014/service.mjs'
const x=inputOf(driver),origin={draft:'a'.repeat(32),release:R.id,evidence:x.evidence,draws:[]}
const seed=await evaluateRevision(R,x,origin,true)
const again=await evaluateRevision(R,x,seed.book)
assert.deepEqual(seed.rows,again.rows)
assert.equal(seed.book.draws.length,again.book.draws.length)
assert.deepEqual(await projectAuthorized(R,x,again,'observed'),{audience:'observed'})
const view=await projectAuthorized(R,x,again,'creator')
assert(!/serial|idRef|slot|draft|release|owner|holder/.test(canon(view)))
await assert.rejects(projectAuthorized(R,{...x,rev:2},again,'creator'))
await assert.rejects(evaluateRevision(R,{...x,release:'f'.repeat(64)},origin))
assert.equal(origin.draws.length,0)
const firstCampaign='1'.repeat(32),secondCampaign='2'.repeat(32),owner='3'.repeat(32)
for(const campaign of [firstCampaign,secondCampaign]){
 const map=mapLedger(hvp.rows,campaign,owner)
 checkMapping(hvp.rows.toReversed(),map,campaign,owner)
 for(const field of ['owner','holder','idRef','origin','cell','projectile']){
  const copy=structuredClone(map)
  copy.find(r=>r.id===1871)[field]=null
  assert.throws(()=>checkMapping(hvp.rows,copy,campaign,owner))
 }
 assert.throws(()=>checkMapping(hvp.rows,map,campaign===firstCampaign?secondCampaign:firstCampaign,owner))
}
const fixture='WWTRPG-014-A-RULES-Vectors-v0.3.3.json'
const pins=JSON.parse(read('docs/014-a/inputs.json'))
assert.equal(await digest(read('tests/014/'+fixture)),pins[fixture])
for(const target of Object.keys(R.hashes)){
 await assert.rejects(compileRelease(p=>{
  const bytes=read('content/014/'+p)
  if(p===target||target.endsWith('d.ts')&&p.endsWith('d.ts'))bytes[0]^=1
  return bytes
 }))
}
const experiments=[]
async function experiment(label,edit,run){
 const r=structuredClone(R)
 edit(r)
 r.id=await digest(canon([r.c,r.policy,R.id]))
 const base=await run(R),changed=await run(r)
 assert.notDeepEqual(base,changed)
 assert.deepEqual(await run(R),base)
 experiments.push({label,base,changed,testDigest:r.id})
}
await experiment('price',r=>r.c.items[2695].capsPerPrintedLot++,r=>settleBasket(r,[{id:2695,count:2}],0).charged)
await experiment('threshold',r=>r.c.tiers[1][2]=6,r=>build(data.positive.citizen.input,r).leadership)
await experiment('raw',r=>r.c.traits[526].raw.END--,r=>build({...driver,traits:[526]},r).hp)
await experiment('load',r=>r.policy.haulerDivisor++,r=>deriveLoad(r,{strength:16,donkey:false,perk:482,hoarder:false,grossLight:120,packedLight:0,worn:true,preLoadSpeeds:[30],preLoadDC:13}).load.soft)
await experiment('feed',r=>r.c.ammo.feedRules[1871].capacity++,r=>issueEquipment(r,{...hvp.plan,release:r.id}).filter(a=>a.kind==='magazine').map(a=>a.capacity))
await experiment('cadence',r=>r.policy.cadence++,r=>advanceClock(r,r.site.clock,'Talk').lastDue)
await experiment('duration',r=>r.c.formulas.start.talkSeconds++,r=>advanceClock(r,r.site.clock,'Talk').elapsedSeconds)
console.log(JSON.stringify({release:R.id,compiler:R.compiler,pins:R.hashes,experiments,privateTrace:again.calls}))
const hp=structuredClone(data.positive.chem.input)
hp.species='Pegasus';hp.evidence.initial[2]=[1,1,1]
hp.extra=[]
assert.equal(build(hp).status,'deadOnArrival')
import {decode,version} from '../../core014/codec.mjs'
import {place,sight,transition} from '../../core014/site.mjs'
import {integer} from '../../packages/characters014/rules.mjs'
async function fromOracleInput(input){
 const {method,evidence}=input
 // The oracle carries explicit dice and indices. The creator never accepts these.
 if(method==='buy'&&!evidence.steps||method==='roll'&&!evidence.initial){
  decode(R,canon({version,command:{op:'Begin',identity:{name:input.name,age:input.age,sex:input.sex},requestId:'a'.repeat(32),method,evidence}}))
 }
 const x=inputOf(input),actor=evaluateBuild(R,x)
 if(actor.status!=='evaluated')throw Error(actor.status)
 let i=0
 const plan=await planEquipment(R,x,actor,(_,pool)=>pool[integer(input.draws[i++],0,pool.length-1)])
 if(i!==input.draws.length)throw Error('unused test receipt')
 const rows=issueEquipment(R,plan),summary=summarize(R,x,actor,plan,rows)
 if(summary.blocked)throw Error('overload')
 return {actor,plan,rows,summary}
}
for(const [id,patch,why] of data.negative){
 const input={...data.positive[id].input,...patch}
 if(why==='input')assert.throws(()=>decode(R,canon({version,command:{op:'Begin',identity:{name:input.name,age:input.age,sex:input.sex},requestId:'a'.repeat(32),method:input.method,...patch}})))
 else await assert.rejects(fromOracleInput(input),e=>['invalid','overload','unused test receipt','invalidHP','deadOnArrival'].includes(e.message),id+' '+why)
}
console.log('PASS 69 negative vectors through request decoder or private service and oracle receipt adapter')
for(const [id,route] of Object.entries(data.route)){
 const calc=await fromOracleInput(data.positive[id].input)
 const binding=place(R,calc,'a'.repeat(32),'map.visitor')
 let state=binding.initial
 for(const cell of R.site.walk.slice(1))state=transition(R,state,{op:'Walk',cell},binding,calc)
 state=transition(R,state,{op:'Talk'},binding,calc)
 const compare=([,n,d])=>assert.equal((state.clock.elapsedSeconds+6*Number(state.clock.carry[0])/Number(state.clock.carry[1]))*d,n)
 compare(route[0])
 state=JSON.parse(canon(state))
 for(const cell of R.site.afterTalk.slice(1))state=transition(R,state,{op:'Walk',cell},binding,calc)
 compare(route[1])
}
for(const open of [false,true]){
 const calc=await fromOracleInput(data.positive.doctor.input)
 const binding=place(R,calc,'a'.repeat(32),'map.visitor')
 const frontier=[binding.initial],seen=new Set()
 let opened=false
 for(const s of frontier){
  if(seen.has(s.at))continue
  seen.add(s.at)
  if(open&&!opened&&R.site.grid.door.ends.includes(s.at)){
   assert.ok(transition(R,{...s,open:false},{op:'Open'},binding,calc).open);opened=true
  }
  for(let i=0;i<11;i++)for(let j=0;j<15;j++){
   const cell='c'+String(j).padStart(2,'0')+'.'+String(i).padStart(2,'0')
   try{frontier.push(transition(R,{...s,open},{op:'Walk',cell},binding,calc))}catch(e){assert.equal(e.message,'invalid')}
  }
 }
 assert.equal(seen.size,open?96:80)
 assert.equal(opened,open)
}
console.log('PASS 11 site transitions, 80/96 accessible cells')
for(const [contents,outside,worn,mod,expected] of data.packCases){
 const run=()=>deriveLoad(R,{strength:10+2*mod,donkey:false,perk:null,hoarder:false,grossLight:contents+outside,packedLight:contents,worn,preLoadSpeeds:[30],preLoadDC:10})
 if(expected==='pack')assert.throws(run)
 else if(expected==='overload')assert.ok(run().blocked)
 else{const v=run();assert.deepEqual([v.carriedLight,v.load.chargedBulk,!!v.clumsy],expected)}
}
console.log('PASS 11 pack cases')
