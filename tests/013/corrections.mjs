import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registry,known} from '../../packages/characters013/service.mjs'
import {characterService} from '../../packages/characters013/api.mjs'
import {loadLocale} from '../../core013/world.mjs'
import {digest,canon,Mi,bytes,exchangeBytes} from '../../core013/codec.mjs'
import data from './private.json' with {type:'json'}
import map from '../../content/013/map.json' with {type:'json'}

const svc=await registry(data)
const w={...await loadLocale(readFileSync('sandbox012/frozen/ww12.locale.1.json')),service:svc}
const api=characterService(w,null,()=>null)
const id=['qa.a','sample.pc'],base=svc.stage(id[0])
const invalid=[
 (d,s)=>s.xp.value.basis='invented',
 (d,s)=>s.hp.current={state:'unknown',value:8,source:s.hp.current.source,reason:'test'},
 (d,s)=>delete s.hp.current.source,
 (d,s)=>s.dead={state:'invented',value:true},
 d=>d.ledger[0].extra=true,d=>d.links[0].extra=true,d=>d.bindings[0].extra=true,
 d=>d.items[0].count++,d=>d.items[0].durability.capacity.value=999,
 d=>delete d.items[0].source,d=>delete d.links[0].status.source,
 d=>d.items[0].durability.current.value--,
 (d,s)=>s.caps.value--,(d,s)=>s.sp.current.value--,(d,s)=>s.xp.value.amount++,
 (d,s)=>s.dead=known(true,s.caps.source),
 (d,s)=>s.hp.current.source.selector='other',
 d=>d.links[1].priority.reason='',d=>d.ledger.reverse(),d=>d.items[0].extra=undefined
]
for(const change of invalid){
 const copy=structuredClone(base);change(copy,svc.row(copy,id).values)
 assert.throws(()=>svc.validate(copy,w))
 assert.equal(api.derive(copy,id).ok,false)
 assert.equal(api.bind(copy,'visitor').ok,false)
}
assert.equal(api.derive(base,id).ok,true)
const seedChanges=[
 q=>delete q.bot.block,q=>q.scout.block.abilities[0].text='altered',
 q=>q.scout.seed.special.CHA.raw=known(10,q.scout.source),
 q=>q.bot.source.selector='unattested',
 q=>q.pc.seed.skills.value.entries.find(x=>x.skill[0].endsWith('.repair')).points.value=0
]
for(const change of seedChanges){
 const clone=structuredClone(data)
 change(Object.fromEntries(clone.definitions.map(x=>[x.key.split('.').pop(),x])))
 await assert.rejects(registry(clone))
}
for(const input of [map,data]){
 const clone=structuredClone(input)
 clone.catalog.entries[0].source.selector='unattested'
 clone.pins.catalog=await digest(canon(clone.catalog))
 for(const def of clone.definitions)def.pins.catalog=clone.pins.catalog
 await assert.rejects(registry(clone))
}
// Isolated formula only. An edited record may never be admitted to the catalog.
const pc=structuredClone(svc.row(base,id))
assert.equal(svc.calculate(pc).skills.Repair,7)
pc.values.skills.value.entries.find(x=>x.skill[0].endsWith('.repair')).points.value=0
assert.equal(svc.calculate(pc).skills.Repair,2)
console.log('PASS closed domain and facade',invalid.length,'mutations, 5 seed substitutions, 2 repinned catalogs, Repair +7 and +2')

const scalar=JSON.parse,decode=TextDecoder.prototype.decode
function instrument(input,allow){
 let parses=0,decodes=0
 try{
  JSON.parse=(...args)=>{parses++;return scalar(...args)}
  TextDecoder.prototype.decode=function(...args){decodes++;return decode.apply(this,args)}
  if(allow)exchangeBytes(input)
  else assert.throws(()=>exchangeBytes(input),/limit/)
 }finally{JSON.parse=scalar;TextDecoder.prototype.decode=decode}
 if(allow)assert.ok(decodes===1&&parses>0)
 else assert.deepEqual([decodes,parses],[0,0])
 console.log(input.length,decodes,parses)
}
for(const [kind,size] of [['definitions',2*Mi],['campaign',8*Mi]]){
 for(const excess of [0,1]){
  const entries=[],o={entries,kind}
  let n=size+excess-canon(o).length
  while(n>4102){n-=4096+(entries.length?3:2);entries.push('x'.repeat(4096))}
  entries.push('x'.repeat(n-3))
  const input=bytes(canon(o));assert.equal(input.length,size+excess)
  instrument(input,!excess)
 }
}
const quoted=canon(Array(520).fill('x'.repeat(4096)))
for(const suffix of ['"kind":"campaign","kind":"definitions"','"kind":"definitions","kind":"campaign"',
 String.raw`"kind":"campaign","k\u0069nd":"definitions"`,'"kind": "campaign"','"kind":"campaigns"',
 '"nested":{"kind":"campaign"}','"kind":"definitions"']){
 instrument(bytes('{"entries":'+quoted+','+suffix+'}'),false)
}
console.log('PASS byte gates, opposite discriminator orders, nesting and escaped duplicates')
