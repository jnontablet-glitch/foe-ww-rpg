set -eu
f=tests/player014/route-review.mjs
test ! -e "$f"
trap 'rm -f "$f"' EXIT
sed '/^const results=/,$d; s/ return d.sheet$/ return d/' tests/player014/screens.mjs > "$f"
cat >> "$f" <<'JS'
try{
 for(const k of ['doctor','haul9','haul14','water']){
  const p=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
  const x=k==='water'?{...data.debtBuy.input,cart:{1265:1,1268:1}}:data[k].input
  const words=[...(x.evidence.initial??[]).flat().map(i=>i-1),...(x.evidence.rerolls??[]).flatMap(r=>r[1].map(i=>i-1)),...x.draws]
  await p.route('**/entry.mjs',async r=>{
   const response=await r.fetch()
   const init='const q='+JSON.stringify(words)+';const rand=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1&&q.length){a[0]=q.shift();return a}return rand(a)};'
   await r.fulfill({response,body:init+'\n'+await response.text()})
  })
  await p.route('**/setup.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Setup</title>'}))
  await p.goto(url+'setup.html')
  const d=await p.evaluate(setup,{x,picks:picks(x)})
  await p.goto(url+'index.html');await click(p,'Resume draft 1');await click(p,'09 Review')
  if(k==='water'){
   assert.equal(d.settlement.value.charged,85)
   const stock=d.sheet.items.filter(i=>/Dirty|Clean/.test(i.label))
   assert.equal(stock.filter(i=>i.origin==='purchase').length,2)
   assert.equal(stock.filter(i=>i.origin==='grant').length,1)
   await p.locator('section details').evaluateAll(ds=>ds.forEach(e=>e.open=true))
   const body=await p.locator('section').innerText()
   for(const t of ['Dirty (1 day)','Clean (1 day)'])assert.ok(body.includes(t))
   console.log('PASS both water choices in review, 85 charged, separate grant',stock.map(i=>[i.label,i.origin]))
   await p.close();continue
  }
  const speed={doctor:25,haul9:30,haul14:20}[k]
  assert.equal(d.sheet.rates[0].feet.value,speed)
  await click(p,'Complete');await click(p,'Confirm completion');await click(p,'Continue without saving');await click(p,'Select as main');await click(p,'Confirm start')
  await p.evaluate(()=>{window.gaps=0;new MutationObserver(()=>{if(!document.querySelector('.map .self'))gaps++}).observe(document.querySelector('main'),{childList:true,subtree:true})})
  for(let i=1;i<=10;i++){
   const pos=i%2?'8, 6':'12, 5'
   await p.locator('.map button[title$=" at '+pos+'"]').tap();await ready(p)
   if(i===1)await snap(p,k+'-preview')
   await click(p,'Walk 25 ft')
   const line=await p.locator('section p').first().innerText()
   const [,sec,n,q]=line.match(/(\d+) s · carry (\d+)\/(\d+)/).map(Number)
   assert.equal(sec,6*Math.floor(i*25/speed))
   assert.equal((sec/6*q+n)*speed,25*i*q)
   assert.ok((await p.locator('footer').innerText()).includes('Action '+i))
  }
  assert.equal(await p.evaluate(()=>gaps),0)
  await snap(p,k+'-250')
  const last=await p.locator('section p').first().innerText()
  await p.reload();await click(p,'Continue campaign →')
  assert.equal(await p.locator('section p').first().innerText(),last)
  console.log('PASS',k,d.sheet.load.value.chargedBulk,last,'after 250 ft, reload, zero gaps')
  await p.close()
 }
}finally{await browser.close();server.close()}
JS
node "$f" "$@"
