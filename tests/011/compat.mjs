// Cross-load actual browser exports on both builds, plus accepted checkpoint traces.
import { chromium } from 'playwright'
import c from '@sparticuz/chromium'
import { preview } from 'vite'
import {cpSync,mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const original=resolve(process.argv[2])
const prior=JSON.parse(readFileSync(original+'/evidence/run/player/results.json','utf8'))
const root='dist/compat011'
mkdirSync(root,{recursive:true})
cpSync(original+'/dispatch',root+'/old',{recursive:true})
cpSync('dist/dispatch',root+'/new',{recursive:true})
const server=await preview({configFile:false,build:{outDir:root},preview:{host:'127.0.0.1',port:0}})
const base='http://127.0.0.1:'+server.httpServer.address().port
const browser=await chromium.launch({executablePath:await c.executablePath(),args:['--disable-dev-shm-usage']})
async function page(ctx,build){
  const p=await ctx.newPage()
  p.setDefaultTimeout(5000)
  await p.goto(base+'/'+build+'/')
  return p
}
async function take(p){
  await p.click('#files')
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
  return JSON.parse(readFileSync(await d.path(),'utf8'))
}
async function restore(p,data){
  await p.click('#files')
  const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#import')])
  await chooser.setFiles({name:'portable.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await p.locator('#head').filter({hasText:'R'+data.snapshot.revision+' · Saved'}).waitFor()
  assert.deepEqual(await take(p),data)
}
try{
 for(const v of ['standard','exact']){
  for(const n of [3,7,8,9]){
    const ctx=await browser.newContext()
    const p=await page(ctx,'new')
    const data=prior.traces[v+'-false'][n]
    await restore(p,data)
    const old=await page(ctx,'old')
    await old.click('#files')
    await old.click('#reload')
    await old.locator('#head').filter({hasText:'R'+n+' · Saved'}).waitFor()
    assert.deepEqual(await take(old),data)
    if(n===7){
      await p.click('#clerk')
      await p.click('#act')
      await p.locator('#head').filter({hasText:'R8 ·'}).waitFor()
      await p.click('#save')
      await p.locator('#head').filter({hasText:'R8 · Saved'}).waitFor()
      const updated=await take(p)
      await old.click('#files')
      await old.click('#reload')
      await old.locator('#head').filter({hasText:'R8 · Saved'}).waitFor()
      assert.deepEqual(await take(old),updated)
      const separate=await browser.newContext()
      const receiver=await page(separate,'old')
      await restore(receiver,updated)
      await receiver.click('#act')
      await receiver.locator('#receipt').filter({hasText:'20 caps'}).waitFor()
      assert.equal((await take(receiver)).snapshot.leaderCaps,27)
      await separate.close()
    }
    await ctx.close()
    console.log('PASS',v,n,'B3 portable to 011, same-origin B3 readback',n===7?'and reverse portable continuation':'')
  }
  const ctx=await browser.newContext()
  const old=await page(ctx,'old')
  await old.selectOption('#variant',v)
  await old.click('#start')
  await old.click('#act')
  await old.locator('#head').filter({hasText:'R1 ·'}).waitFor()
  await old.click('#save')
  await old.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  const current=await page(ctx,'new')
  await current.click('#files')
  await current.click('#reload')
  await current.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  assert.deepEqual(await take(current),await take(old))
  await current.click('#files')
  await current.click('#previous')
  await current.locator('#head').filter({hasText:'R0 · Recovery pending'}).waitFor()
  console.log('PASS',v,'B3-created current and previous opened in 011')
  await ctx.close()
 }
}finally{await browser.close();server.httpServer.close()}
