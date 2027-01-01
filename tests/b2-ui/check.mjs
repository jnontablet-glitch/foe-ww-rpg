// Loopback only. Test instrumentation lives in disposable contexts, never in the UI.
import {chromium} from 'playwright'
import c from '@sparticuz/chromium'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {mkdirSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {restore,project} from '../../packages/local/engine.ts'
import pins from '../../content/modules/last-dispatch/catalog.json' with {type:'json'}
import oracle from '../b1/oracle.json' with {type:'json'}
const out=process.argv[2] || 'dist/check-ui'
mkdirSync(out,{recursive:true})
const root='dist/dispatch-test'
rmSync(root,{recursive:true,force:true})
cpSync('dist/legacy-006',root,{recursive:true})
cpSync('dist/dispatch',root+'/dispatch',{recursive:true})
const server=await preview({configFile:false,build:{outDir:root},preview:{host:'127.0.0.1',port:0}})
const base='http://127.0.0.1:'+server.httpServer.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || await c.executablePath(),args:['--disable-dev-shm-usage']})
console.log('Chromium',browser.version())
const errors=[]
async function page(ctx,path='/dispatch/'){
  const p=await ctx.newPage()
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',d=>d.accept())
  await p.addInitScript(()=>{
    const send=Worker.prototype.postMessage
    window.commands=[]
    Worker.prototype.postMessage=function(m){
      if(m.body?.op==='act'){
        if(window.fault==='stale')m.body.intent.revision--
        if(window.fault==='invalid')m.body.intent.action={verb:'close'}
        if(window.fault==='old')m.body.intent=window.commands[0]
        if(window.fault==='drop')this.onmessage=()=>{}
        window.fault=''
        window.commands.push(structuredClone(m.body.intent))
      }
      return send.call(this,m)
    }
  })
  await p.goto(base+path)
  return p
}
async function dump(p, name = 'west-local-1') {
  return p.evaluate(async (name) => {
    const q = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const db = await q(indexedDB.open(name)), names = [...db.objectStoreNames], tx = db.transaction(names);
    const result = await Promise.all(names.map(async (k) => {
      const s = tx.objectStore(k), [keys, values] = await Promise.all([q(s.getAllKeys()), q(s.getAll())]);
      return [k, Object.fromEntries(keys.map((key, i) => [key, values[i]]))];
    }));
    db.close();
    return Object.fromEntries(result);
  }, name);
}
const wait = (p, sel, t) => p.locator(sel).filter({ hasText: t }).waitFor({ timeout: 6000 });
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.png'})
async function files(p,id) {
  await p.click('#files')
  await p.click('#'+id)
}
async function exportLive(p){
  const [d]=await Promise.all([p.waitForEvent('download'),files(p,'export')])
  return JSON.parse(readFileSync(await d.path(),'utf8'))
}
async function upload(p,save){
  await p.click('#files')
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#import')])
  await chooser.setFiles({name:'save.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))})
}

const proof=[]
async function route(variant,keys) {
  const viewport=keys?{width:1280,height:768}:{width:1360,height:960}
  const ctx=await browser.newContext({viewport})
  let legacy
  if(!keys){
    const depot=await page(ctx,'/')
    await wait(depot,'#notice','Brass Key')
    for(const id of ['save','west','save']){
      await depot.click('#'+id)
      if(id==='west')await wait(depot,'#actor','Flint')
      else await wait(depot,'#head','Saved')
    }
    const editor=await page(ctx,'/editor.html')
    await wait(editor,'#notice','New draft')
    await editor.fill('#notes','UI isolation')
    await editor.click('#save')
    await wait(editor,'#notice','Draft saved')
    legacy=await dump(editor,'west-006-b')
    assert.equal(Object.keys(legacy.heads).length,2)
    assert.equal(Object.keys(legacy.drafts).length,1)
  }
  const p=await page(ctx)
  const press=k=>p.keyboard.press(k)
  const click=id=>p.click('#'+id)
  const text=id=>p.innerText('#'+id)
  const rev=n=>wait(p,'#head','R'+n+' ·')
  const save=async n=>{if(keys)await press('s');else await click('save');await wait(p,'#head','R'+n+' · Saved')}
  if(keys){
    await press('Tab'); await press('Tab'); await press('Tab')
    await press(variant==='exact'?'End':'Home')
    await press('Tab');await press('Enter')
  }else{
    await p.selectOption('#variant',variant)
    await shot(p,'start')
    await click('start')
  }
  await rev(0)
  const checkpoints=[]
  async function check(n){
    await rev(n)
    const expected=oracle.paths[variant][n]
    const body=await p.innerText('body')
    assert.doesNotMatch(body,/relay:|dp6|eligib|word:|parcel-[ab]|[a-f0-9]{8}-[a-f0-9]{4}-/i)
    if(expected.x!==12)assert.doesNotMatch(body,/Plain cord/)
    assert.equal(await text('clock'),expected.elapsedSeconds+' s')
    assert.equal(await text('caps'),expected.leaderCaps+' caps')
    assert.equal(await text('round'),String(expected.roundOrdinal))
    assert.equal(await text('primary'),expected.primaryRemaining+' / 1 free')
    assert.match(await text('zone'),new RegExp('X'+expected.x+'$'))
    assert.equal((await text('contract')).toLowerCase(),expected.contract)
    assert.equal(await text('distance'),expected.distanceUsedFt+' ft this round')
    assert.equal((await text('cargo')).includes('Red wax seal'),expected.A==='Brass Key')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('#act').getBoundingClientRect().bottom<=innerHeight))
    checkpoints.push([expected.label,await text('zone'),await text('clock'),await text('policy'),await text('caps')])
  }
  async function action(k,n){
    if(n===8||n===9){if(keys)await press('p');else await click('clerk')}
    if(keys)await press(k);else await click('act')
    await check(n)
  }
  async function walk(x,n){
    const pos=oracle.paths[variant][n-1].x
    if(keys)for(let j=0;j<Math.abs(pos-x);j++)await press(x>pos?'ArrowRight':'ArrowLeft')
    else await p.locator('#map button').nth(x).click()
    await wait(p,'#selected','X'+x+' ·')
    if(n===2) {
      if(keys)await press('i');else await click('inspect')
      await wait(p,'#notice','Inspected')
      await wait(p,'#selected','X6')
    }
    await action('Enter',n)
  }
  await check(0)
  if(keys)await press('p');else {await p.click('#clerk');await p.click('#scene button')}
  await wait(p,'#notice','Carbon Copy')
  await action('a',1)
  await walk(6,2)
  await save(2)
  if(!keys)await files(p,'reload')
  if(keys)await press('o');else await click('door')
  await wait(p,'#act','Open door')
  await action('o',3)
  await walk(12,4)
  if(keys)await press('2');else {await click('shelf');await p.locator('#scene button').nth(1).click()}
  assert(await p.isDisabled('#act'))
  if(keys)await press('1');else await p.locator('#scene button').nth(0).click()
  await shot(p,keys?'pouches-compact':'pouches')
  await action('t',5)
  await walk(6,6)
  await walk(0,7)
  await save(7)
  if(!keys){
    await files(p,'reload')
    await wait(p,'#notice','Campaign ready')
    await check(7)
    await shot(p,'counter')
    const before=await exportLive(p)
    const isolated=await browser.newContext()
    const resumed=await page(isolated)
    await upload(resumed,before)
    await resumed.click('#clerk')
    await wait(resumed,'#act','Close retrieval')
    await resumed.click('#act')
    await wait(resumed,'#clock','1200 s')
    await resumed.click('#clerk')
    await resumed.click('#act')
    await wait(resumed,'#clock','1800 s')
    assert.equal((await exportLive(resumed)).snapshot.paidCaps,20)
    await isolated.close()
  }
  await action('c',8)
  await save(8)
  await action('d',9)
  await save(9)
  await wait(p,'#receipt','Brass Key earned 20 caps')
  await shot(p,keys?'paid-compact':'paid')
  const data=await exportLive(p)
  const final=project(await restore(data,pins))
  assert.equal(final.caps,27)
  assert.equal(data.snapshot.issuerCaps,variant==='exact'?0:20)
  assert.equal(data.snapshot.paidCaps,20)
  assert.equal(data.snapshot.claimCount,1)
  assert.equal(data.snapshot.credit,'Brass Key')
  const cmds=await p.evaluate(()=>window.commands)
  assert.deepEqual(cmds,data.commands)
  const sequence=cmds.map(x=>[x.revision,x.action.verb,x.action.path??null])
  proof.push({variant,keys,viewport,checkpoints,sequence})
  console.log('PASS',variant,keys?'keyboard':'mouse',viewport,'all ten waypoints, projected fields, headless replay, single 20-cap payment')
  if(!keys)assert.deepEqual(await dump(p,'west-006-b'),legacy)
  await save(9)
  const pair=async()=> (await dump(p)).campaigns[data.origin.ids.campaign]
  const revisions=async()=>{const r=await pair();return [r.current.snapshot.revision,r.previous?.snapshot.revision??null]}
  assert.deepEqual(await revisions(),[9,8])
  await files(p,'previous')
  await wait(p,'#head','R8 · Recovery pending')
  if(!keys){
    await save(8)
    assert.deepEqual(await revisions(),[8,null])
    await files(p,'previous')
    await wait(p,'#filemsg','unavailable')
    await click('back')
    await rev(8)
  }
  await action('d',9)
  await save(9)
  assert.deepEqual(await revisions(),[9,8])
  await click('retry')
  await wait(p,'#notice','Already applied')
  assert.equal(await text('caps'),'27 caps')
  const fresh=await browser.newContext({viewport})
  const q=await page(fresh)
  await upload(q,data)
  await wait(q,'#head','R9 · Saved')
  assert.deepEqual(await exportLive(q),data)
  await upload(q,data)
  await wait(q,'#filemsg','already exists')
  await q.click('#back')
  await upload(q,{...data,snapshot:{...data.snapshot,leaderCaps:5000}})
  await wait(q,'#filemsg','rejected')
  await fresh.close()
  if(!keys)assert.deepEqual(await dump(p,'west-006-b'),legacy)
  console.log('PASS ordinary and recovered pairs, exact replay, portable continuation and rejection',variant,keys)
  await ctx.close()
  return sequence
}
async function faults(){
  const ctx=await browser.newContext({viewport:{width:1280,height:768}})
  const p=await page(ctx)
  await p.click('#start')
  await wait(p,'#head','R0 · Saved')
  await p.click('#clerk')
  await p.dblclick('#act')
  await wait(p,'#head','R1 · Unsaved')
  assert.equal(await p.evaluate(()=>window.commands.length),1)
  const first=await exportLive(p)
  await p.locator('#map button').nth(3).click()
  for(const [fault,expected] of [['invalid','Action unavailable'],['stale','Stale revision']]){
    await p.evaluate(x=>window.fault=x,fault)
    await p.click('#act')
    await wait(p,'#notice',expected)
    assert.deepEqual(await exportLive(p),first)
    await wait(p,'#selected','X3 ·')
  }
  await p.evaluate(()=>window.fault='drop')
  await p.click('#act')
  await p.locator('#notice').filter({hasText:'Response unavailable'}).waitFor({timeout:14000})
  await p.click('#retry')
  await wait(p,'#notice','Already applied at R2 · Current R2')
  const cmds=await p.evaluate(()=>window.commands)
  assert.deepEqual(cmds.at(-1),cmds.at(-2))
  await p.click('#save')
  await wait(p,'#head','R2 · Saved')
  await p.reload()
  await files(p,'reload')
  await wait(p,'#zone','X3')
  const mid=await exportLive(p)
  assert.equal(mid.snapshot.elapsedSeconds,600)
  const q=await page(ctx)
  await files(q,'reload')
  await wait(q,'#zone','X3')
  const step=async(page,x)=>{
    await page.locator('#map button').nth(x).click()
    await page.click('#act')
    await wait(page,'#zone','X'+x)
    await page.click('#save')
  }
  await step(p,6)
  await wait(p,'#head','R3 · Saved')
  await step(q,4)
  await wait(q,'#notice','Save conflict')
  assert.equal((await exportLive(q)).snapshot.x,4)
  await files(q,'reload')
  await wait(q,'#zone','X6')
  await p.evaluate(old=>{window.commands.unshift(old);window.fault='old'},first.commands[0])
  await p.click('#retry')
  await wait(p,'#notice','Already applied at R1 · Current R3')
  await wait(p,'#zone','X6')
  const fresh=await browser.newContext()
  const r=await page(fresh)
  await upload(r,mid)
  await wait(r,'#zone','X3')
  await step(r,6)
  await wait(r,'#head','R3 · Saved')
  assert.equal((await exportLive(r)).snapshot.elapsedSeconds,600)
  await fresh.close()
  await ctx.close()
  console.log('PASS double click, stale and illegal action unchanged, lost reply and exact retry, intermediate reload and portable continuation, competing saves, old result with current view')
}
try{
  await faults()
  for(const v of ['standard','exact'])assert.deepEqual(await route(v,false),await route(v,true))
  assert.deepEqual(errors,[])
  writeFileSync(out+'/routes.json',JSON.stringify(proof,null,2))
}finally{await browser.close();server.httpServer.close()}
