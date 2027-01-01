import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadLocale} from '../../core012c/world.mjs'
import {compileRelease} from '../../content/014/compile.mjs'
import {observe,geometry,route,preflight} from '../../core014/exploration.mjs'
const C=await loadLocale(readFileSync('sandbox012/dist/locale.json')),R=await compileRelease()
let count=0
for(const [id,c] of C.C)if(c.walkable)for(const opened of [[],[...C.doors.keys()]]){
 const actual=observe(C.G,R.site.mask,id,opened),expected=C.sight(id,opened)
 assert.deepEqual(actual.cells,expected.cells,id)
 assert.deepEqual(actual.edges,expected.edges,id)
 count++
}
console.log('PASS C cells and edges, closed and open',count)
import {place,transition,frame} from '../../core014/site.mjs'
import {project,applyPage} from '../../core014/atlas.mjs'
const w=geometry(R.site)
for(const speed of [20,25,30]){
 // Isolate route accounting. The actual speed and load cases run through the creator separately.
 const calc={actor:{status:'evaluated',release:R.id},summary:{speeds:[speed]},rows:[]}
 const binding=place(R,calc,'a'.repeat(32),'map.visitor')
 const start=binding.initial
 const walk=(state,destination)=>{
  const f=frame(R,state,0,'fixture',calc,{name:'Test'})
  const option=f.view.choices.find(c=>c.label===destination)
  const cmd=f.actions.get(option.handle)
  const after=transition(R,state,cmd,binding,calc)
  assert.deepEqual(after.clock,option.forecast)
  assert.equal(option.seconds,after.clock.elapsedSeconds-state.clock.elapsedSeconds)
  assert.ok(cmd.path.every(cell=>cell!==R.site.resident.cell))
  return after
 }
 let state=start
 for(let i=1;i<=10;i++){
  state=walk(state,i%2?'c08.06':'c12.05')
  const {elapsedSeconds,carry,lastDue}=state.clock,[n,d]=carry.map(Number)
  assert.equal(elapsedSeconds,6*Math.floor(i*25/speed))
  assert.equal((elapsedSeconds/6*d+n)*speed,25*i*d)
  assert.equal(lastDue,0)
 }
 console.log('PASS 250 ft, reversed 25 ft segments',speed,state.clock)
 let prior,cache
 function compare(state,revision){
  const args=[R,state,revision,'fixture',calc,{name:'Test'}]
  const full=frame(...args),live=frame(...args,true)
  assert.deepEqual(live.view.terrain,[])
  const {source}=live
  const result=project(source,...source.center,cache?.token??null,prior)
  cache=applyPage(cache,result.page);prior=result
  for(const [cell,{x,y}] of w.C){
   const expected=full.view.terrain.find(t=>t.cell===cell)
   assert.deepEqual(cache.get(x,y),expected&&{visible:expected.visible,glyph:expected.glyph})
  }
  const stable=f=>({...f.view,terrain:[],choices:f.view.choices.map(({handle,...choice})=>choice)})
  assert.deepEqual(stable(full),stable(live))
  assert.deepEqual([...full.actions.values()],[...live.actions.values()])
 }
 const split=walk(walk(start,'c12.06'),'c08.06')
 assert.deepEqual(split.clock,walk(start,'c08.06').clock)
 const stop=walk(start,'c09.05')
 const talk=transition(R,stop,{op:'Talk'},binding,calc)
 assert.equal(talk.clock.elapsedSeconds,stop.clock.elapsedSeconds+600)
 assert.deepEqual(talk.clock.carry,stop.clock.carry)
 assert.equal(talk.clock.lastDue,1)
 assert.throws(()=>transition(R,talk,{op:'Talk'},binding,calc))
 assert.throws(()=>transition(R,start,{op:'Route',path:['c12.05','c09.05']},binding,calc))
 assert.throws(()=>transition(R,stop,{op:'Route',path:['c09.05','c08.05']},binding,calc))
 const door=walk(walk(start,'c12.03'),'c07.03')
 const cross={op:'Route',path:['c07.03','c06.03']}
 assert.throws(()=>transition(R,door,cross,binding,calc))
 const open=transition(R,door,{op:'Open'},binding,calc)
 assert.deepEqual(open.clock,door.clock)
 assert.equal(transition(R,open,cross,binding,calc).at,'c06.03')
 const away=walk(walk(open,'c12.03'),'c12.05')
 ;[start,stop,talk,door,open,away].forEach(compare)
 assert.equal(away.door.open,true)
 assert.ok(away.memory.includes('c06.03'))
}
console.log('PASS segment parity, officer, talk, door, memory and invalid paths')
