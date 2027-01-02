import assert from 'node:assert/strict'
import {compileRelease} from '../../content/014/compile.mjs'
import {trainingPoints,skillBudget,allocate,checkSpecialty} from '../../packages/characters014/rules.mjs'
import {spellInfo} from '../../packages/characters014/inventory.mjs'
const R=await compileRelease(),{c}=R
const point=(option,quantity)=>({field:'investment',slot:'skills',option,quantity})
const stable={background:354,branch:[],investment:[point('skill.repair',7)],free:['CHA'],traits:[],gift:[],penalties:[]}
const levels=trainingPoints(c,stable)
assert.deepEqual(levels,{Repair:7})
assert.equal(checkSpecialty(R,{...stable,specialty:361,careful:[{field:'parameter',slot:'stable-bred.careful-training.skill',option:'skill.repair',quantity:1}]},levels),'Repair')
for(const invalid of [[],[point('skill.repair',0)],[point('skill.fake',1)],[point('skill.repair',2),point('skill.repair',1)]]){
 if(!invalid.length)assert.deepEqual(trainingPoints(c,{...stable,investment:invalid}),{})
 else assert.throws(()=>trainingPoints(c,{...stable,investment:invalid}))
}
assert.throws(()=>trainingPoints(c,{...stable,extra:[]}))
assert.throws(()=>trainingPoints(c,{...stable,branch:['Repair']}))
const mixed={...stable,background:494,investment:[point('skill.intimidation',1)]}
assert.equal(trainingPoints(c,mixed).Intimidation,4)
for(const id of Object.keys(c.spells)){
 const info=spellInfo(c,id),x=c.inventory.spellIndex[id]
 assert.ok(info.description.endsWith(c.spellEvidence[x.through]))
 assert.equal(info.effects,x.effects.map(n=>c.spellEvidence[n]).join('\n'))
}
for(const method of ['roll','buy']){
 const evidence=method==='buy'?{method,steps:[]}:{method,initial:c.order.map(()=>[4,3,3]),replacements:[]}
 const a=allocate(R,'Earth Pony',evidence)
 for(const gift of [[],['INT','STR'],['AGI','STR']]){
  const x={...stable,traits:gift.length?[553]:[],gift}
  const budget=skillBudget(R,x,a)
  const raw=budget.afterBackground[c.order.indexOf('INT')]+(gift.includes('INT')?2:0)
  assert.equal(budget.available,7+Math.max(0,Math.floor((raw-10)/2)-Number(gift.length>0)))
 }
}
console.log('PASS both allocation modes, Gifted floor, pooled and locked training, refund and invalid allocations, complete spell endings')
