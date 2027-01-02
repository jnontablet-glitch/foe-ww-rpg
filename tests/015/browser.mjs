import {url,browser,server,assert} from '../013/harness.mjs'
const p=await browser.newPage(),errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(6000)
try{
 await p.goto(url)
 const button=name=>p.getByRole('button',{name,exact:true}).first()
 const click=async name=>{await button(name).click();await p.locator('main:not([aria-busy]) section').waitFor({state:'attached'})}
 await click('Sound')
 const file=p.locator('dialog input[type=file]')
 await file.setInputFiles({name:'bad.zip',mimeType:'application/zip',buffer:Buffer.alloc(200)})
 await p.getByText(/Unable to use/).waitFor()
 if(process.argv[4]){
  await file.setInputFiles(process.argv[4])
  await p.getByText('Ready · local UI pack').waitFor()
  await click('Test sound')
  await p.locator('dialog input[type=checkbox]').first().check()
  await p.locator('dialog input[type=range]').first().fill('23')
  await p.reload()
  await click('Sound')
  assert.ok(await p.locator('dialog input[type=checkbox]').first().isChecked())
  assert.equal(await p.locator('dialog input[type=range]').first().inputValue(),'23')
  await p.getByText('Ready · local UI pack').waitFor()
  await p.locator('dialog input[type=checkbox]').first().uncheck()
  assert.deepEqual(await p.evaluate(async()=>{
   const a=(await import('./transport.mjs')).createAudio()
   await a.ready;a.unlock()
   return [await a.play('item.acquire','apparel','test'),await a.play('item.acquire','apparel','test'),await a.play('absent')]
  }),[true,false,false])
  await click('Remove pack')
  await p.getByText('No local pack').waitFor()
  console.log('PASS local ZIP decode, volume/mute persistence, duplicate receipt, missing cue and removal')
 }
 await click('Done')
 await click('Create character →')
 await p.locator('input').first().fill('River')
 await p.locator('select').first().selectOption('Female')
 await p.locator('input[type=number]').first().fill('24')
 await p.locator('select').last().selectOption('buy')
 await click('Begin character')
 await click('Earth Pony');await click('Next →');await click('Next →');await click('NLR Citizen')
 await click('Background choices')
 for(const [i,label] of ['STR','CHA','Leadership','Leadership','Leadership'].entries()){
  await p.locator('dialog select').nth(i).selectOption({label})
  await p.locator('main:not([aria-busy]) section').waitFor({state:'attached'})
 }
 await click('Confirm')
 await p.locator('nav button').nth(6).click()
 const mag='GP9 Magazine · 10 rounds'
 const group=p.getByLabel('Item category')
 await group.selectOption({label:'Magazines'})
 assert.equal(await p.locator('.lots').last().locator('button').count(),49)
 await click(mag)
 const qty=p.getByRole('spinbutton',{name:'Quantity'})
 await qty.fill('2');await click('Cancel')
 await click(mag);assert.equal(await qty.inputValue(),'1')
 await qty.fill('0');await click('Confirm quantity');assert.ok(await qty.isVisible())
 await qty.fill('2');await click('Confirm quantity')
 const owned=p.locator('.lots').first().getByRole('button').filter({hasText:mag})
 await owned.click();assert.equal(await qty.inputValue(),'2')
 await click('Remove');await owned.waitFor({state:'detached'})
 await group.selectOption({label:'Ammunition'})
 assert.equal(await p.locator('.lots').last().locator('button').count(),237)
 console.log('PASS dynamic choices, cancel, zero rejection, confirm and removal')
 await p.route('**/blank.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
 await p.goto(url+'blank.html')
 const result=await p.evaluate(async()=>{
  const client=await (await import('./transport.mjs')).connect()
  const send=async command=>client.send(command)
  const uid=()=>crypto.randomUUID().replaceAll('-','')
  const {draft,rev}=(await send({op:'Catalog'})).result.drafts[0]
  const {choices}= (await send({op:'Resume',draft})).result
  const change=async(option,quantity)=>send({op:'Propose',draft,rev,edit:{kind:'choices',choices:{...choices,
   picks:[...choices.picks,{field:'buy',slot:'purchase',option,quantity}]}}})
  const bad=await change('a1117.v_22.v1106.fire',1)
  const cost=await change('mag.w1445.n10',8000)
  const ok=await change('mag.w1445.n10',2)
  const cmd={op:'Replace',draft,rev,proposal:ok.result.proposal,requestId:uid()}
  const first=await send(cmd),retry=await send(cmd),stale=await send({...cmd,requestId:uid()})
  const after=await send({op:'Resume',draft})
  return [bad.result.canApply,cost.result.canApply,first.ok,JSON.stringify(first)===JSON.stringify(retry),stale.ok,after.result.rev-rev,after.result.settlement.value.charged]
 })
 assert.deepEqual(result,[false,false,true,true,false,1,38])
 assert.deepEqual(errors,[])
 console.log('PASS worker refusal, idempotent retry, stale quantity and one settlement')
}finally{await browser.close();server.close()}
