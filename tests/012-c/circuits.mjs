import {fs,assert,site,out,server,browser,results,errors,eq,ok,test,btn,click,shot,frame,writes,state,expectPos,ready,newPage,create,pick,cell,assertions} from './harness.mjs'
async function waitMenu(p,text){await p.locator('#menu').filter({hasText:text}).waitFor({state:'visible'})}
const gold=JSON.parse(fs.readFileSync('sandbox012/test/WWTRPG-012-A2-WORLD-Comparison-v0.2.json'))
const loc=JSON.parse(fs.readFileSync(site+'/locale.json'))
for(const name of ['tour','reverse'])for(const talk of [false,true]){
 const {context,p}=await newPage({width:1280,height:768})
 try{
 await test(name+' actual player '+(talk?'with conversations':'movement only'),async()=>{
  await create(p);for(let i=0;i<3;i++)await click(p,'#minus')
  let feet=0,index=0,seen=[]
  const keyboard=name==='reverse'
  for(const leg of gold.routes[name].legs){
   let [x,y]=leg.at(-1)
   if(keyboard){
    await p.locator('#map').focus()
    for(let i=1;i<leg.length;i++){let [a,b]=leg[i-1],[c,d]=leg[i];await p.keyboard.press(c>a?'ArrowRight':c<a?'ArrowLeft':d>b?'ArrowDown':'ArrowUp')}
    await p.keyboard.press('Enter')
   }else await cell(p,x,y).click()
   let cost=5*(leg.length-1);await waitMenu(p,'Walk '+cost+' ft')
   const preview=(await p.evaluate(()=>window.qaReplies.filter(r=>r?.result?.totalFeet!==undefined).at(-1))).result
   eq(preview.totalFeet,cost,'approved leg distance')
   if(keyboard)await p.keyboard.press('Enter');else await btn(p,'Walk '+cost+' ft').click()
   await expectPos(p,x,y);const q=(await writes(p)).at(-1);eq(q.path,preview.path,'submitted exact preview path')
   feet+=cost;index++
   const stop=gold.routes[name].stops.find(s=>s.afterLeg===index)
   if(stop){const person=loc.actors.find(a=>a.id===stop.resident);seen.push([person.name,feet]);const live=(await frame(p)).actors.find(a=>a.name===person.name);ok(live.inReach,'actor reached in physical space')
    if(talk){await pick(p,person.name).click();await btn(p,live.topics[0].question).click();await p.locator('#panel[open]').waitFor();eq(await p.locator('#title').innerText(),person.name,'correct speaker');eq((await frame(p)).notebook.at(-1).text,person.topics[0].answer,'exact personal answer');await btn(p,'Leave').click()}
   }
  }
  eq(feet,480,'full circuit');await expectPos(p,5,16);eq(seen.map(z=>z[1]),name==='tour'?[15,220,310]:[170,260,465],'three stop distances');eq((await frame(p)).notebook.length,talk?3:0,'no auto-talk');eq((await frame(p)).clock.elapsedSeconds,talk?1914:114,'D7 elapsed');eq((await frame(p)).travel.carry,{p:'1',q:'5'},'progress')
  await shot(p,'circuit-'+name+'-'+talk)
  const before=await state(p);await p.reload();await btn(p,'Resume campaign').click();await ready(p);await expectPos(p,5,16);eq(await state(p),before,'restored final state');return {feet,seen,before,after:await state(p)}
 })
 }finally{await context.close()}
}
console.log(JSON.stringify({browser:browser.version(),assertions,errors,results},null,2));fs.writeFileSync(out+'/circuits.json',JSON.stringify({browser:browser.version(),assertions,errors,results},null,2))
await browser.close();server.close()

assert.equal(results.filter(x=>x.status==='PASS').length,4);assert.deepEqual(errors,[])
