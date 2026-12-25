// Node 24 from checkout root. Test-only double at the Worker boundary.
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'/tmp/ww12-player'
const examples=JSON.parse(fs.readFileSync('tests/012-c-binding/ui-excerpts.json'))
const [spawn,west,answered]=['spawn','west','answered'].map(n=>{
 const {clock,primary,remainingFeet,usedFeet,canClose,...map}=JSON.parse(fs.readFileSync('sandbox012/test/views/'+n+'.json')).frame
 return map
})
function view(map,revision,time,elapsedSeconds,p='0',q='1'){
 const f=structuredClone(examples[0].frameFields)
 Object.assign(f.clock,{time,elapsedSeconds});f.travel.carry={p,q}
 return {...map,...f,revision,session:spawn.session,rememberedEdges:[]}
}
const a=view(spawn,0,'08:00:00',0),b=view(west,1,'08:00:00',0,'3','5'),c=view(answered,2,'08:10:00',600,'3','5')
const path=(f,...xx)=>xx.map(x=>f.terrain.find(t=>t.x===x&&t.y===16).handle)
const remaining={handle:'e'.repeat(32),feetRequested:10,canCancel:true}
const paused={...c,primary:0,pending:{...remaining,canConfirm:true,reason:'event',path:path(c,8,7,6),deltaSeconds:6,carryAfter:{p:'0',q:'1'}}}
const blocked={...c,primary:0,pending:{...remaining,canConfirm:false,reason:'blocked'}}
const preview=(f,xx,totalFeet,deltaSeconds,carryAfter)=>({result:{path:path(f,...xx),totalFeet,deltaSeconds,carryAfter}})
const approach=preview(a,[5,6,7,8],15,0,b.travel.carry)
const back=preview(c,[8,7,6],10,6,a.travel.carry)
const walked=(frame,feet,deltaSeconds,path)=>({frame,outcome:'committed',deltaSeconds,facts:[{kind:'Moved',feet,path}]})
const talk={frame:c,outcome:'committed',deltaSeconds:600,facts:[{kind:'Answered',fact:c.notebook[0].handle}]}
fs.mkdirSync(dir,{recursive:true})
const server=createServer((req,res)=>{
 const key=req.url.split('/').at(-1)||'index.html'
 if(!['index.html','player.mjs','terminal.css','settlement.mjs','settlement.css'].includes(key))return res.writeHead(404).end()
 res.setHeader('Content-Type',key.endsWith('mjs')?'text/javascript':key.endsWith('css')?'text/css':'text/html')
 res.end(fs.readFileSync('player012c/'+key))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
const p=await browser.newPage()
p.setDefaultTimeout(3000)
const errors=[],report=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
await p.addInitScript(()=>{
 window.queue=[];window.calls=[]
 window.Worker=class{
  postMessage(raw,[port]){
   const q=typeof raw==='string'?JSON.parse(raw):raw
   calls.push(raw)
   if(q.control){port.postMessage({session:window.session});return}
   const line=queue.shift()
   if(q.version!=='ww12.wire.2'||q.op!==line?.[0]||q.session!==window.session)throw Error('Unexpected '+JSON.stringify(q))
   const r=line[1]
   const send=()=>port.postMessage(r===null?null:{version:q.version,outcome:'query',revision:r.frame?.revision??q.expectedRevision,
    facts:[],...(q.requestId?{requestId:q.requestId}:{}),...r})
   if(line[2])window.release=send
   else send()
  }
 }
})
const key=k=>p.keyboard.press(k),txt=s=>p.locator(s).innerText()
const put=(...rows)=>p.evaluate(rows=>queue.push(...rows),rows)
async function load(frame,...rows){
 await p.evaluate(id=>{window.session=id;if(queue.length)throw Error('unused reply')},frame.session)
 await put(['View',{frame}],...rows)
 if(!await p.locator('#panel').isVisible())await p.locator('#files').click()
 await p.getByText('New campaign',{exact:true}).click()
 await p.locator('main:not([hidden])').waitFor()
 await p.waitForFunction(()=>document.activeElement.id==='map')
}
const ground=x=>p.locator('.tile[title$="at '+x+', 16"]').click()
try{
 await p.goto(url)
 async function check(stage,id){
  await p.waitForTimeout(45)
  const problems=await p.evaluate(()=>{
   const bad=[],one=s=>document.querySelector(s),doc=document.documentElement
   if(doc.scrollWidth>innerWidth+1||doc.scrollHeight>innerHeight+1)bad.push('document')
   if(/End round|Move left|undefined|NaN/i.test(document.body.innerText))bad.push('obsolete or missing')
   for(const el of document.querySelectorAll('time,.pace b,.pace span,#pending button,#menu button,#caption')){
    const r=el.getBoundingClientRect()
    if(!r.width)continue
    if(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0||el.scrollWidth>el.clientWidth+1)bad.push(el.textContent)
    if(el.closest('#menu')){
     const box=one('#menu').getBoundingClientRect()
     if(r.bottom>box.bottom+1||r.top<box.top-1)bad.push('menu '+el.textContent)
    }
   }
   for(const el of document.querySelectorAll('.me,.selected')){
    const r=el.getBoundingClientRect(),m=one('#menu').getBoundingClientRect()
    if(r.left<m.right&&r.right>m.left&&r.top<m.bottom&&r.bottom>m.top)bad.push('overlap '+el.title)
   }
   return {bad,h:one('#map').clientHeight,w:one('#map').clientWidth}
  })
  report.push({stage,id,problems:problems.bad,height:problems.h,width:problems.w})
  if(problems.bad.length)console.log(stage,id,problems)
  if(['1360-base','640-base','819-zoom','800-text'].includes(id))await p.screenshot({path:dir+'/'+id+'-'+stage+'.png'})
 }
 for(const [width,height] of [[1360,960],[1280,768],[1024,700],[800,700],[640,700],[819,560]])for(const mode of ['base','zoom','text']){
  const id=width+'-'+mode
  await p.setViewportSize({width,height})
  await p.evaluate(mode=>{
   document.documentElement.style.zoom=mode==='zoom'?'1.25':''
   document.querySelector('#textScale')?.remove()
   if(mode==='text'){
    const css=document.createElement('style');css.id='textScale'
    css.textContent='#menu p{font-size:22.5px!important}#menu h2,#menu button,#caption{font-size:24px!important}#targets button{font-size:21px!important}'
    document.head.append(css)
   }
  },mode)
  await load(a,['Preview',approach],['Walk',walked(b,15,0,approach.result.path)],['Talk',talk],['Preview',back])
  for(let j=0;j<4;j++)await key('ArrowRight')
  await key('Enter');await key('Enter')
  await p.getByRole('button',{name:'Walk 15 ft'}).waitFor()
  assert.match(await txt('.pace'),/15 ft · \+0 s/)
  assert.match(await txt('#menu'),/3\/5/)
  await check('approach',id)
  await key('Enter')
  await p.locator('.pace').getByText('3/5').waitFor()
  await key('ArrowRight');await key('Enter')
  await check('topic',id)
  await key('Enter')
  await p.locator('#panel[open]').waitFor()
  assert.match(await txt('#body'),/red figures/)
  await key('Escape')
  await ground(6)
  await p.getByRole('button',{name:'Walk 10 ft'}).waitFor()
  assert.match(await txt('time'),/08:10:00/)
  assert.match(await txt('.pace'),/10 ft · \+6 s/)
  assert.match(await txt('.pace'),/3\/5/)
  await check('return',id)
  await key('Escape')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'map')
  await load(paused)
  await check('paused',id)
  assert.match(await txt('#pending'),/Confirm walk/)
  await load(blocked)
  await check('blocked',id)
  assert.doesNotMatch(await txt('#pending'),/Confirm walk/)
  assert.match(await txt('#pending'),/Cancel route/)
 }
 fs.writeFileSync(dir+'/layout.json',JSON.stringify(report,null,2))
 assert.equal(report.filter(r=>r.problems.length).length,0)
 console.log(report.length,'layouts',Math.min(...report.map(r=>r.width)),Math.min(...report.map(r=>r.height)))
 assert.deepEqual(errors,[])
 await p.setViewportSize({width:1024,height:700})
 await p.evaluate(()=>{document.documentElement.style.zoom='';document.querySelector('#textScale')?.remove()})
 // Public presentation samples only. Move the marker for each supplied response.
 function at(frame,x){
  const f=structuredClone(frame)
  const [h]=path(f,x)
  const actor=f.actors[0]
  for(const t of f.terrain)if([actor.cell,h].includes(t.handle)){
   t.occupied=t.handle===h;t.enterable=!t.occupied
  }
  actor.cell=h
  return f
 }
 const d=at(view(spawn,1,'08:00:00',0,'4','5'),1),e=at(view(spawn,2,'08:00:06',6),2)
 const first=preview(a,[5,4,3,2,1],20,0,d.travel.carry),next=preview(d,[1,2],5,6,e.travel.carry)
 await load(a,['Preview',first],['Walk',walked(d,20,0,first.result.path)],['Preview',next],['Walk',walked(e,5,6,next.result.path)])
 for(const [x,feet,carry,after] of [[1,20,'4/5','08:00:00'],[2,5,'0/1','08:00:06']]){
  await ground(x)
  const walk=p.getByRole('button',{name:'Walk '+feet+' ft'})
  await walk.waitFor()
  assert.match(await txt('time'),/08:00:00/)
  assert.ok((await txt('#menu')).includes(carry))
  if(x===2){
   assert.match(await txt('.pace'),/4\/5/)
   assert.match(await txt('.pace'),/5 ft · \+6 s/)
   await p.screenshot({path:dir+'/five.png'})
  }
  await walk.click()
  await p.locator('.pace').getByText(carry,{exact:true}).waitFor()
  assert.ok((await txt('time')).endsWith(after))
  assert.equal(await p.evaluate(()=>document.activeElement.id),'map')
 }
 await p.screenshot({path:dir+'/six.png'})
 const after=at(view(answered,3,'08:10:06',606),6)
 await load(c,['Preview',back],['Walk',walked(after,10,6,back.result.path)])
 await ground(6);await p.getByRole('button',{name:'Walk 10 ft'}).click()
 await p.locator('time').getByText(/08:10:06/).waitFor()
 assert.match(await txt('.pace'),/0\/1/)
 await load(paused,['ConfirmRemaining',walked(after,10,6,back.result.path)])
 await p.getByText('Confirm walk').click()
 await p.locator('time').getByText(/08:10:06/).waitFor()
 await load(blocked,['CancelRemaining',{frame:{...c,revision:3},facts:[{kind:'PendingCancelled'}],outcome:'committed',deltaSeconds:0}])
 await p.getByText('Cancel route').click()
 await p.getByText('Remaining walk cancelled.').waitFor()
 assert.match(await txt('time'),/08:10:00/)
 await load(b,['Talk',null],['Talk',{frame:after,outcome:'retry',receipt:{revision:2,deltaSeconds:600,outcome:'committed'}}])
 await key('ArrowRight');await key('Enter');await key('Enter')
 await p.locator('#retry').click()
 await p.getByText('Already saved. Current campaign restored.').waitFor()
 assert.equal(await p.evaluate(()=>calls.at(-1)===calls.at(-2)),true)
 assert.equal(await p.locator('#panel').isVisible(),false)
 assert.match(await txt('time'),/08:10:06/)
 await load(a,['Preview',approach,true])
 const opener=p.locator('#targets button').filter({hasText:'Fair Weight'})
 await opener.click();await p.locator('#center').click()
 assert.equal(await opener.evaluate(el=>el===document.activeElement),true)
 await opener.click();await p.getByText('Preview approach').click()
 await key('Escape');await p.evaluate(()=>release());await p.waitForTimeout(50)
 assert.equal(await p.locator('#menu').isVisible(),false)
 assert.equal(await opener.evaluate(el=>el===document.activeElement),true)
 assert.equal(await p.evaluate(()=>localStorage.getItem('ww12.player.campaigns.1')),null)
 assert.match(await p.evaluate(()=>localStorage.getItem('ww12.player.campaigns.2')),/08:00:00/)
 // Isolated excerpts do not supply entire scenes. Remove live edges on the sample map.
 const probes=[]
 for(const {frameFields:f,trace,rememberedEdgesAtFocus:edges} of examples){
  await load({...a,...f,edges:[],rememberedEdges:edges})
  const result=await p.evaluate(()=>({
   time:document.querySelector('time').textContent,
   slots:[...document.querySelectorAll('.pace b')].map(el=>el.textContent),
   marks:[...document.querySelectorAll('.edge.memory')].map(el=>[el.textContent,el.ariaLabel,el.tabIndex,getComputedStyle(el).pointerEvents])
  }))
  assert.ok(result.time.endsWith(f.clock.time))
  assert.deepEqual(result.slots,['25 ft / 6 s',f.travel.carry.p+'/'+f.travel.carry.q,'Select ground',f.primary?'Ready':'Unavailable'])
  assert.deepEqual(result.marks,edges.map(t=>[t.kind==='door'?(t.state==='closed'?'+':'/'):'',
    'Remembered '+(t.state?t.state+' ':'')+t.kind+' · '+t.direction+' of '+t.near.join(', '),-1,'none']))
  probes.push({trace,revision:f.revision,...result})
 }
 const side={near:[5,16],kind:'door',state:'closed',direction:'N'}
 await load({...a,edges:[],rememberedEdges:[side,{...side,near:[5,15],direction:'S'}]})
 assert.equal(await p.locator('.edge.memory').count(),1)
 await load({...a,edges:[{near:a.actors[0].cell,direction:'N',kind:'wall',passable:false,actions:[]}],rememberedEdges:[side]})
 assert.equal(await p.locator('.edge.memory').count(),0)
 assert.deepEqual(errors,[])
 fs.writeFileSync(dir+'/excerpts.json',JSON.stringify(probes,null,2))
 console.log(probes.length,'excerpts passed. Timing chains, interruptions, retry, focus, stale preview, shelf and duplicate sides passed.')
}finally{await browser.close();server.close()}
