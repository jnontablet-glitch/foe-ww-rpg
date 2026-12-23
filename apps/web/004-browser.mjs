// Run from repository root after npm run build. Disposable contexts only.
import { chromium } from 'playwright'
import c from '@sparticuz/chromium'
import { preview } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.env.EVIDENCE_DIR || 'dist/004'
mkdirSync(out,{recursive:true})
const server = await preview({preview:{host:'127.0.0.1', port:0, open:false}})
const url = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
const errors = []
async function exercise(keys, width, height) {
  const p = await browser.newPage({viewport:{width,height},acceptDownloads:true})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const post = Worker.prototype.postMessage
    window.sent = []
    Worker.prototype.postMessage = function(m) {
      window.worker004 = this
      window.sent.push(m)
      return post.call(this,m)
    }
  })
  await p.goto(url)
  const wait = (id,text)=>p.locator('#'+id).filter({hasText:text}).waitFor()
  const click = id=>p.click('#'+id)
  const snap = name=>p.screenshot({path:out+'/'+name+'.png'})
  await wait('notice','Brass Key')
  const canvas = p.locator('#map')
  const cell = async (x,y=0)=>{
    const b=await canvas.boundingBox()
    await p.mouse.click(b.x+(90+x*100)*b.width/880,b.y+(82+y*88)*b.height/328)
  }
  const save = async ()=>{
    const [file]=await Promise.all([p.waitForEvent('download'),click('export')])
    return JSON.parse(readFileSync(await file.path(),'utf8'))
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
    document.querySelector('#act').getBoundingClientRect().bottom<=innerHeight))
  if (!keys) {
    await snap('approach')
    for(let x=0;x<8;x++){
      await cell(x)
      await wait('coords','X '+x+' Y 0')
    }
    await wait('hint','Stride to')
    assert(await p.isDisabled('#act'))
    await cell(3,1)
    await wait('coords','X 7')
    await cell(0,2)
    await wait('selection','lower landing')
    await p.click('#layers button[value="12"]')
    await wait('coords','Z +12 ft')
    assert(await p.isDisabled('#act'))
    assert.doesNotMatch(await canvas.getAttribute('aria-label'),/door|Brass Key|watch/i)
    await snap('landing')
    await click('focus')
    await cell(6)
    const before=await save()
    for(const [op,revision,reason] of [['stride',-1,'Refresh required'],['pick',0,'Not saved']]){
      await p.evaluate(([op,revision])=>{
        document.querySelector('#notice').textContent=''
        window.worker004.postMessage({op,revision,slot:'east'})
      },[op,revision])
      await wait('notice',reason)
      assert.deepEqual(await save(),before)
    }
    console.log('PASS hit testing, landings, unavailable targets, stale and invalid worker requests unchanged')
  } else {
    await canvas.focus()
    await p.keyboard.press('ArrowLeft')
    await wait('coords','X 5')
    await p.keyboard.press('ArrowRight')
  }
  const act = async n=>{
    if(keys) await p.keyboard.press('Enter')
    else await click('act')
    await wait('head','Revision '+n)
  }
  await act(1)
  if(!keys){
    await cell(7)
    const state=()=>p.evaluate(()=>[document.querySelector('#map').toDataURL(),
      document.querySelector('#selection').textContent,document.querySelector('#coords').textContent])
    const original=await state()
    await click('mode')
    await wait('phase','display only')
    assert.deepEqual(await state(),original)
    await snap('combat-preview')
    await click('mode')
    assert.deepEqual(await state(),original)
    console.log('PASS identical map pixels and selection through display preview')
  } else {
    await p.keyboard.press('ArrowLeft')
    await p.keyboard.press('ArrowRight')
  }
  await act(2)
  await wait('log','vs DC 16')
  if(!keys) await snap('lockpick')
  await act(3)
  assert(await p.isDisabled('#act'))
  assert.doesNotMatch(await p.locator('body').innerText(),/depot:watch|hidden contact/i)
  const result=await save()
  const commands=await p.evaluate(()=>window.sent.filter(m=>['stride','pick','finish'].includes(m.op)).slice(-3))
  await p.close()
  console.log('PASS',keys?'keyboard':'pointer',width,height,commands)
  return {result,commands}
}
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN || await c.executablePath(),args:['--disable-dev-shm-usage']})
  console.log('Chromium',browser.version())
  const pointer=await exercise(false,1360,960)
  const keys=await exercise(true,1280,768)
  assert.deepEqual(pointer,keys)
  assert.deepEqual(errors,[])
  console.log('PASS identical commands and exported states including intents, events and RNG. No page errors.')
} finally {
  await browser?.close()
  server.httpServer.close()
}
