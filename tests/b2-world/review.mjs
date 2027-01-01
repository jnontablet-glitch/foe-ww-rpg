// Run the B1 browser suite twice with the candidate catalog in isolated build inputs.
// Only the test driver gets seed selection and extra evidence collection.
import assert from 'node:assert/strict'
import { cpSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve as absolute } from 'node:path'
import { start, command, project, resolve, restore, snapshot } from '../../packages/local/engine.ts'
import { load } from '../../packages/local/publication.ts'
import oracle from '../b1/oracle.json' with {type:'json'}
import catalog from '../../content/modules/last-dispatch/catalog.json' with {type:'json'}

const out = absolute(process.argv[2] || 'dist/world-evidence')
mkdirSync(out,{recursive:true})
const root = 'content/modules/last-dispatch/'
const read = path => readFileSync(path,'utf8')
const steps = ['accept',6,'open',12,'take',6,0,'close','deliver']
const events = ['created','accepted reserved charged reset','moved','opened','moved','held','moved','moved','charged quiet reset','received credited claimed paid charged reset']
async function check(key,seed,states,views) {
  assert.equal(states.length,10)
  assert.equal(views.length,10)
  const bytes = read(root+key+'.json')
  const {module} = await load(bytes,catalog)
  let feet = 0
  for (const [i,data] of states.entries()) {
    const {origin,snapshot:s} = data
    assert.equal(origin.seed,seed)
    assert.equal(origin.pin,catalog[key])
    assert.equal(origin.bytes,bytes)
    assert.deepEqual(origin.ids,states[0].origin.ids)
    const restored = await restore(data,catalog)
    assert.deepEqual(snapshot(restored),data)
    const view = views[i]
    assert.deepEqual(project(restored),view)
    assert.equal(view.objective,module.quest.request)
    assert.equal(view.reward,20)
    assert.doesNotMatch(JSON.stringify(view),/relay:|issuerCaps|dp6Draws|authorized|eligibilityChecks/)
    if(i===4) assert.deepEqual(view.objects.map(o=>o.mark),['Red wax seal','Plain cord'])
    const {label,...expected} = oracle.paths[key][i]
    assert.equal(s.revision,i)
    for(const [field,value] of Object.entries(expected)) assert.deepEqual(s[field],value,key+' '+label+' '+field)
    assert.equal(s.events.filter(e=>e.revision===i).map(e=>e.kind).join(' '),events[i])
    if(i) feet += 5*Math.abs(s.x-states[i-1].snapshot.x)
    const direction = i<5?1:-1
    for(const a of view.actions.filter(a=>a.verb==='walk')) {
      assert.ok([1,3,5,6].includes(i))
      a.path.forEach((x,j)=>assert.equal(x,s.x+direction*(j+1)))
      if(!s.open) assert.ok(a.path.at(-1)<=6)
    }
  }
  assert.equal(feet,120)
  const end=states.at(-1).snapshot
  const quiet=end.events.filter(e=>e.kind==='quiet')
  assert.equal(quiet.length,1)
  assert.equal(quiet[0].face,seed===1972?1:12)
  assert.equal(quiet[0].eligibilityChecks,Number(seed===1972))
  assert.equal(quiet[0].spawned,0)
  assert.deepEqual(end.events.filter(e=>e.kind==='charged').map(e=>e.policy),['settlement','dungeon','settlement'])
  assert.deepEqual(views.at(-1).actions,[])
  console.log('PASS',key,seed,feet,'ft',end.elapsedSeconds,'s',end.leaderCaps,end.issuerCaps)
}

const stage=mkdtempSync('dist/dispatch-')
const copy=(src,dest=src)=>cpSync(src,stage+'/'+dest,{recursive:true})
const run=(...args)=>execFileSync(process.execPath,args,{cwd:stage,stdio:'inherit'})
try {
  for(const path of ['packages/local','tests/b1','dist/legacy-006']) copy(path)
  copy(root+'catalog.json','tests/b1/catalog.json')
  for(const key of Object.keys(catalog)) copy(root+key+'.json','tests/b1/fixtures/'+key+'.json')
  run('tests/b1/build.mjs')
  const driver=read('tests/b1/browser.mjs')
  const seedExpr="key === 'standard' ? 1972 : 1757"
  assert.ok(driver.includes(seedExpr))
  for(const seed of [1972,1757]) {
    const dir=out+'/'+seed
    mkdirSync(dir,{recursive:true})
    const negatives=seed===1972?'standard':'exact'
    for(const id of ['N27','N28','N29','N30'])
      copy('tests/b2-world/invalid/'+negatives+'-'+id+'.json','tests/b1/fixtures/'+id+'.json')
    for(const key of Object.keys(catalog)) {
      let session=await start(read(root+key+'.json'),catalog,seed)
      const states=[snapshot(session)], views=[project(session)]
      for(const step of steps) {
        const v=views.at(-1)
        const action=v.actions.find(a=>typeof step==='number'?a.path?.at(-1)===step:a.verb===step)
        const next=resolve(session,command(v,action))
        assert.equal(next.result.status,'ok')
        session=next.session
        states.push(snapshot(session))
        views.push(next.result.view)
      }
      await check(key,seed,states,views)
      writeFileSync(dir+'/'+key+'-native.json',JSON.stringify({states,views}))
    }
    const instrumented=driver.replace(seedExpr,String(seed))
      .replace('const initial = await dump(p);',`
        for (const variant of ['standard','exact']) {
          const created = await send(p,{op:'start',bytes:bytes(variant)})
          const origin = (await send(p,{op:'export',campaign:created.view.campaign})).data.origin
          assert.equal(origin.pin,catalog[variant])
          assert.equal(origin.bytes,bytes(variant))
          await send(p,{op:'start',bytes:bytes(variant)+' '},'invalid')
        }
        const initial = await dump(p);
        pass('Both fresh campaign pins and noncanonical byte rejection')
      `)
      .replace('assert.deepEqual(errors, []);',`
        const finalRows = (await dump(p)).campaigns
        for (const [id,row] of Object.entries(initial.campaigns)) assert.deepEqual(finalRows[id],row)
        assert.deepEqual(errors, []);
      `)
      .replace('const trace = log.traces[key]', 'const captures=[await exported()]; const trace = log.traces[key]')
      .replace('trace.push(res.result.view);','trace.push(res.result.view); captures.push(await exported());')
      .replace('await negatives(8)',"writeFileSync(join(out,key+'-worker.json'),JSON.stringify(captures)); await negatives(8)")
    writeFileSync(stage+'/tests/b1/browser.mjs',instrumented)
    run('tests/b1/browser.mjs',dir)
    const {traces}=JSON.parse(read(dir+'/browser.json'))
    for(const key of Object.keys(catalog))
      await check(key,seed,JSON.parse(read(dir+'/'+key+'-worker.json')),traces[key])
  }
} finally {
  rmSync(stage,{recursive:true,force:true})
}
