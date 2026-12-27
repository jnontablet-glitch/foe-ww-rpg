// From the clone root, pass absolute static site and output paths.
const {newPage,create,btn,ready,frame,cell,expectPos,browser,server,assert:a}=await import('./harness.mjs')
try{
 const {p}=await newPage()
 await p.route('**/entry.mjs',async r=>{
  const resp=await r.fetch()
  await r.fulfill({response:resp,body:`const tx=IDBDatabase.prototype.transaction
 IDBDatabase.prototype.transaction=function(...args){
 const result=tx.apply(this,args)
 result.addEventListener('complete',()=>console.log('durable '+result.mode))
 return result
 }
 `+await resp.text()})
 })
 const log=[]
 p.on('console',m=>{if(m.text().startsWith('durable '))log.push(m.text())})
 await p.reload()
 await create(p)
 const base=await frame(p)
 const card=async()=>{
  const count=log.length,packets=await p.evaluate(()=>qaPackets.length)
  await p.click('#status');await p.waitForSelector('#inspection[open]')
  await p.keyboard.press('Escape')
  a.equal(log.length,count);a.equal(await p.evaluate(()=>qaPackets.length),packets)
 }
 await card()
 const step=async x=>{
  await cell(p,x,16).click();await btn(p,'Walk 5 ft').click();await expectPos(p,x,16)
 }
 await step(6);const x=await frame(p)
 await card()
 await p.click('#files');await p.locator('details summary').click()
 await p.locator('input[type=number]').fill('0')
 await btn(p,'Recover a separate copy').click();await ready(p);await expectPos(p,5,16)
 a.equal(await p.locator('#inspection[open]').count(),0)
 await card();await step(4);const y=await frame(p)
 a.equal(x.revision,y.revision);a.notEqual(x.session,y.session);a.notEqual(x.actor,y.actor)
 await card()
 await p.click('#files');await p.locator('details summary').click()
 await p.getByLabel('Local campaign key').fill(base.session)
 await btn(p,'Resume by key').click();await ready(p);await expectPos(p,6,16)
 await card()
 a.equal(log.filter(x=>x==='durable readwrite').length,4)
 console.log('PASS opposite equal-revision branches and original restore. Five reader cycles with zero transactions and zero requests.',log.length,'completed transactions including four writes.')
}finally{await browser.close();server.close()}
