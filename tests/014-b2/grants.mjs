// Independent comparison to the Player Core starting-equipment paragraphs and accepted feed policy.
import assert from 'node:assert/strict'
import {compileRelease} from '../../content/014/compile.mjs'
const {c}=await compileRelease()
for(const [id,cost] of [[1265,25],[1268,60]]){
 assert.ok(c.pools.caravanKeys.includes(id)&&c.pools.debtorGoods.includes(id))
 assert.equal(c.items[id].capsPerPrintedLot,cost)
 assert.equal(c.items[id].lightUnits,1)
}
let count=0
for(const [id,f] of Object.entries(c.ammo.feedRules)){
 if(f.kind!=='magazine')continue
 const use=Object.values(c.items[id].details).find(x=>x.includes('Uses:'))
 const sizes=use.match(/\(([0-9, ]+)\)/)[1].split(',').map(Number)
 assert.equal(f.capacity,Math.min(...sizes),id)
 assert.equal(f.loaded,f.capacity,id)
 count++
}
console.log('PASS both water pools, magazine capacities and initial loads',count)
for(const [p,id,n,loose] of [
 [316,1554,2,60],[316,1564,2,60],[316,1502,2,90],[316,1586,0,40],
 [339,1527,2,120],[353,1480,1,30],[392,1445,1,30],[401,1480,1,20],
 [434,1512,2,80],[434,1569,2,60]
]){
 const [feeds,cap,rounds]=c.ammo.weapons[id]
 assert.deepEqual([feeds,c.ammo.overrides[{316:310,339:332,353:347,392:384,401:393,434:425}[p]]?.[id]??rounds],[n,loose])
 assert.equal(c.ammo.feedRules[id].capacity,cap)
 console.log('PASS paragraph',p,'item',id,'magazines',feeds,'loaded per feed',cap,'loose',loose)
}
assert.equal(c.ammo.weapons[1771][2],4)
assert.deepEqual(c.ammo.feedRules[1606].dartRefs,[1429,1431,1433,1435])
assert.deepEqual(c.ammo.unresolved,[])
console.log('PASS C TaliCell grant count and dart types')
