import {registry} from '../../packages/characters013/service.mjs'
import {loadLocale} from '../../core013/world.mjs'
import {advance,genesis,replay,fits,reserve} from '../../core013/records.mjs'
import {resolve} from '../../core013/reducer.mjs'
import data from '../../content/013/map.json' with {type:'json'}
import {digest,canon,token,Mi} from '../../core013/codec.mjs'
import fs from 'node:fs'
import a from 'node:assert/strict'
const w={...await loadLocale(fs.readFileSync('sandbox012/frozen/ww12.locale.1.json')),service:await registry(data)}
const session=token(),pins=w.service.pins
let b=await genesis(w,pins,session)
const rows=[['genesis',0,b.raw]]
const path=[5,6,5].map(x=>[...w.C.values()].find(t=>t.x===x&&t.y===16).id)
const cmd={op:'Walk',path}
const pending=resolve(w,b.state,cmd,()=>true)
a.ok(pending.state.pending)
const probe={...b,state:pending.state}
const {peak}=await reserve(w,probe)
const full={...probe,size:64*Mi-(peak-b.size)}
a.ok((await reserve(w,full)).ok)
a.ok(!(await reserve(w,{...full,size:full.size+1})).ok)
a.ok(!(await reserve(w,{...probe,state:{...probe.state,revision:4096}})).ok)
a.ok((await reserve(w,{...probe,state:{...probe.state,revision:4095}})).ok)
const start=performance.now()
for(let i=1;i<=4096;i++){
 b=await advance(w,b,cmd,token(),await digest(canon([i,cmd])))
 rows.push(['journal',i,b.journal])
 if(i>=4095)rows.push(['snapshot',i,b.raw])
 if(i%1024===0)console.log(i,b.size,Math.round(performance.now()-start))
}
rows.push(['head',0,b.head])
a.equal(rows.length,4100)
a.ok(fits(b));a.ok(!fits(await advance(w,b,cmd,token(),await digest('excess'))))
a.ok(fits({...b,size:64*Mi}));a.ok(!fits({...b,size:64*Mi+1}))
a.equal((await replay(w,pins,session,rows)).b.head,b.head)
console.log('PASS 4096 journal replay, 4100 rows, byte accounting, pending reserve',Math.round(performance.now()-start),'ms')
