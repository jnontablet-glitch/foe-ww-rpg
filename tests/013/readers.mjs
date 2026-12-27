import {server,url,browser,errors,eq,btn,frame,packets,ops,expectPos,newPage,create,pick,cell} from './harness.mjs'
try{
 for(const [width,height] of [[1360,960],[1280,768],[1024,700],[800,700],[640,700],[819,560]]){
  const {context,p}=await newPage({width,height})
  await create(p)
  for(const actor of ['Fair Weight','Scale plate']){
   const opener=pick(p,actor)
   for(const how of ['Escape','Dismiss','outside']){
    await opener.click()
    await p.locator('#menu').waitFor()
    const before=await packets(p)
    if(how==='Escape')await p.keyboard.press('Escape')
    if(how==='Dismiss')await btn(p,'Dismiss').click()
    if(how==='outside')await cell(p,6,16).click()
    await p.locator('#menu').waitFor({state:'hidden'})
    eq(await packets(p),before)
    eq(await opener.evaluate(e=>e===document.activeElement),true)
    await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab')
    eq(await opener.evaluate(e=>e===document.activeElement),true)
   }
  }
  const before=await ops(p)
  await cell(p,6,16).click();await btn(p,'Walk 5 ft').waitFor()
  eq((await ops(p)).slice(before.length).map(x=>x.op),['Preview'])
  await btn(p,'Walk 5 ft').click();await expectPos(p,6,16)
  const session=(await frame(p)).session
  await p.reload()
  await p.locator('a[href="./c/index.html"]').click()
  await create(p)
  const cSession=(await frame(p)).session
  await cell(p,6,16).click();await btn(p,'Walk 5 ft').click();await expectPos(p,6,16)
  await p.reload();await btn(p,'Resume campaign').click();await expectPos(p,6,16)
  eq((await frame(p)).session,cSession)
  await p.goto(url)
  await p.locator('a[href="./c/b2/index.html"]').click()
  await create(p)
  const old=(await frame(p)).session
  await cell(p,6,16).click();await btn(p,'Walk 5 ft').click();await expectPos(p,6,16)
  eq((await frame(p)).remainingFeet,2995)
  await p.click('#closeRound');await btn(p,'End round +10 min').click()
  await p.waitForFunction(()=>document.querySelector('#closeRound').disabled)
  eq((await frame(p)).clock.elapsedSeconds,600)
  await p.goto(url)
  await p.locator('a[href="./c/last-dispatch/index.html"]').click()
  await p.click('#start');await p.click('#clerk');await p.click('#act')
  await p.locator('#head').filter({hasText:'R1 · Unsaved'}).waitFor()
  await p.click('#save');await p.locator('#head').filter({hasText:'R1 · Saved'}).waitFor()
  await p.goto(url)
  await btn(p,'Resume campaign').click();await expectPos(p,6,16)
  const f=await frame(p);eq(f.session,session);eq(f.travel.carry,{p:'1',q:'5'});eq(f.clock.elapsedSeconds,0)
  eq(await p.evaluate(async old=>{
    const w=new Worker('./entry.mjs',{type:'module'})
    const mc=new MessageChannel()
    const r=await new Promise(resolve=>{mc.port1.onmessage=e=>resolve(e.data);w.postMessage({control:'load',session:old},[mc.port2])})
    w.terminate();return r
  },old),{error:'unavailable'})
  await p.goto(url+'c/b2/index.html')
  await btn(p,'Resume campaign').click();await expectPos(p,6,16)
  eq((await frame(p)).session,old);eq((await frame(p)).clock.elapsedSeconds,600)
  console.log('PASS focus, dismissal, second click, B2, Last Dispatch, isolated C reload',width,height)
  await context.close()
 }
 eq(errors,[])
}finally{await browser.close();server.close()}
