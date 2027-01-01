import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileRelease} from '../../content/014/compile.mjs'
import {lineQuote,settleBasket,issueEquipment,validateLedger} from '../../packages/characters014/gear.mjs'
import {mapLedger,checkMapping} from '../../packages/characters014/service.mjs'
import {draftView} from '../../packages/characters014/draft.mjs'
import {freeze} from '../../core014/session.mjs'
import {verifyWorldItems,bindDomain,verifySeedItems} from '../../packages/characters014/definition.mjs'
const R=await compileRelease(),c=R.c,d=c.inventory
const eq=assert.deepEqual
eq([Object.keys(d.stock).length,c.pools.caravanKeys.length],[659,421])
for(const [id,item] of Object.entries({...d.ammo,...d.magazines})){
 const {unit:{caps:q}}=lineQuote(c,{id,count:1})
 eq([q.numerator,q.denominator],item.caps)
 assert.throws(()=>lineQuote(c,{id,count:1,variant:1106}))
}
for(const id of ['a1117.v_22.v1106.fire','mag.w1445.n80','a1122.v2mm_hvp.v1101'])assert.throws(()=>lineQuote(c,{id,count:1}))
eq(settleBasket(R,[{id:'mag.w1445.n10',count:2}],0).charged,38)
const driver=JSON.parse(readFileSync('tests/014/WWTRPG-014-A-RULES-Vectors-v0.3.3.json')).positive.driver.input
const draft='a'.repeat(32),campaign='b'.repeat(32),holder='map.visitor'
const evidence={method:'roll',initial:driver.evidence.initial,replacements:[]}
const pick=(field,slot,option,quantity=1)=>({field,slot,option,quantity})
const base=[pick('species','species','s266'),pick('background','background','b477'),pick('extra','extra.n0','skill.repair')]
const recipe=picks=>({draft,rev:1,release:R.id,choices:{name:'Case',sex:'Male',age:24,picks:[...base,...picks]}})
async function run(id,picks=[]){
 const original=crypto.getRandomValues
 try{
  crypto.getRandomValues=a=>a.fill(c.pools.caravanKeys.indexOf(id))
  const v=await draftView(R,recipe(picks),{release:R.id,draft,evidence,draws:[]},true)
  assert.ok(v.ready,JSON.stringify(v.view.issues))
  return v
 }finally{crypto.getRandomValues=original}
}
const buy=(k,n)=>pick('buy','purchase',k,n)
const simple=await run(1176,[buy('mag.w1445.n10',2),buy('i1268',2),buy('i1293',2)])
eq(simple.calc.plan.settlement.charged,168)
eq(simple.calc.rows.filter(r=>r.kind==='magazine').map(r=>r.rounds),[0,0])
const stock=simple.view.slots.find(s=>s.slot==='purchase').options
eq(stock.length,659)
assert.ok(stock.every(o=>!o.label.includes('>')))
eq(stock.find(o=>o.key==='i1293').detail.lot,10)
for(const id of [1265,1268])eq(stock.filter(o=>o.key==='i'+id).length,1)
const orders=[buy('i1507',1),buy('mag.w1507.n20',3),buy('a1119.v4_6mm',140)]
const initial=await run(1176,orders)
const fills=initial.view.slots.filter(s=>s.slot.startsWith('fill.'))
eq(fills.length,3)
const loaded=await run(1176,[...orders,...fills.map(s=>pick(s.field,s.slot,s.options[0].key,20))])
eq(new Map(loaded.calc.summary.balances).get('a1119.v4_6mm'),{loaded:80,loose:80,total:160})
eq(loaded.calc.rows.filter(r=>r.projectile).length,1)
eq(loaded.calc.rows.filter(r=>r.kind==='magazine').length,4)
eq(loaded.calc.summary.load.grossLight,initial.calc.summary.load.grossLight)
eq(Math.ceil(new Map(loaded.calc.summary.groups).get('4.6mm')/d.ammo['a1119.v4_6mm'].perLight),6)
const {stored,calc}=await freeze(R,{...recipe([]),choices:loaded.view.choices},loaded.book,'c'.repeat(32))
await verifySeedItems(stored.definition,calc.rows)
verifyWorldItems(R,stored,campaign,await bindDomain(R,stored,campaign))
const mapped=mapLedger(calc.rows,campaign,holder)
checkMapping(calc.rows,mapped,campaign,holder)
assert.throws(()=>checkMapping(calc.rows,mapped,'d'.repeat(32),holder))
const {plan,rows}=loaded.calc
const change=orders=>issueEquipment(R,{...plan,orders})
const gun=rows.find(r=>r.id===1507),mag=rows.find(r=>r.id==='mag.w1507.n20'&&r.serial!==gun.projectile)
const replaced=change([...plan.orders,{target:gun.slot,source:mag.slot,count:1}])
eq(replaced.find(r=>r.id===1507).projectile,mag.serial)
eq(replaced.find(r=>r.serial===gun.projectile).rounds,20)
assert.throws(()=>change([{...plan.orders[0],count:21}]))
assert.throws(()=>change([{...plan.orders[0],source:'another.owner'}]))
const pair=await run(1445)
const guns=pair.calc.rows.filter(r=>r.id===1445)
const shared=pair.calc.rows.find(r=>r.serial===guns[0].projectile)
assert.throws(()=>issueEquipment(R,{...pair.calc.plan,orders:[{target:guns[1].slot,source:shared.slot,count:1}]}))
const belt=await run(1679,[buy('a1120.v5_45x39mm',91)])
const fill=belt.view.slots.find(s=>s.slot.startsWith('fill.'))
for(const n of [1,89,90]){
 const v=await run(1679,[buy('a1120.v5_45x39mm',91),pick('pack',fill.slot,fill.options[0].key,n)])
 eq(v.calc.rows.find(r=>r.kind==='belt').rounds,30+n)
}
const mixed=await run(1176,[buy('mag.w1445.n10',1),buy('a1117.v9mm',3),buy('a1117.v9mm.v1101',2)])
const slot=mixed.view.slots.find(s=>s.slot.startsWith('fill.'))
const final=await run(1176,[...mixed.view.choices.picks.filter(p=>p.slot==='purchase'),...slot.options.map(o=>pick('pack',slot.slot,o.key,o.maximum))])
const shell=final.calc.rows.find(r=>r.kind==='magazine')
eq(shell.contents,{'a1117.v9mm':3,'a1117.v9mm.v1101':2})
shell.rounds++
assert.throws(()=>validateLedger(R,final.calc.plan,final.calc.rows))
console.log('PASS prices, labels, water and lots, empty shells, 4 GMP46 magazines, conservation, edition replay, ownership, install, belts, mixed balances and rejects')
