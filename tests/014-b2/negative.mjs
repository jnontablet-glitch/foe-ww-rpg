// Disposable worker inputs only. Exercise the real validators and the unchanged player.
import assert from 'node:assert/strict'
import fs from 'node:fs'
export async function run({browser,url,cases,picks,setup,ready,click,out}){
 for(const [id,fixture,fault] of [
  ['H14-claw','merc','R=structuredClone(R);R.c.pools.mercenary["Big Guns"]=[2268]'],
  ['H14-unmapped','merc','plan.lines.find(l=>l.slot==="weapon").id=999999'],
  ['H27-dart','pair01','delete plan.lines.find(l=>l.slot==="caravan.0").dart']
 ]){
  const x=cases.find(([key])=>key===fixture)[1]
  const p=await browser.newPage()
  p.setDefaultTimeout(6000)
  const messages=[]
  p.on('console',m=>messages.push(m.text()))
  const draws=[...x.evidence.initial.flat().map(i=>i-1),...x.draws]
  await p.route('**/entry.mjs',async route=>{
   const response=await route.fetch()
   const init='let probe=false;const queue='+JSON.stringify(draws)+';const draw=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){if(probe)console.log("redraw");if(queue.length){a[0]=queue.shift();return a}}return draw(a)};'
   let body=await response.text()
   const marker='async function draftView(R, d, book, commit = false) {'
   const inject='if(probe){'+fault+';console.log("fixture")}\n'
   const early=id==='H14-claw'
   const anchor='  const rows = await run("issueEquipment"'
   body=body.replace(marker,marker+'\nprobe=d.choices.name==="Probe";'+(early?inject:''))
   if(!early)body=body.replace(anchor,inject+anchor)
   assert.ok(body.includes(inject))
   await route.fulfill({response,body:init+'\n'+body})
  })
  await p.route('**/setup.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture</title>'}))
  await p.goto(url+'setup.html')
  await p.evaluate(setup,{x,picks:picks(x)})
  const review=async()=>{
   await p.goto(url+'index.html');await click(p,'Resume draft 1');await click(p,'09 Review')
   await p.locator('section details').evaluateAll(ds=>ds.forEach(d=>d.open=true))
   return p.locator('section').innerText()
  }
  const before=await review()
  assert.match(before,/ready for completion/i)
  await p.locator('nav button').first().click();await ready(p)
  await p.locator('section input').first().fill('Probe')
  await click(p,'Review identity')
  const ax=await p.locator('body').ariaSnapshot()
  fs.writeFileSync(out+'/'+id+'.ax.txt',ax)
  assert.match(ax,/Check skill choices, spells, equipment and funds/)
  assert.ok(await p.getByRole('button',{name:'Apply',exact:true}).isDisabled())
  await p.screenshot({path:out+'/'+id+'.png'})
  await click(p,'Discard')
  assert.equal(await review(),before)
  assert.deepEqual(messages,['fixture'])
  console.log('PASS',id,'blocked, no replacement draw, original review identical after discard and reload')
  await p.close()
 }
}
