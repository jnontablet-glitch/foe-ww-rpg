// From checkout root: node tests/013/ui/browser.mjs /path/to/site /tmp/reader-results
// No response injection here. Uses the worker served by the chosen site.
import {fs,assert,site,out,server,browser,errors,btn,shot,frame,expectPos,ready,newPage,create,pick,cell} from '../../012-c/harness.mjs'
const {p}=await newPage()
const key=k=>p.keyboard.press(k)
const card=p.locator('#inspection')
const log=[]
const mode=fs.existsSync(site+'/TEST-ONLY')?'C worker with test bridge':'external integration target'
const snapshot=()=>p.evaluate(()=>({
 packets:qaPackets.length,replies:qaReplies.length,storage:JSON.stringify(localStorage),
 log:document.querySelector('#log').innerText,scroll:document.querySelector('#log').scrollTop,
 layer:document.querySelector('#layer').innerHTML,caption:document.querySelector('#caption').textContent,
 hud:document.querySelector('#hud').textContent,clock:document.querySelector('#clock').textContent
}))
async function inspect(button,actor,label,how='escape',capture=false){
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
 const before=await snapshot()
 assert.deepEqual(actor.inspection,{audience:actor.controlled?'self':'observed'})
 if(how==='keyboard')await key('Enter')
 else await button.click()
 await card.waitFor()
 const ax=await card.ariaSnapshot()
 const text=await card.innerText()
 assert.equal(await p.locator('#inspection-name').innerText(),actor.name)
 assert.ok(ax.includes(actor.name))
 assert.doesNotMatch(text+ax,/\b[0-9a-f]{32}\b|Copper Gauge|caps|relationship|inventory|health|loot|wallet|\bHP\b|\bSP\b/i)
 if(actor.controlled)assert.ok(text.includes(before.clock))
 else{
  assert.ok(text.includes(actor.description))
  assert.ok(text.includes(actor.inReach?'In reach':'Out of reach'))
 }
 const box=await card.evaluate(d=>{
  const r=d.getBoundingClientRect(),b=d.querySelector('button').getBoundingClientRect()
  window.oldReader=[...d.querySelectorAll('*')]
  return {width:Math.round(r.width),height:Math.round(r.height),fits:r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1&&b.bottom<=r.bottom&&b.right<=r.right&&d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollHeight<=innerHeight+1}
 })
 assert.ok(box.fits,label)
 if(capture){await shot(p,label);fs.writeFileSync(out+'/'+label+'.txt',ax)}
 await key('Tab')
 assert.equal(await p.evaluate(()=>document.activeElement.tagName),'SECTION')
 await key('Shift+Tab')
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Close')
 if(how==='outside')await p.mouse.click(4,4)
 else if(how==='close')await card.locator('button').click()
 else await key('Escape')
 await card.waitFor({state:'hidden'})
 assert.ok(await button.evaluate(el=>el===document.activeElement),'focus '+label)
 assert.ok(await p.evaluate(()=>oldReader.every(el=>!el.isConnected&&!el.textContent)&&!document.querySelector('#inspection').childElementCount))
 const after=await snapshot()
 for(const k of Object.keys(before))assert.ok(before[k]===after[k],label+' changed '+k)
 log.push({label,...box,requests:after.packets-before.packets})
}
try{
 await create(p)
 const initial=await frame(p)
 const me=f=>f.actors.find(a=>a.controlled)
 const npc=f=>f.actors.find(a=>!a.controlled)
 const status=p.locator('#status'), info=p.locator('#menu .look')
 const rail=pick(p,'Fair Weight')
 for(const [width,height] of [[1360,960],[1280,768],[1024,700],[800,700],[640,700],[819,560]])for(const scale of ['base','zoom','text']){
  await p.setViewportSize({width,height})
  await p.evaluate(scale=>{
   document.documentElement.style.zoom=scale==='zoom'?'1.25':''
   document.querySelector('#textScale')?.remove()
   if(scale==='text'){
    const s=document.createElement('style');s.id='textScale'
    s.textContent='#inspection section,#inspection button,#menu button,#menu h2,#caption{font-size:24px!important}#inspection h2{font-size:31.5px}#menu p{font-size:22.5px!important}#targets button{font-size:21px!important}'
    document.head.append(s)
   }
  },scale)
  const id=width+'-'+scale,save=['640-base','819-zoom','800-text'].includes(id)
  await inspect(status,me(initial),id+'-self','close',save)
  await rail.click()
  assert.equal(await info.getAttribute('aria-label'),'Inspect Fair Weight')
  await inspect(info,npc(initial),id+'-distant','outside',save)
  await key('Escape')
  assert.ok(await rail.evaluate(b=>b===document.activeElement))
 }
 await p.setViewportSize({width:1024,height:700})
 await p.evaluate(()=>{document.documentElement.style.zoom='';document.querySelector('#textScale')?.remove()})
 await p.locator('#center').click();await key('Enter')
 await inspect(p.locator('#menu .primary'),me(initial),'self-keyboard','keyboard')
 await key('Escape')
 for(let i=0;i<4;i++)await key('ArrowRight')
 await key('Enter');await key('Tab')
 assert.ok(await info.evaluate(b=>b===document.activeElement))
 await inspect(info,npc(initial),'actor-keyboard','keyboard')
 await btn(p,'Preview approach').click()
 await btn(p,'Walk 15 ft').click();await expectPos(p,8,16)
 await inspect(status,me(await frame(p)),'after-walk','escape',true)
 for(let i=0;i<2;i++){
  await rail.click()
  const person=npc(await frame(p))
  assert.ok(person.inReach)
  await inspect(info,person,'in-reach-'+i,'close',i===0)
  await btn(p,person.topics[0].question).click()
  await btn(p,'Leave').click()
 }
 await rail.click()
 const spent=await frame(p)
 assert.equal(spent.clock.time,'08:20:00')
 assert.equal(spent.actors[1].topics,undefined)
 await inspect(info,npc(spent),'spent-topics','keyboard',true)
 await key('Escape')
 await status.click()
 await p.reload()
 await btn(p,'Resume campaign').click();await ready(p)
 assert.equal(await card.isVisible(),false)
 assert.equal((await frame(p)).clock.time,spent.clock.time)
 await inspect(status,me(await frame(p)),'reloaded')
 // A fresh campaign keeps the old notebook and handles out of the new reader.
 await p.locator('#files').click();await create(p)
 await rail.click()
 await p.evaluate(()=>{window.formerLook=document.querySelector('#menu .look')})
 await key('Escape')
 const walk=async (direction,y)=>{
  await p.locator('#center').click()
  for(let i=0;i<6;i++)await key(direction)
  await key('Enter');await btn(p,'Walk 30 ft').click();await expectPos(p,5,y)
 }
 await walk('ArrowUp',10)
 assert.equal(await rail.count(),0)
 assert.ok((await frame(p)).remembered.length>0)
 await p.evaluate(()=>formerLook.click())
 assert.equal(await card.isVisible(),false)
 await walk('ArrowDown',16)
 await rail.click()
 await inspect(info,npc(await frame(p)),'returned-to-sight')
 await key('Escape')
 assert.deepEqual(errors,[])
 assert.ok(await p.evaluate(()=>qaPackets.filter(x=>typeof x==='string').every(x=>JSON.parse(x).version==='ww13.wire.1')))
 console.log('PASS',log.length,'read-only interactions, zero requests.',mode)
}finally{
 fs.writeFileSync(out+'/inspection.json',JSON.stringify({mode,log,errors},null,2))
 await browser.close();server.close()
}
