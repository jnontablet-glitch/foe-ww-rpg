import {url,browser,server,assert} from '../013/harness.mjs'
const ctx=await browser.newContext(),p=await ctx.newPage()
const key='ww15.creator.5.intent'
const read=(page)=>page.evaluate(k=>sessionStorage.getItem(k),key)
const connect=page=>page.evaluate(async()=>{
 try{window.client=await (await import('./transport.mjs')).connect();return await client.recover()}
 catch(e){return e.message}
})
try{
 await p.goto(url)
 assert.equal(await connect(p),null)
 const owner=await read(p)
 assert.equal(await connect(p),'conflict')
 assert.equal(await read(p),owner)
 const child=async()=>{
  const popup=p.waitForEvent('popup')
  await p.evaluate(()=>{window.open(location.href)})
  const page=await popup
  await page.waitForLoadState()
  assert.equal(await read(page),owner)
  return page
 }
 const delayed=await child(),busy=await child()
 await busy.evaluate(k=>{window.opener=null;sessionStorage.removeItem(k+'.entry')},key)
 assert.equal(await connect(busy),'conflict')
 assert.equal(await read(busy),null)
 assert.equal(await read(p),owner)
 await p.reload()
 assert.equal(await connect(p),null)
 assert.equal(await read(p),owner)
 await p.close()
 assert.equal(await connect(delayed),'conflict')
 assert.equal(await read(delayed),null)
 for(const page of [busy,delayed]){
  assert.equal(await connect(page),null)
  assert.notEqual(JSON.parse(await read(page)).tab,JSON.parse(owner).tab)
 }
 console.log('PASS duplicate local connect, live conflict without opener, original reload, delayed popup after close, fresh retries')
}finally{await browser.close();server.close()}
