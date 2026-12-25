// Exercise real controls, preserving the DOM reference rather than matching a replacement by text.
import assert from 'node:assert/strict'
export async function track(page){
 await page.addInitScript(()=>{
  const post=Worker.prototype.postMessage
  window.messageCount=0
  Worker.prototype.postMessage=function(...args){
   window.messageCount++
   return post.apply(this,args)
  }
 })
}
export async function dismissal(p,label){
 const row=p.locator('#targets button').filter({hasText:label}).first()
 const key=k=>p.keyboard.press(k)
 const menu=p.locator('#menu')
 const count=()=>p.evaluate(()=>window.messageCount)
 const saved=await row.elementHandle()
 const focused=()=>saved.evaluate(el=>el.isConnected&&!el.disabled&&document.activeElement===el)
 for(const method of ['escape','cross','rail','blank','tile','glyph','list']){
  if(method==='escape'||method==='rail'){await row.focus();await key('Enter')}
  else await row.click()
  await menu.waitFor()
  const n=await count()
  switch(method){
   case 'escape':await key('Escape');break
   case 'cross':await p.getByRole('button',{name:'Dismiss'}).click();break
   case 'rail':await p.locator('#notes').click();break
   case 'list':await p.locator('#targets button').filter({hasNotText:label}).first().click();break
   case 'blank':case 'glyph':case 'tile':{
    const point=await p.evaluate(method=>{
     const layer=document.querySelector('#layer')
     const box=layer.getBoundingClientRect()
     if(method==='blank'){
      for(let x=box.left+10;x<box.right;x+=20)for(let y=box.top+10;y<box.bottom;y+=20)
       if(document.elementFromPoint(x,y)===layer)return [x,y]
     }
     const sel=method==='glyph'?'.item,.person,.me,.door':'.tile:not(.solid,.item,.me,.person,.memory)'
     for(const el of layer.querySelectorAll(sel)){
      if(el.classList.contains('selected'))continue
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      if(document.elementFromPoint(x,y)===el)return [x,y]
     }
    },method)
    assert(point,method+' must have a visible target')
    await p.mouse.click(...point)
   }
  }
  assert(await focused(),label+' focus after '+method)
  assert(!(await menu.isVisible())&&!(await p.locator('#panel').isVisible()))
  assert.equal(await count(),n,'outside click must send no query or write')
  await key('Tab')
  assert(await saved.evaluate(e=>document.activeElement===(e.nextElementSibling||document.querySelector('#notes'))))
  await key('Shift+Tab')
  assert(await focused())
 }
 console.log('PASS opener, seven dismissals, no outgoing message, next/previous Tab',label,p.viewportSize().width)
}
export async function floor(p){
 const tile=p.locator('.tile[title$="at 6, 16"]')
 const n=()=>p.evaluate(()=>window.messageCount)
 await p.locator('#targets button').first().click()
 const initial=await n()
 await tile.click()
 assert.equal(await n(),initial)
 await tile.click()
 await p.locator('#menu .primary').waitFor()
 assert.equal(await n(),initial+1)
 assert.equal(await p.locator('#menu .primary').innerText(),'Walk 5 ft')
 await p.locator('.me').click()
 assert.equal(await n(),initial+1)
 assert(await p.evaluate(()=>document.activeElement.id==='map'&&document.querySelector('#menu').hidden))
 await p.locator('#targets button').first().click()
 await p.locator('#menu .primary').click()
 await p.getByText('Walk 15 ft',{exact:true}).waitFor()
 await p.keyboard.press('Escape')
 assert(await p.evaluate(()=>document.activeElement===document.querySelector('#targets button')))
 await p.locator('#center').click()
 console.log('PASS deliberate second click, map cursor, nested preview opener',p.viewportSize().width)
}
