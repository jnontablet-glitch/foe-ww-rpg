import {fs,assert,out,server,url,browser,errors,eq,btn,frame,expectPos,newPage,create} from './harness.mjs'
const {p}=await newPage()
const dir=out,report=[]
async function load(){
 if(!await p.locator('#panel').isVisible())await p.locator('#files').click()
 await create(p)
 await p.waitForFunction(()=>document.activeElement.id==='map')
}
const key=k=>p.keyboard.press(k),txt=s=>p.locator(s).innerText()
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
  await load()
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

  await ground(6); await btn(p,'Walk 10 ft').click(); await expectPos(p,6,16)
  eq((await frame(p)).clock.time,'08:10:06')
  if(id==='640-base')fs.writeFileSync(out+'/public.json',JSON.stringify(await p.evaluate(()=>qaReplies)))
 }
 fs.writeFileSync(out+'/layout.json',JSON.stringify(report))
 assert.equal(report.length,54);assert.deepEqual(report.flatMap(x=>x.problems),[]);assert.deepEqual(errors,[])
 console.log('PASS',report.length,'actual layout states')
}finally{await browser.close();server.close()}
