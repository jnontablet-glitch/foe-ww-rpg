import assert from 'node:assert/strict'
import fs from 'node:fs'
import {loadLocale} from '../world.mjs'
import {connect,verifiedExport} from '../dist/engine.mjs'
import {token,wire} from '../codec.mjs'
const w=await loadLocale(fs.readFileSync('dist/locale.json'))
const pins=JSON.parse(fs.readFileSync('dist/pins.json'))
const records=new Map()
const db={head:()=>records.get('head0')?.[2],read:()=>[...records.values()],cas(id,expected,rows,drop){
 assert.equal(expected,db.head())
 for(const row of rows)records.set(row[0]+row[1],row)
 if(drop>0)records.delete('snapshot'+drop)
 return true
}}
let c=await connect(w,pins,db)
const envelope={version:wire,session:c.session}
let f=(await c.send(JSON.stringify({...envelope,op:'View'}))).frame
function write(op,fields={}){
 return JSON.stringify({...envelope,actor:f.actor,expectedRevision:f.revision,requestId:token(),op,...fields})
}
function walk(n){
 const cells=[5,6].map(x=>f.terrain.find(t=>t.x===x&&t.y===16).handle)
 return write('Walk',{path:Array.from({length:n+1},(_,i)=>cells[i%2])})
}
let first
for(let i=1;i<=4096;i++){
 if(i===4094){
  const saved=new Map(records)
  f=(await c.send(walk(2))).frame
  assert.equal((await c.send(walk(602))).reason,"capacity")
  f=(await c.send(walk(2))).frame
  assert.equal((await c.send(walk(2))).reason,"capacity")
  records.clear();for(const [k,v] of saved)records.set(k,v)
  c=await connect(w,pins,db,c.session);f=(await c.send(JSON.stringify({...envelope,op:"View"}))).frame
 }
 const q=i===4094?walk(602):i===4095?write('CancelRemaining',{pending:f.pending.handle}):i===4096?write('CloseRound'):i%2?walk(2):write('CloseRound')
 first??=q
 const r=await c.send(q)
 assert.equal(r.revision,i)
 f=r.frame
 if(i%512===0)console.log(i)
}
assert.equal((await c.send(walk(2))).reason,'capacity')
const restored=await connect(w,pins,db,c.session)
const retry=await restored.send(first)
assert.equal(retry.receipt.revision,1)
assert.equal(retry.revision,4096)
assert.equal(records.size,4100)
console.log('PASS last two exit slots reserved, 4096 retained receipts, first retry at restored head',retry.revision)
