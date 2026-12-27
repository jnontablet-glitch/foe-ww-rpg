import {assert,frame,eq,shot,newPage,cell,create,expectPos,btn,browser,server,errors} from './harness.mjs'
try{
 const {p}=await newPage()
 await create(p)
 for(let i=0;i<3;i++)await p.click('#minus')
 for(const [x,y] of [[5,10],[13,10],[21,10]]){
  await cell(p,x,y).click()
  await p.locator('#menu button.primary').click()
  await expectPos(p,x,y)
 }
 async function inspect(){
  const f=await frame(p)
  eq(await p.locator('.memory.edge').count(),f.rememberedEdges.length)
  eq(await p.locator('.memory.tile').count(),f.remembered.length)
  eq(await p.locator('button.memory').count(),0)
  const d=p.locator('.memory[aria-label="Remembered closed door · N of 15, 10"]')
  eq(await d.innerText(),'+')
  eq(await p.locator('.memory[aria-label="Remembered gravel at 9, 16"]').innerText(),'.')
  assert(!(await p.locator('#targets').innerText()).includes('Fair Weight'))
 }
 await inspect();await shot(p,'mid-walk')
 await p.reload();await btn(p,'Resume campaign').click();await expectPos(p,21,10)
 await inspect();eq(errors,[])
 console.log('PASS intermediate observation, inert restored door, terrain beneath hidden actor')
}finally{await browser.close();server.close()}
