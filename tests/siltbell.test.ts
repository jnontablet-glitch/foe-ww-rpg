import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { artifacts, generate, seeds } from '../content/modules/siltbell/generate.ts'
import { edit, importPublic, preview, publish, reopenDraft, saveDraft, validate } from '../packages/authoring/index.ts'
import { Catalog, Invalid, walkingRooms } from '../packages/content/index.ts'
import { Preview } from '../packages/core/index.ts'
import { BASE } from '../packages/contracts/index.ts'

const read = (path:string)=>readFileSync('content/modules/siltbell/'+path,'utf8')
const deps = [JSON.parse(readFileSync('content/modules/base.json','utf8'))]
test('005 W1–3 | exact artifacts and distinct layouts',()=>{
  assert.deepEqual(deps,[BASE])
  const files = artifacts()
  assert.deepEqual(files,artifacts())
  for(const [path,data] of files) assert.equal(read(path),data)
  const rows = seeds.map(seed=>generate(seed))
  assert.equal(new Set(rows.map(r=>JSON.stringify(r.recipe.stairs))).size,3)
  assert.equal(new Set(rows.map(r=>r.recipe.guard)).size,3)
  for(const {fixed,recipe} of rows){
    assert.equal(fixed.manifest.id,'siltbell')
    assert.deepEqual(fixed.records.map(r=>r.id),rows[0]!.fixed.records.map(r=>r.id))
    const site=fixed.records.find(r=>r.kind==='site')!
    assert.equal(site.entry,'intake')
    assert.deepEqual([...walkingRooms(site)].sort(),['gauge','intake','sump','winch'])
    assert.deepEqual(site.rooms.map(r=>r.position.z),[0,0,1,1])
    const direct=site.stairs.some(s=>s.lower==='intake' && s.upper==='gauge')
    assert.equal(direct,recipe.seed!==43)
    assert.equal(site.stairs.length,recipe.seed===44?4:3)
  }
})
for(const seed of seeds){
  const {recipe:{tag}}=generate(seed)
  const input=JSON.parse(read('public/'+tag+'.json'))
  const draft=reopenDraft(read('private/'+tag+'.draft.json'))
  test('005 W5 | '+seed+' portable, atomic, negative controls',()=>{
    assert.deepEqual(reopenDraft(saveDraft(draft)),draft)
    assert.deepEqual(publish(draft),input)
    assert.ok(!JSON.stringify(input).includes(draft.notes))
    assert.deepEqual(publish(importPublic(input)),input)
    const catalog=new Catalog()
    assert.equal(catalog.read(),undefined)
    const valid=catalog.install(input,deps)
    assert.equal(valid.links.length,8)
    assert.throws(()=>catalog.install(input,[]),Invalid)
    const broken=reopenDraft(saveDraft(draft))
    edit(broken,'site','siltbell:pump',s=>{s.stairs=s.stairs.filter(e=>e.upper!=='gauge')})
    const issues=validate(broken).issues
    assert.deepEqual(issues,[{record:'siltbell:pump',path:'stairs',code:'walk-unreachable',
      message:'siltbell:second-bell.cargo requires gauge (walk-only)'}])
    assert.throws(()=>catalog.install(broken.module,deps),Invalid)
    assert.deepEqual(catalog.read(),valid)
    console.log(JSON.stringify({seed,issues}))
  })
  for(const [actor,action,definition,status,credit] of [
    ['player','deliver','siltbell:nine','complete',true],
    ['rival','deliver','siltbell:nine','complete',false],
    ['player','destroy','siltbell:nine','failed',false],
    ['player','deliver','siltbell:six','open',false],
  ] as const){
    test(['005 W4',seed,actor,action,definition,status,credit].join(' | '),()=>{
      const installed=new Catalog().install(input,deps)
      const shipments=installed.module.records.filter(r=>r.kind==='shipment')
      assert.equal(shipments.length,2)
      assert.equal(shipments[0]!.name,shipments[1]!.name)
      const campaign='trial-'+seed
      const {session}=preview(importPublic(installed.module),campaign,6006)
      const idle=preview(draft,campaign,6006).session
      const start=session.snapshot()
      const target=start.state.cargo.find(c=>c.definition===definition)!.id
      const intent={schema:1,campaign,actor,action,target,expectedRevision:0,command:'first'} as const
      assert.equal(session.send(intent).accepted,true)
      const saved=session.snapshot()
      const restored=Preview.reopen(JSON.parse(JSON.stringify(saved)))
      assert.deepEqual(restored.snapshot(),saved)
      const state=restored.snapshot().state
      assert.equal(state.status,status)
      assert.equal(state.playerCredit,credit)
      assert.deepEqual(state.claims,credit?['siltbell:second-bell']:[])
      assert.equal(state.cargo.find(c=>c.id===target)!.custody,action==='destroy'?'destroyed':'siltbell:yard')
      assert.deepEqual(state.cargo.filter(c=>c.id!==target),start.state.cargo.filter(c=>c.id!==target))
      assert.equal(restored.send({...intent,expectedRevision:1,command:'again'}).accepted,false)
      assert.deepEqual(restored.snapshot(),saved)
      assert.deepEqual(idle.snapshot(),start)
      session.reset()
      assert.deepEqual(session.snapshot(),start)
      console.log(JSON.stringify(state))
    })
  }
}
