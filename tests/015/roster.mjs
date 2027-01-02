import assert from 'node:assert/strict'
import {compileRelease} from '../../content/014/compile.mjs'
import roster from '../../content/015/mountainhoof-test.json' with {type:'json'}
import {geometry,reach,preflight,route} from '../../core014/exploration.mjs'
import {frame} from '../../core014/site.mjs'
import {canon,digest} from '../../core013/codec.mjs'
const base=await compileRelease(),site={...base.site,testActors:roster.actors},R={...base,site}
const w=geometry(site)
assert.equal(base.id,roster.release)
assert.equal(await digest(canon(roster.actors)),roster.edition)
assert.equal(new Set(roster.actors.map(n=>n.sheet.species.value)).size,8)
assert.equal(w.blocked.size,8)
assert.equal(roster.actors.filter(a=>a.sheet.spells.length).length,2)
const total=items=>items.reduce((a,r)=>a+r.quantity,0)
let reached=new Set()
for(const a of w.occupants){
 assert.equal(total(a.sheet.items),total(a.sheet.inventoryRows))
 assert.ok(a.approaches.length>=2)
 const at=a.approaches[0].cell
 assert.throws(()=>preflight(w,{at,opened:[]},[at,a.cell]))
}
for(const opened of [[],[site.grid.door.id]]){
 const cells=new Set([site.grid.entry])
 for(const at of cells){
  const s={at,opened}
  for(const [to,e] of w.G.get(at)){
   if(w.blocked.has(to)||!(e.passable||opened.includes(e.door)))continue
   preflight(w,s,[at,to]);cells.add(to)
  }
  const state={at,memory:[],open:!!opened.length,clock:site.clock,answered:null}
  const before=canon(state)
  const {view}=frame(R,state,0,'a'.repeat(32),{summary:{speeds:[30]}},{name:'Observer'})
  assert.equal(canon(state),before)
  assert.ok(!view.choices.some(c=>c.kind==='Talk'))
  for(const a of w.occupants){
   const row=view.actors.find(r=>r.cell===a.cell)
   assert.equal(!!row,w.sight(at,opened).cells.has(a.cell))
   assert.equal(!!row?.testDialogue,reach(w,s,a))
   if(row?.testDialogue){
    assert.deepEqual(row.testDialogue.sheet,a.sheet)
    assert.equal(row.testDialogue.name,a.name)
    assert.deepEqual(route(w,s,null,a),[at])
    reached.add(a.cell)
   }
  }
 }
 assert.equal(cells.size,opened.length?89:73)
}
assert.equal(reached.size,8)
console.log('PASS eight actors, 73/89 vacant cells, reach, sight, blocking, read-only sheet equality and quantity conservation')
