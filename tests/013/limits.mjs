import {parse,bytes,canon,Mi,exchangeBytes,max} from '../../core013/codec.mjs'
import {graphLimits,exchangeLimits,gear,known,bounded,debit,modifier} from '../../packages/characters013/service.mjs'
import a from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
const probe=(label,fn,n)=>{
 const start=performance.now()
 fn(n);a.throws(()=>fn(n+1))
 console.log(label,n,'pass / +1 refused',Math.round(performance.now()-start),'ms',process.resourceUsage().maxRSS,'KiB peak RSS')
}
const scan=s=>parse(s,10*Mi)
probe('depth',n=>scan('['.repeat(n)+']'.repeat(n)),24)
probe('members',n=>scan(canon(Object.fromEntries(Array.from({length:n},(_,i)=>[i,i])))),64)
probe('key',n=>scan(canon({['a'.repeat(n)]:1})),64)
probe('label',n=>scan(canon({name:'é'.repeat(128)+'a'.repeat(n-256)})),256)
probe('scalar',n=>scan('"'+('\\u0041').repeat(n)+'"'),4096)
probe('array',n=>scan(canon(Array(n).fill(1))),8192)
function tokens(n){
 const x=[]
 n--
 while(n>0){let k=Math.min(n,8193);x.push(Array(k-1).fill(1));n-=k}
 return x
}
probe('tokens',n=>scan(canon(tokens(n))),262144)
probe('aggregate',n=>exchangeBytes(bytes(canon({rows:[['snapshot',1,canon(tokens(n-7))]]}))),262144)
function sized(n,kind='campaign'){
 const o={kind,values:[]}
 let remaining=n-canon(o).length
 while(remaining){
  const overhead=o.values.length?3:2
  const len=Math.min(4096,remaining-overhead-(remaining>4096+overhead&&remaining<4100+overhead?4:0))
  a.ok(len>=0);o.values.push('x'.repeat(len));remaining-=len+overhead
 }
 const text=canon(o);a.equal(text.length,n);return text
}
for(const [kind,n] of [['definitions',2*Mi],['campaign',8*Mi]])probe(kind,i=>exchangeBytes(bytes(sized(i,kind))),n)
for(const [label,n] of Object.entries({request:192<<10,reply:2*Mi,journal:256<<10,snapshot:4*Mi,genesis:4*Mi,head:4*Mi}))probe(label,i=>parse(sized(i),n),n)
for(const s of ['"'+ 'a'.repeat(8*Mi)+'"','"'+ '\\'.repeat(Mi)+'"','['.repeat(40000),String.raw`{"a":1,"\u0061":2}`,'{"__proto__":1}','{"constructor":0}','[0,]','1e1','-0','1.0','"\\ud800"','2147483648','-2147483648'])a.throws(()=>scan(s))
for(const src of [new Uint8Array([255]),bytes('\ufeff{}'),bytes('{} '),bytes(canon({rows:[['snapshot',1,sized(4*Mi)],['snapshot',2,sized(4*Mi)]]}))])a.throws(()=>exchangeBytes(src))
for(const [k,n] of Object.entries({ledger:256,actors:256,items:1024,links:2048}))probe(k,i=>graphLimits({ledger:[],actors:[],items:[],links:[],[k]:Array(i)}),n)
const entry={definition:{dependencies:[]},via:[]}
probe('installations',n=>exchangeLimits(Array(n).fill(entry)),64)
probe('dependencies',n=>exchangeLimits([{...entry,definition:{dependencies:Array(n)}}]),256)
probe('hops',n=>exchangeLimits([{...entry,via:Array(n)}]),64)
const owner=['a','a'],owners=new Set([canon(owner)])
const item=n=>({id:[...owner,n],owner,holder:known(owner),count:1,durability:{}})
const chain=n=>Array.from({length:n+1},(_,i)=>({...item(i+1),container:i?known(item(i).id):undefined}))
probe('containment',n=>gear(chain(n),owners,()=>true),16)
const loop=chain(1);loop[0].container=known(loop[1].id);a.throws(()=>gear(loop,owners,()=>true))
const magazine={...item(1),catalog:'mag',ammunition:known({kind:'magazine',ammo:'ammo',rounds:{current:known(8),capacity:known(10)}})}
const gun={...item(2),ammunition:known({kind:'detachable',magazine:magazine.id})}
const accept=items=>gear(items,owners,(_,type,n)=>type==='mag'||type==='ammo'&&n===10)
accept([magazine,gun])
a.throws(()=>accept([magazine,gun,{...gun,id:item(3).id}]))
a.throws(()=>accept([magazine,{...gun,holder:known(['a','b'])}]))
a.throws(()=>accept([gun]));a.throws(()=>accept([magazine,{...gun,count:2}]))
magazine.ammunition.value.rounds.capacity.value=9;a.throws(()=>accept([magazine,gun]))
probe('wallet',n=>bounded(n),max)
probe('clock',n=>bounded(n+28800),max-28800)
a.throws(()=>debit(known(0),1));a.throws(()=>debit({},1));a.throws(()=>debit(known(1),-1))
a.equal(modifier(-max),-1073741829)
console.log('PASS scanner, bounds, graph, cycles, ammo and malformed inputs')
