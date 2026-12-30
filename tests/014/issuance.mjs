// Change only the producer in a temporary copy. Load its unchanged verifier
// from the very same module and check it against a pinned dual-HVP case.
import assert from 'node:assert/strict'
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compileRelease} from '../../content/014/compile.mjs'
import {draftView} from '../../packages/characters014/draft.mjs'
import {freeze} from '../../core014/session.mjs'
import {grantBudget,validateLedger} from '../../packages/characters014/gear.mjs'
import {evaluateRevision} from '../../packages/characters014/service.mjs'
const R=await compileRelease()
const trial=structuredClone(R)
trial.c.pools.debtorGoods.push(1429)
trial.c.ammo.variantEvidence[1429]=trial.c.ammo.variantEvidence[1429].replace('1.50','0.01')
assert.equal(grantBudget(trial,{1265:3,1429:1}).remaining,-1)
assert.equal(grantBudget(trial,{1265:2,1429:2500}).remaining,0)
assert.equal(grantBudget(trial,{1429:2}).used,1)
console.log('PASS synthetic fractional grant 75.01 rejected, 75 exact and one ceiling on two fractional units')
const driver=JSON.parse(readFileSync('tests/014/WWTRPG-014-A-RULES-Vectors-v0.3.3.json')).positive.driver.input
const draft='f'.repeat(32),campaign='e'.repeat(32),holder='map.visitor'
const pick=(field,slot,option)=>({field,slot,option,quantity:1})
const picks=[pick('species','species','s266'),pick('background','background','b477'),pick('extra','extra.n0','skill.repair')]
const d={draft,rev:1,release:R.id,choices:{name:'Mechanical test',age:24,sex:'Male',picks}}
const evidence={method:'roll',initial:driver.evidence.initial,replacements:[]}
const rng=crypto.getRandomValues
let result
try{
 crypto.getRandomValues=a=>a.fill(R.c.pools.caravanKeys.indexOf(1871))
 result=await draftView(R,d,{release:R.id,draft,evidence,draws:[]},true)
}finally{crypto.getRandomValues=rng}
const {calc,stored,x}=await freeze(R,{...d,choices:result.view.choices},result.book,'a'.repeat(32))
const {plan,rows}=calc
assert.equal(rows.filter(r=>r.kind==='cell').length,2)
const book=structuredClone(result.book)
book.draws.push(book.draws[0])
await assert.rejects(evaluateRevision(R,x,book))
for(const kind of ['cell','magazine']){
 const i=rows.findIndex(r=>r.kind===kind)
 assert.ok(i>=0)
 for(const patch of [{origin:'purchase'},{id:'missing'},{capacity:0},{family:'wrong'},{slot:'duplicate'}]){
  const bad=structuredClone(rows)
  Object.assign(bad[i],patch)
  assert.throws(()=>validateLedger(R,plan,bad))
 }
 assert.throws(()=>validateLedger(R,plan,rows.toSpliced(i,1)))
 assert.throws(()=>validateLedger(R,plan,rows.concat(rows[i])))
}
const tmp=mkdtempSync(resolve('../issuance-'))
try{
 for(const folder of ['core013','packages/characters014','packages/characters013'])cpSync(folder,join(tmp,folder),{recursive:true})
 async function mutate(file,from,to){
  const path=join(tmp,'packages/characters014',file+'.mjs')
  const text=readFileSync(path,'utf8')
  assert.equal(text.split(from).length,2)
  writeFileSync(path,text.replace(from,to))
  return import(pathToFileURL(path))
 }
 const gear=await mutate('gear','origin:line.origin,...data',"origin:kind==='cell'?'purchase':line.origin,...data")
 const wrong=gear.issueEquipment(R,plan)
 assert.equal(wrong.filter(r=>r.kind==='cell'&&r.origin==='purchase').length,2)
 assert.throws(()=>gear.validateLedger(R,plan,wrong))
 const mapper=await mutate('service','holder:owner}',"holder:[campaign,'other']}")
 const mapped=mapper.mapLedger(rows,campaign,holder)
 assert.throws(()=>mapper.checkMapping(rows,mapped,campaign,holder))
 const world=await mutate('definition','supply[k]=lookup(supply[k])',"supply[k]=lookup(k==='cell'?1:supply[k])")
 const broken=await world.bindDomain(R,stored,campaign)
 assert.throws(()=>world.verifyWorldItems(R,stored,campaign,broken))
 const altered=structuredClone(stored.definition)
 altered.issuance[0].origin='purchase'
 await assert.rejects(world.verifySeedItems(altered,rows))
 console.log('PASS duplicate receipt, child source, missing and duplicate feeds, deliberately faulty emitter, mapper, seed origin and world links')
}finally{rmSync(tmp,{recursive:true,force:true})}
