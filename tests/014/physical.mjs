import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {compileRelease} from '../../content/014/compile.mjs'
import {draftView} from '../../packages/characters014/draft.mjs'
import {freeze} from '../../core014/session.mjs'
import {bindDomain} from '../../packages/characters014/definition.mjs'
import {validateLedger} from '../../packages/characters014/gear.mjs'
const r=await compileRelease()
const fixtures=JSON.parse(read('docs/014-a/public-equipment.json'))
// The same physical quantities now carry discrete SKU labels.
for(const row of [...fixtures.dual.items,...fixtures.dual.feeds,...fixtures.dual.ammo]){
 if(row.label==='magazine')row.label='Light PPG-R 2mm HVP Magazine · 20 rounds'
 if(row.label==='2mm HVP')row.label='2mm HVP · Normal'
 if(row.feed?.value==='2mm HVP')row.feed.value='2mm HVP · Normal'
}
const pick=(field,slot,option)=>({field,slot,option,quantity:1})
const {deepEqual:eq}=assert
const sorted=arr=>arr.toSorted((a,b)=>a.label.localeCompare(b.label))
const driver=JSON.parse(read('tests/014/WWTRPG-014-A-RULES-Vectors-v0.3.3.json')).positive.driver.input
const evidence={method:'roll',initial:driver.evidence.initial,replacements:[]}
const draft='f'.repeat(32)
const darts=r.c.ammo.feedRules[1606].dartRefs
for(const [id,expected] of Object.entries(fixtures)){
 const picks=[pick('species','species','s266'),pick('background','background','b477'),pick('extra','extra.n0','skill.repair')]
 const queue=[]
 const parent=v=>queue.push(r.c.pools.caravanKeys.indexOf(v))
 if(id.startsWith('pair')){
  for(const n of id.slice(4)){parent(1606);queue.push(+n)}
 }else if(id==='dual'){parent(1871);parent(1871)}
 else{
  if(id==='split'){parent(1429);parent(1429)}else{parent(1606);queue.push(1);parent(1176)}
  picks.push(pick('buy','purchase','i1429'))
 }
 const d={draft,rev:1,release:r.id,choices:{name:'Projection',age:24,sex:'Male',picks}}
 const book={release:r.id,draft,evidence,draws:[]}
 // Local oracle input. No fixture interface in the bundled worker.
 const rng=crypto.getRandomValues
 let result
 try{
  crypto.getRandomValues=a=>{assert.equal(a.length,1);a[0]=queue.shift();return a}
  result=await draftView(r,d,book,true)
 }finally{crypto.getRandomValues=rng}
 eq(result.view.issues,[],id)
 eq(queue,[])
 const {stored,view,calc}=await freeze(r,{...d,choices:result.view.choices},result.book,'a'.repeat(32))
 const {sheet}=view
 eq(sorted(sheet.ammo),sorted(expected.ammo))
 eq(sheet.feeds,expected.feeds)
 for(const label of new Set(expected.items.map(i=>i.label))){
  const shape=xs=>xs.filter(x=>x.label===label).map(x=>[x.quantity,x.origin,x.feed,x.rounds,x.shots])
  eq(shape(sheet.items),shape(expected.items))
 }
 for(const campaign of ['b'.repeat(32),'c'.repeat(32)]){
  const domain=await bindDomain(r,stored,campaign)
  eq(domain.items.length,stored.definition.issuance.length)
  for(const item of domain.items){
   eq(item.owner,[campaign,'map.visitor']);eq(item.holder.value,item.owner)
   const supply=item.ammunition.value
   if(supply?.kind==='device'){
    const get=id=>domain.items.find(o=>o.id[2]===id[2])
    eq(get(supply.cell).ammunition.value.shots.current.value,160)
    eq(get(supply.projectile).ammunition.value.rounds.current.value,20)
   }
  }
 }
 validateLedger(r,calc.plan,calc.rows.toReversed())
 for(const field of ['serial','id','slot','count','origin']){
  const bad=structuredClone(calc.rows)
  bad.at(-1)[field]=null
  assert.throws(()=>validateLedger(r,calc.plan,bad))
 }
}
console.log('PASS 19 independent gear oracle comparisons and 38 campaign bindings, custody and corruption probes')
