import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {initial,resolve,clock,forecast} from '../../core013/reducer.mjs'
import {project} from '../../core013/frame.mjs'
import {loadLocale} from '../../core013/world.mjs'
import {advance,genesis,replay,reserve} from '../../core013/records.mjs'
import data from '../../content/013/map.json' with {type:'json'}
import {registry} from '../../packages/characters013/service.mjs'
import {token,canon,digest} from '../../core013/codec.mjs'
const w=await loadLocale(read('sandbox012/frozen/ww12.locale.1.json'))
w.service=await registry(data);const pins=w.service.pins
const session=token(),a=initial(w,'qa.a')
const path=Array.from({length:8},(_,i)=>i%2?'c06.16':'c05.16')
const walk={op:'Walk',path}
const eq=assert.deepEqual
let step=resolve(w,{...a,elapsedSeconds:594},walk,k=>k===5)
eq(step.due,[{k:1,effect:'none'}])
eq(step.state.elapsedSeconds,600)
eq(step.state.pending,{reason:'event',path:path.slice(5)})
eq(step.outcome,'paused')
let f=project(w,step.state,session).frame
eq([f.primary,f.pending.canConfirm,f.pending.feetRequested],[0,true,10])
const resumed=resolve(w,step.state,{op:'ConfirmRemaining'})
eq(resumed.state.carry,{p:'2',q:'5'});eq(resumed.state.pending,null)
eq(resumed.state.elapsedSeconds,600);eq(resumed.due,[])
w.entities.set('barrier',{id:'barrier',cell:'c05.16',blocks:true,approaches:[],verbs:[]})
f=project(w,step.state,session).frame
eq([f.pending.canConfirm,f.pending.path,f.pending.deltaSeconds],[false,undefined,undefined])
assert.throws(()=>resolve(w,step.state,{op:'ConfirmRemaining'}))
eq(resolve(w,step.state,{op:'CancelRemaining'}).deltaSeconds,0)
w.entities.delete('barrier')
const b=await genesis(w,pins,session)
const pending={...b,state:step.state}
assert((await reserve(w,pending)).ok)
assert(!(await reserve(w,{...pending,state:{...pending.state,revision:4096}})).ok)
assert(!(await reserve(w,{...pending,size:64<<20})).ok)
const before=resolve(w,a,{op:'Walk',path:['c05.16','c06.16','c07.16','c08.16']}).state
const talk={op:'Talk',target:'weigher',topic:'weigher.q0'}
const reply=resolve(w,{...before,elapsedSeconds:57594,lastDue:95},talk)
eq(reply.due,[{k:96,effect:'none'}]);eq(reply.state.carry,{p:'3',q:'5'})
assert.throws(()=>resolve(w,reply.state,talk))
const after=resolve(w,reply.state,{op:'Walk',path:['c08.16','c07.16','c06.16']})
eq(after.due,[{k:97,effect:'none'}]);eq(clock(after.state,w.d.clock).time,'00:10:00')
eq(clock(after.state,w.d.clock).day,2)
eq(quick(57594,5),'00:00:00')
function quick(elapsedSeconds,n){return clock(resolve(w,{...a,elapsedSeconds,lastDue:95},{op:'Walk',path:path.slice(0,n+1)}).state,w.d.clock).time}
const switched=forecast({p:'4',q:'5'},1,30)
eq(switched,{deltaSeconds:0,carryAfter:{p:'29',q:'30'}})
eq(forecast(switched.carryAfter,1,30),{deltaSeconds:6,carryAfter:{p:'2',q:'15'}})
for(const [p,q] of [['0','0'],['2','2'],['0','3'],['02','5'],['-1','3'],['2','4']])assert.throws(()=>forecast({p,q},1))
assert.throws(()=>forecast(a.carry,1,0))
const next=await advance(w,b,walk,token(),await digest('synthetic'))
const rows=[['genesis',0,b.raw],['journal',1,next.journal],['snapshot',1,next.raw],['head',0,next.head]]
await replay(w,pins,session,rows)
for(const [i,mutate] of [
 [0,o=>o.pins.profile='foreign'],[1,o=>o.receipt.deltaSeconds=0],[1,o=>o.due=[{k:1,effect:'none'}]],
 [2,o=>o.carry.q='0'],[2,o=>o.barriers=[]],[3,o=>o.pins.wire='ww12.wire.1']]){
 const altered=structuredClone(rows),obj=JSON.parse(altered[i][2])
 mutate(obj);altered[i][2]=canon(obj)
 await assert.rejects(replay(w,pins,session,altered))
}
console.log('PASS synthetic interruption, blocked cancel, capacity, midnight, cadence, speed, corrupt pins/records')
