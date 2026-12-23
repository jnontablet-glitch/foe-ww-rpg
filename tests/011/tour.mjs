// Run after building dispatch. RECORD=1 enables real browser video with Playwright ffmpeg.
import {chromium} from 'playwright'
import c from '@sparticuz/chromium'
import {preview} from 'vite'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=process.argv[2]||'dist/tour'
mkdirSync(out,{recursive:true})
const server=await preview({configFile:false,build:{outDir:'dist/dispatch'},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({executablePath:await c.executablePath(),args:['--disable-dev-shm-usage']})
try{
 for(const [width,height] of [[1280,768],[1360,960],[1024,700]]){
  const record=process.env.RECORD && width===1280
  const viewport={width,height}
  const ctx=await browser.newContext({viewport,...(record?{recordVideo:{dir:out,size:viewport}}:{})})
  const p=await ctx.newPage()
  p.setDefaultTimeout(5000)
  const pause=ms=>p.waitForTimeout(record?ms:20)
  const shots=[]
  const click=async s=>{
    await p.hover(s)
    await pause(340)
    await p.click(s)
    await p.waitForFunction(()=>document.querySelector('#game').getAttribute('aria-busy')!=='true')
    await pause(380)
  }
  async function shot(name){
    await p.mouse.move(9,9)
    await pause(460)
    const info=await p.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const target=document.querySelector('#viewport :is(#map,#features) button[aria-pressed=true]')
      const b=target?.getBoundingClientRect()
      const menu=box('#menu'),screen=box('#viewport')
      return {width:document.documentElement.scrollWidth,visible:!b||target.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),
       fit:!b||(menu.right<=screen.right&&menu.left>=screen.left&&menu.top>=screen.top&&menu.bottom<=screen.bottom),
       bottom:box('#notice').bottom, target:target?.getAttribute('aria-label')}
    })
    shots.push([name,info])
    assert(info.visible&&info.fit&&info.width<=width,JSON.stringify([width,name,info]))
    assert(info.bottom<=height,JSON.stringify([width,name,info]))
    await p.screenshot({path:out+'/'+width+'-'+name+'.png'})
  }
  await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/')
  await pause(900)
  await click('#start')
  await shot('01-counter')
  await click('#clerk')
  await click('#scene button')
  await shot('02-offer')
  await click('#act')
  await click('#map button:nth-child(7)')
  await shot('03-route')
  await click('#act')
  await click('#door')
  await shot('04-door')
  await click('#act')
  await shot('05-open')
  await click('#map button:nth-child(13)')
  await click('#act')
  await click('#shelf')
  await click('#scene button:nth-child(2)')
  assert(await p.isHidden('#act'))
  await shot('06-cord')
  await click('#scene button:first-child')
  await shot('07-seal')
  await click('#act')
  await shot('08-held')
  await click('#map button:nth-child(7)')
  await click('#act')
  await click('#map button:first-child')
  await shot('09-return')
  await click('#act')
  await click('#clerk')
  await shot('10-close')
  await click('#act')
  await click('#clerk')
  await shot('11-deliver')
  await click('#act')
  await shot('12-receipt')
  assert.equal(await p.innerText('#caps'),'27 caps')
  await pause(1200)
  await click('#clerk')
  await p.keyboard.press('Escape')
  assert(await p.isHidden('#menu'))
  await click('#clerk')
  await p.mouse.click(66,260)
  assert(await p.isHidden('#menu'))
  console.log('PASS',width,height,JSON.stringify(shots))
  await ctx.close()
 }
}finally{await browser.close();server.httpServer.close()}
