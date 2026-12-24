import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'
import {preview} from 'vite'
import {cpSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='../dist/isolated12'
cpSync('../dist/dispatch',base+'/legacy',{recursive:true})
cpSync('dist',base+'/sandbox',{recursive:true,filter:x=>!x.endsWith('results')})
const server=await preview({configFile:false,build:{outDir:base},preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+server.httpServer.address().port
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:['--disable-dev-shm-usage']})
async function exportLive(p){
 await p.click('#files')
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
 return JSON.parse(readFileSync(await d.path(),'utf8'))
}
try{
 for(const variant of ['standard','exact']){
  const ctx=await browser.newContext()
  ctx.setDefaultTimeout(8000)
  const p=await ctx.newPage()
  await p.goto(url+'/legacy/')
  await p.selectOption('#variant',variant);await p.click('#start')
  await p.click('#clerk');await p.click('#act')
  await p.locator('#head').filter({hasText:'R1 · Unsaved'}).waitFor()
  const prior=await exportLive(p)
  const sandbox=await ctx.newPage()
  await sandbox.goto(url+'/sandbox/')
  const result=await sandbox.evaluate(async()=>{
   const {Client}=await import('./client.mjs')
   const c=new Client()
   const {frame:f}=await c.open({control:'create'})
   return (await c.send({version:'ww12.wire.1',op:'Walk',path:[5,6].map(x=>f.terrain.find(t=>t.x===x&&t.y===16).handle),actor:f.actor,session:c.session,expectedRevision:0,requestId:'1'.repeat(32)})).revision
  })
  assert.equal(result,1)
  assert.deepEqual(await exportLive(p),prior)
  const other=await ctx.newPage()
  await other.goto(url+'/legacy/');await other.click('#files');await other.click('#reload')
  await other.locator('#head').filter({hasText:'R0 · Saved'}).waitFor()
  await p.click('#save')
  await p.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  await other.click('#files');await other.click('#reload')
  await other.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  assert.deepEqual(await exportLive(other),prior)
  await other.click('#files');await other.click('#previous')
  await other.locator('#head').filter({hasText:'R0 · Recovery pending'}).waitFor()
  console.log('PASS same origin, dirty export unchanged, manual save and previous',variant)
  await ctx.close()
 }
}finally{await browser.close();server.httpServer.close()}
