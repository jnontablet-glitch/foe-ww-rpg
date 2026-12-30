import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileRelease} from '../../content/014/compile.mjs'
import {trainingPoints,eligible,checkSpecialty,deriveActor,deriveLoad,effectiveScores,underThreshold} from '../../packages/characters014/rules.mjs'
const R=await compileRelease(),{tests:t}=JSON.parse(readFileSync('content/014/WWTRPG-014-B1-RULES-Addendum-v0.1.json'))
const {deepEqual:eq}=assert
for(const v of t.stable){
 const x={...t.stableDefaults,...v,careful:v.parameters,specialty:R.delta.binding.specialty.options[v.benefit]}
 const run=()=>{
  const points=v.isolatedEligibilityInput??trainingPoints(R.c,x)
  const name=checkSpecialty(R,x,points)
  const race=R.c.species.Kirin,units=t.combined.raw
  const base=deriveActor(R,race,units,points,[]),result=deriveActor(R,race,units,points,[],name)
  eq(result.points,base.points);eq(result.training,base.training)
  for(const skill in result.checks)eq(result.checks[skill]-base.checks[skill],skill===name?2:0)
  eq(result.leadership,result.checks.Leadership)
  if(v.id==='stack'){eq(points.Repair,7);eq(result.training.Repair.tier,'Proficient')}
  else eq(eligible(R,points).map(([k])=>k).sort(),[...x.eligible].sort())
  if(v.id==='lore'){eq(name,null);eq(result.checks,base.checks);eq(result.points.Lore,undefined)}
 }
 if(v.expected.valid)run()
 else assert.throws(run,e=>['invalid','no eligible trained skills'].includes(e.message),v.id)
}
function load(r,species,strength,perk,hoarder,bulk){
 return deriveLoad(r,{strength,donkey:species==='Donkey',perk:perk?482:null,hoarder,grossLight:bulk*10,packedLight:0,worn:true,preLoadSpeeds:[30],preLoadDC:13})
}
for(const [species,str,perk,h,b,s0,h0,soft,hard,active,strEff,enc,blocked] of t.loadRows){
 const a=load(R,species,str,perk,h,b)
 eq([a.S0,a.H0,a.load.soft,a.load.hard,a.active,effectiveScores(R,[str],a.active)[0],!!a.clumsy&&!a.blocked,a.blocked],[s0,h0,soft,hard,active,strEff,enc,blocked])
}
for(const [b,active] of t.predicateOnly.bulkActive)eq(underThreshold(R,b,t.predicateOnly.H0),active)
eq(effectiveScores(R,t.floorAndOverflow.raw,true),t.floorAndOverflow.effective)
for(const [i,b] of t.replay.charged.entries()){
 const s=t.replay,a=load(R,s.species,16,true,true,b)
 const actor=deriveActor(R,R.c.species[s.species],s.raw,{},[538],null,a.active)
 eq(a.active,s.active[i]);eq(actor.actions,s.actions[i]);eq(actor.hp,s.inactiveHPMax)
 eq(actor.effectiveRaw,a.active?s.effectiveActive:s.raw);eq(actor.raw,s.raw)
}
for(const [i,b] of t.combined.charged.entries()){
 const s=t.combined,points=trainingPoints(R.c,{...s,background:354})
 const a=load(R,'Kirin',16,false,true,b)
 const actor=deriveActor(R,R.c.species.Kirin,s.raw,points,[538],'Repair',a.active)
 eq([actor.checks.Repair,actor.hp,actor.sp,actor.actions],[s.repairCheck[i],s.hpMax[1],s.spMax[i],s.actions[i]])
}
console.log('PASS 16 Stable-Bred cases, 13 capacity rows, equality, floor, overflow, combined checks and reversible load')
import {evaluateBuild} from '../../packages/characters014/rules.mjs'
import {planEquipment,issueEquipment,summarize} from '../../packages/characters014/gear.mjs'
import {inWorld} from '../../packages/characters014/draft.mjs'
const x={name:'Example',sex:'Male',age:31,rev:1,release:R.id,species:'Pegasus',background:366,evidence:{method:'buy',steps:[{ability:'END',delta:-1}]},penalties:['END','INT','PER','LCK'],branch:['Survival'],extra:[],traits:[],gift:[],free:[],specialty:null,gear:null,purchase:[],spells:[],options:{}}
const actor=evaluateBuild(R,x),plan=await planEquipment(R,x,actor,()=>1127),rows=issueEquipment(R,plan),summary=summarize(R,x,actor,plan,rows)
const active=summarize(R,x,actor,plan,rows,R.withdrawal[1127])
eq([actor.raw[2],actor.hp,summary.load.chargedBulk,active.effective.effectiveRaw[2],active.effective.hp],[4,1,1,1,1])
for(const chem of R.c.pools.chem){
 const current=summarize(R,x,actor,plan,rows,R.withdrawal[chem])
 eq(current.effective.hp,actor.hp)
}
console.log('PASS owner HP precedence. All 10 chem effects preserve maximum. Buck END 4 to 1 keeps HP 1. Hoarder HP 10 across 13-14-13 and combined test.')
for(const [end,adjustment,max] of [[14,-4,10],[14,0,10],[14,1,10],[14,2,11],[15,1,11],[15,3,12],[15,-3,10]]){
 const values=[10,10,end,10,10,10,10]
 const result=deriveActor(R,R.c.species['Earth Pony'],values,{},[],null,false,{raw:{END:adjustment}})
 eq(result.hp,max)
 eq(result.raw[2],end)
 eq(result.effectiveRaw[2],end+adjustment)
 const restored=deriveActor(R,R.c.species['Earth Pony'],values,{},[])
 eq(restored.hp,10)
}
console.log('PASS temporary END gains across even and odd scores, penalty floor and expiry')
import {healthMeter} from '../../packages/characters014/draft.mjs'
const hpAt=n=>deriveActor(R,R.c.species['Earth Pony'],[10,10,15,10,10,10,10],{},[],null,false,{raw:{END:n}}).hp
for(const current of [9,10,11,12]){
 const peak=healthMeter(current,hpAt(3))
 eq(peak.current.value,current)
 if(current<=10)eq(healthMeter(current,hpAt(0)).current.value,current)
 else assert.throws(()=>healthMeter(current,hpAt(0)),/invalid/)
 eq(peak.capacity.value,12)
}
console.log('PASS END +3 expiry to 10 preserves 9/10, rejects 11/12 by existing pool constraint')
