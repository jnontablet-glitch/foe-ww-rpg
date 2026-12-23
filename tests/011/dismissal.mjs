// Chromium, real player. No worker mutations. Exercise all close paths on live targets.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import c from '@sparticuz/chromium'
import { preview } from 'vite'
import { readFileSync, mkdirSync } from 'node:fs'
const out=process.argv[2]||'dist/dismissal'
mkdirSync(out,{recursive:true})
const server=await preview({configFile:false,build:{outDir:'dist/dispatch'},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({executablePath:await c.executablePath(),args:['--disable-dev-shm-usage']})
try {
  for(const [width,height] of [[1280,768],[1360,960],[1024,700]]){
    const p=await browser.newPage({viewport:{width,height}})
    p.setDefaultTimeout(6500)
    await p.addInitScript(()=>{
      const post=Worker.prototype.postMessage
      window.count=0
      Worker.prototype.postMessage=function(...args){window.count++;return post.apply(this,args)}
    })
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port)
    const key=k=>p.keyboard.press(k)
    const ready=n=>p.locator('#head').filter({hasText:'R'+n+' ·'}).waitFor()
    async function save(){
      await p.click('#files')
      const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
      return JSON.parse(readFileSync(await d.path(),'utf8'))
    }
    async function probe(name,hot,selector){
      const target=p.locator(selector)
      const snapshot=await save()
      const count=await p.evaluate(()=>window.count)
      for(const mode of ['Escape','keyboard-close','pointer-close']){
        await key(hot)
        await p.locator('#menu').waitFor()
        assert.equal(await target.getAttribute('aria-pressed'),'true')
        if(name==='door'){
          const rect=await p.locator('#menu').boundingBox()
          for(const sel of ['#door','#door .caption']){
            const b=await p.locator(sel).boundingBox()
            assert(rect.x>=b.x+b.width || rect.x+rect.width<=b.x ||
              rect.y>=b.y+b.height || rect.y+rect.height<=b.y,sel+' overlaps menu')
          }
          if(mode==='Escape')await p.screenshot({path:out+'/door-'+width+'.png'})
        }
        if(mode==='pointer-close')await p.click('#dismiss')
        else if(mode==='keyboard-close'){
          for(let i=0;i<17 && !await p.locator('#dismiss').evaluate(b=>document.activeElement===b);i++)await key('Tab')
          assert(await p.locator('#dismiss').evaluate(b=>document.activeElement===b))
          await key('Enter')
        } else await key('Escape')
        assert(await p.isHidden('#menu'))
        assert(await target.evaluate(b=>b.isConnected && document.activeElement===b && !b.disabled))
        if(mode!=='pointer-close')assert(await target.evaluate(b=>b.matches(':focus-visible') && parseFloat(getComputedStyle(b).outlineWidth)>0))
        await key('Tab')
        const next=name==='floor'?'#map button:nth-child(3)':'aside details:first-of-type summary'
        assert(await p.locator(next).evaluate(b=>document.activeElement===b),name+' Tab order')
        assert.equal(await p.evaluate(()=>window.count),count)
      }
      assert.deepEqual(await save(),snapshot)
      console.log('PASS',width,name,'Escape, keyboard close, pointer close, focus and next Tab, no messages, identical export')
    }
    await p.click('#start');await ready(0)
    await probe('clerk','p','#clerk')
    await key('p');await key('a');await ready(1)
    await probe('floor','ArrowRight','#map button:nth-child(2)')
    for(let i=0;i<6;i++)await key('ArrowRight')
    await key('w');await ready(2)
    await probe('door','o','#door')
    await key('o');await key('o');await ready(3)
    for(let i=0;i<6;i++)await key('ArrowRight')
    await key('w');await ready(4)
    await probe('shelf','b','#shelf')
    await key('2');await key('1');await key('Escape')
    assert(await p.locator('#shelf').evaluate(b=>document.activeElement===b))
    await p.close()
  }
}finally{await browser.close();server.httpServer.close()}
