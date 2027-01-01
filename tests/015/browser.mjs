import {url,browser,server,assert} from '../013/harness.mjs'
const p=await browser.newPage(),errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(6000)
try{
 await p.goto(url)
 const button=name=>p.getByRole('button',{name,exact:true}).first()
 const click=async name=>{await button(name).click();await p.locator('main:not([aria-busy]) section').waitFor({state:'attached'})}
 await click('Interface sounds')
 const file=p.locator('dialog input[type=file]')
 await file.setInputFiles({name:'bad.zip',mimeType:'application/zip',buffer:Buffer.alloc(200)})
 await p.getByText(/Cannot use/).waitFor()
 if(process.argv[4]){
  await file.setInputFiles(process.argv[4])
  await p.getByText('8 local cues').waitFor()
  await click('Test cue')
  await p.locator('dialog input[type=checkbox]').check()
  await p.locator('dialog input[type=range]').fill('23')
  await p.reload()
  await click('Interface sounds')
  assert.ok(await p.locator('dialog input[type=checkbox]').isChecked())
  assert.equal(await p.locator('dialog input[type=range]').inputValue(),'23')
  await p.getByText('8 local cues').waitFor()
  await p.locator('dialog input[type=checkbox]').uncheck()
  assert.deepEqual(await p.evaluate(async()=>{
   const a=(await import('./transport.mjs')).createAudio()
   await a.ready;a.unlock()
   return [await a.play('add','test','ammo'),await a.play('add','test','ammo'),await a.play('absent')]
  }),[true,false,false])
  await click('Remove pack')
  await p.getByText('0 local cues').waitFor()
  console.log('PASS local ZIP decode, volume/mute persistence, duplicate receipt, missing cue and removal')
 }
 await click('Close')
 await click('Create character →')
 await p.locator('input').first().fill('River')
 await p.locator('select').first().selectOption('Female')
 await p.locator('input[type=number]').first().fill('24')
 await p.locator('select').last().selectOption('buy')
 await click('Begin character')
 await click('Earth Pony');await click('Next →');await click('Next →');await click('NLR Citizen')
 await click('STR')
 await p.getByRole('button',{name:'CHA',exact:true}).nth(1).click()
 await click('Next →')
 for(let n=0;n<3;n++)await click('Leadership')
 await p.locator('nav button').nth(7).click()
 const mag='GP9 Magazine · 10 rounds'
 await click(mag)
 const qty=p.getByRole('spinbutton',{name:'Quantity'})
 await qty.fill('2');await click('Cancel')
 await click(mag);assert.equal(await qty.inputValue(),'1')
 await qty.fill('0');await click('Confirm quantity');assert.ok(await qty.isVisible())
 await qty.fill('2');await click('Confirm quantity')
 await button('✓ '+mag).waitFor()
 await click('✓ '+mag);assert.equal(await qty.inputValue(),'2')
 await click('Remove');await button(mag).waitFor()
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
