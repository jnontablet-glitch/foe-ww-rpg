// Isolated browser runner. Random controls affect only single-word draws in the test worker.
// Setup goes through the public transport, then the player resumes via its own connection.
import {url,browser,server,assert} from '../013/harness.mjs'
import fs from 'node:fs'
const out=process.argv[3]
const json=f=>JSON.parse(fs.readFileSync(f))
const data=json('tests/014/WWTRPG-014-A-RULES-Vectors-v0.3.3.json').positive
const c=json('content/014/WWTRPG-014-A-RULES-Catalog-v0.3.3.json')
const bindings=json('content/014/WWTRPG-014-B1-RULES-Addendum-v0.1.json').binding
const keys=(a,v)=>Object.keys(a).find(k=>a[k]===v)
function picks(x){
 const g='b'+x.background,b=c.backgrounds[x.background]
 const picks=[],add=(field,slot,option,quantity=1)=>picks.push({field,slot,option,quantity})
 add('species','species','s'+c.species[x.species].paragraph)
 add('background','background',g)
 let f=0,t=0
 b.boostSlots.forEach((z,i)=>{if(z==='*')add('free',g+'.free'+i,x.free[f++].toLowerCase())})
 for(const z of x.penalties)add('penalty',g+'.penalty',z.toLowerCase())
 b.training.forEach(({oneOf:z},i)=>{if(z.length!==1||['any','education','upbringing'].includes(z[0]))add('branch',g+'.branch'+i,keys(bindings.skillOptions,x.branch[t++]))})
 x.extra.forEach((z,i)=>add('extra','extra.n'+i,keys(bindings.skillOptions,z)))
 for(const n of x.traits)add('traits','traits',keys(bindings.trait,n)??'t'+n)
 for(const z of x.gift)add('gifted','gifted',z.toLowerCase())
 if(x.specialty)add('specialty',x.background===354?'stable-bred':g+'.specialty',keys(bindings.specialty.options,x.specialty)??'f'+x.specialty)
 if(x.gear)add('weapon',g+'.gear','w'+x.gear)
 for(const n of x.spells)add('spells',g+'.learn','s'+n)
 for(const [n,z] of Object.entries(x.options??{})){
  for(const a of [].concat(z))add('parameter','spell.s'+n,Array.isArray(z)?'s'+a:typeof a==='number'?'p'+a:a)
 }
 for(const [n,z] of Object.entries(x.cart))add('buy','purchase','i'+n,z)
 for(const [n,z] of Object.entries(x.goods??{}))add('buy','debtor','i'+n,z)
 if(x.specialty===361)add("parameter","stable-bred.careful-training.skill","skill.leadership")
 return picks
}
async function setup({x,picks}){
 const client=await (await import('./transport.mjs')).connect()
 const cmd=async(op,args,w=true)=>{
  const reply=await client.send({op,...args,...w?{requestId:crypto.randomUUID().replaceAll('-','')}:{}})
  if(!reply.ok)throw Error(op+' '+reply.error)
  return reply.result
 }
 const {name,sex,age,method}=x
 let d=await cmd('Begin',{identity:{name,sex,age},method})
 const commit=async edit=>{
  const {draft,rev}=d
  const p=await cmd('Propose',{draft,rev,edit},false)
  if(!p.canApply)throw Error(JSON.stringify(p.after.issues))
  d=await cmd('Replace',{draft,rev,proposal:p.proposal})
 }
 const choices=picks=>({kind:'choices',choices:{...d.choices,picks}})
 if(method==='buy'){
  await commit(choices(picks.slice(0,1)))
  for(const [ability,delta] of x.evidence.steps)await commit({kind:'point',step:{ability,delta}})
 }else for(const [ability] of x.evidence.rerolls)d=await cmd('Reroll',{draft:d.draft,rev:d.rev,ability})
 await commit(choices(picks))
 if(d.issues.length)throw Error(JSON.stringify(d.issues))
 client.close()
 return d.sheet
}
const ready=p=>p.waitForSelector('main:not([aria-busy]) section',{state:'attached'})
async function click(p,name){
 await ready(p)
 await p.getByRole('button',{name,exact:true}).first().click({timeout:1800})
 await ready(p)
}
const snap=(p,k)=>p.screenshot({path:out+'/'+k+'.png'})
const results={}
async function test(k,x,variant='',extra=null){
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 p.setDefaultTimeout(2400)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 try{
 const root=url+variant
 const draws=[...(x.evidence.initial??[]).flat().map(i=>i-1),...(x.evidence.rerolls??[]).flatMap(r=>r[1].map(i=>i-1)),...x.draws]
 await p.route('**/entry.mjs',async route=>{
  const response=await route.fetch()
  const init='const queue='+JSON.stringify(draws)+';const draw=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1&&queue.length){a[0]=queue.shift();return a}return draw(a)};'
  await route.fulfill({response,body:init+'\n'+await response.text()})
 })
 await p.route('**/setup.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Test setup</title>'}))
 await p.goto(root+'setup.html')
 const s=await p.evaluate(setup,{x,picks:picks(x)})
 await p.goto(root+'index.html')
 await click(p,'Resume draft 1');await click(p,'09 Review')
 await p.locator('section details').evaluateAll(ds=>ds.forEach(d=>d.open=true))
 const body=await p.locator('section').innerText()
 assert.ok(body.includes('READY FOR COMPLETION')||body.includes('Ready for completion'),body.slice(0,130))
 assert.ok(body.includes(s.name))
 for(const f of s.feeds)assert.ok(body.includes(f.label)&&body.includes(f.rounds.current.value+' / '+f.rounds.capacity.value),f.label)
 for(const item of s.items)assert.ok(body.includes('#'+item.ordinal+' '+item.label.replace(/\s+/g,' ')),item.label)
 for(const r of s.scores)assert.ok(body.includes(r.ability+'\n'+r.raw.value)||body.includes(r.ability+' '+r.raw.value),r.ability)
 for(const r of s.ammo)assert.ok(body.includes(r.label))
 assert.ok(!/[a-f0-9]{32}|creditHalfUnits|receiptId|requestId/.test(body))
 const load=s.load.value
 const record={speed:s.rates[0].feet.value,dc:s.dodge.value,limits:[load.soft,load.hard],bulk:load.chargedBulk,items:s.items.length,ammo:s.ammo,feeds:s.feeds.map(f=>[f.label,f.rounds.current.value,f.rounds.capacity.value]),hp:s.hp.capacity.value,sp:s.sp.state,raw:s.scores.map(r=>r.raw.value),clumsy:s.clumsy.value}
 if(extra)await extra(p,record,body)
 else await exercise(k,p,record,body)
 if(['debtBuy','merc','hvp1871','stableStack','dart1433','dual'].includes(k)){
  const anchor=p.locator('section').getByText(k==='stableStack'?'Skills':'Equipment & ammunition',{exact:true}).first()
  await anchor.evaluate(e=>e.scrollIntoView())
  await snap(p,k)
 }
 assert.deepEqual(errors,[])
 results[k]={status:'PASS',...record}
 }catch(e){console.log(k,e.message.slice(0,200));results[k]={status:'FAIL',message:e.message.slice(0,200)}}
 finally{await p.close()}
}
async function move(p,key){
 await p.keyboard.press('Arrow'+key);await ready(p)
}
async function start(p,save=false){
 await click(p,'Complete');await click(p,'Confirm completion')
 await click(p,save?'Save to encyclopedia':'Continue without saving')
 await click(p,'Select as main');await click(p,'Confirm start')
}
async function exercise(k,p,r,body){
 const section=p.locator('section')
 const find=async t=>{if(!(await section.innerText()).includes(t)) console.log(k,(await section.innerText()).slice(0,500),await p.locator(".warn").allTextContents());assert.ok((await section.innerText()).includes(t),t)}
 const step=async i=>{await p.locator('nav button').nth(i).click();await ready(p)}
 const pick=async (i,n)=>{
  await section.locator('fieldset').nth(i).getByRole('button',{name:n,exact:true}).first().click()
  await ready(p)
 }
 if(k.startsWith('pair')){
  const [a,b]=k.slice(4).split('').map(Number)
  assert.equal(r.feeds.length,2)
  assert.equal(r.ammo.length,a===b?1:2)
  assert.equal(r.ammo.reduce((t,x)=>t+x.total,0),10)
 }
 if(k==='dual')assert.equal(r.feeds.length,2)
 if(k==='citizen'){assert.ok(body.includes('Practiced'));assert.ok(body.includes('Gifted'));await step(5);assert.equal(await section.getByRole('button',{name:/Gifted/}).count(),1);await snap(p,'traits')}
 if(k==='stableStack'){
  assert.ok(body.includes('Lore*'))
  await step(4)
  const denied=section.locator('fieldset').nth(1).getByRole('button',{name:'Sorcery',exact:true})
  assert.ok(await denied.isDisabled())
  await pick(0,'Repair')
  assert.ok(await p.locator('.apply').isDisabled())
  assert.equal(await p.evaluate(()=>document.activeElement===document.querySelectorAll('section fieldset')[1]),true)
  await snap(p,'conflict')
  await pick(1,'Sneak');await click(p,'Apply')
  await step(8);assert.ok(await p.getByRole('button',{name:'Complete',exact:true}).isEnabled())
  await section.locator('details').evaluateAll(ds=>ds.forEach(d=>d.open=true))
  r.repair='Upbringing conflict, focus, repair, preview'
 }
 if(k==='doctor'){
  assert.ok(body.includes('Mend Flesh')&&body.includes('680'))
  await step(4);await pick(0,'Conversation')
  assert.ok(!(await p.locator('aside .sheet').last().textContent()).includes('Mend Flesh'))
  await click(p,'Discard');assert.ok((await p.locator('aside').textContent()).includes('Mend Flesh'))
  await pick(0,'Conversation');await click(p,'Apply')
  assert.ok((await p.locator('aside').textContent()).includes('Telekinesis'))
  await step(8)
  await click(p,'Back');await step(8)
  r.repair='Spellcraft removal and restore'
 }
 if(k==='robot'){
  await step(5);await section.getByRole('button',{name:/✓ Gifted/}).click();await ready(p)
  await click(p,'Discard')
  await step(8);assert.ok((await section.textContent()).includes('22'))
 }
 if(k==='debtBuy'){
  assert.ok(body.includes('grant')&&body.includes('purchase'))
  await step(7)
  const first=section.locator('fieldset').first()
  await first.locator('input[type=number]').first().fill('3')
  await first.getByRole('button',{name:'Update',exact:true}).first().click();await ready(p)
  assert.ok(await p.locator('.apply').isDisabled());await snap(p,'debt-limit');await click(p,'Discard')
  await p.reload();await click(p,'Resume draft 1');await step(8)
  await section.locator('details').evaluateAll(ds=>ds.forEach(d=>d.open=true))
  assert.ok((await section.innerText()).includes('purchase'))
  r.repair='Independent grant limit and reload'
 }
 if(k==='haul17'){
  await step(7)
  const group=section.locator('fieldset').filter({hasText:'purchases'}).first()
  await group.locator('input[type=number]').first().fill('17')
  await group.getByRole('button',{name:'Update',exact:true}).first().click();await ready(p)
  assert.ok(await p.locator('.apply').isDisabled());await snap(p,'overload');await click(p,'Discard')
  await step(8);await find('17')
 }
 if(k==='reroll'){
  await step(2);await find('Current roll 3')
  await section.locator('summary').first().click()
  await find('6 + 6 + 6');await find('5 + 4 + 3');await find('1 + 1 + 1')
  await snap(p,'roll-history')
 }
 if(k==='driver'){
  await step(5);await pick(0,'Hoarder');await click(p,'Apply');await step(8)
  assert.ok((await section.textContent()).includes('21 / 28'))
  r.hoarder='21 / 28'
 }
 if(['magicPlus','compound'].includes(k)){
  await step(6)
  r.balances=await p.locator('aside summary').allTextContents()
  r.quotes=await section.locator('.card').allTextContents()
  await snap(p,k+'-spells')
 }
 if(k==='magicPlus'){
  const amount=section.locator('fieldset').filter({hasText:'additional points'})
  await amount.getByRole('button',{name:'8',exact:true}).click()
  await ready(p);assert.ok(await p.locator('.apply').isDisabled())
  r.overrun=await p.locator('.warn').allTextContents();await find('Check skill choices');await click(p,'Discard')
 }
 if(k==='doctor'){
  await start(p)
  for(let i=0;i<3;i++)await move(p,'Left')
  await click(p,'Who runs this crossing?')
  for(let i=0;i<2;i++)await move(p,'Right')
  await find('606 s · carry 0/1')
  r.clock=await section.locator('p').first().innerText()
 }
 if(k==='rounds'){
  await step(7)
  const stock=section.locator('fieldset').filter({hasText:'purchases'}).first()
  const names=await stock.locator('button').allTextContents()
  for(const id of c.food.consumeImmediately)assert.ok(!names.includes(c.items[id].header.replace(/^>\s*/,'').replace(/\s+/g,' ')))
  assert.ok(names.some(s=>s.includes('Travel Rations')))
  await stock.getByRole('button',{name:'9mm',exact:true}).click();await ready(p)
  await section.getByRole('button',{name:/^Elemental .*25$/}).first().click();await ready(p)
  await stock.getByRole('button',{name:'10mm',exact:true}).click();await ready(p)
  await section.getByRole('button',{name:/^Elemental .*25$/}).first().click();await ready(p)
  await find('51');await snap(p,'gun-price')
  await click(p,'Discard')
  await stock.getByRole('button',{name:'12 Gauge',exact:true}).click();await ready(p)
  await section.getByRole('button',{name:/^Elemental .*25%$/}).first().click();await ready(p)
  await find('15/8');await snap(p,'shotgun-price')
  r.price=['51','15/8']
 }
 if(k.startsWith('dart')&&k!=='dart'){
  await p.reload();await click(p,'Resume draft 1');await step(8)
  for(const a of r.ammo)assert.ok((await section.textContent()).includes(a.label))
  assert.equal(r.ammo.length,2)
 }
 if(k==='compound'){
  await step(6)
  const slot=section.locator('fieldset').filter({hasText:'known components'}).first()
  await slot.locator('button[aria-pressed=true]').first().click();await ready(p)
  await find('Choose known components');await click(p,'Discard')
 }
 if(k==='mail'||k==='chem'||k==='veteran'||k==='haul9'||k==='haul14'||k==='enchanter'||k==='flightLoad'){
  await start(p,k==='chem')
  if(k==='mail'){await click(p,'Sheet');assert.ok((await p.locator('aside').textContent()).includes('3 pending'));await p.keyboard.press('Escape');await ready(p);return}
  if(k==='chem'){
   await click(p,'Home');await click(p,'Encyclopedia');await click(p,'Select as main');await click(p,'Confirm start')
  }
  for(let n=0;n<3;n++)await move(p,'Left')
  await click(p,'Who runs this crossing?');await find('Trade Commission')
  await click(p,'Home');await p.reload();await click(p,'Continue campaign →')
  await move(p,'Right');await move(p,'Right')
  r.clock=await section.locator('p').first().innerText()
  assert.ok(r.clock.includes(({veteran:'600 s · carry 5/6',chem:'606 s · carry 2/3',enchanter:'606 s · carry 2/3',flightLoad:'630 s · carry 0/1',haul9:'600 s · carry 5/6',haul14:'606 s · carry 1/4'})[k]),r.clock)
  await click(p,'Sheet')
  assert.ok((await p.locator('aside').innerText()).includes('Leadership'))
  await p.locator('.map .observed').click();await ready(p)
  assert.equal(await p.locator('.sheet').count(),0)
  await snap(p,'observed-'+k)
 }
}

async function variants(){
 const common={name:'Trial',age:25,sex:'Female',species:'Earth Pony',method:'buy',evidence:{steps:[]},draws:[],traits:[],gift:[],cart:{},extra:[],penalties:[],spells:[],free:[],branch:[]}
 const stable={...common,background:354,free:['STR'],branch:['Repair','Sneak','Leadership'],specialty:361,traits:[538,526],cart:{2695:1}}
 for(const variant of ['base','check','price','feed','raw','bonus','load','debtor','threshold','talk','cadence']){
  const x=({feed:{...common,background:384,specialty:390},load:{...common,background:477,draws:[13,42]},threshold:{...common,background:296,free:['STR','CHA'],branch:Array(3).fill('Leadership')},debtor:{...common,background:457,free:['CHA'],penalties:['PER'],branch:['Sneak'],specialty:465,draws:[0]}})[variant]??stable
  await test(variant,x,variant+'/',async(p,r,body)=>{
   switch(variant){
    case 'feed':assert.equal(r.feeds[0][2],11);break
    case 'load':assert.match(body,/Pack Hauler included\s*2/);break
    case 'threshold':assert.match(body,/Leadership · incl. self\s*4/);break
    case 'debtor':assert.match(body,/Debtor goods · 50 caps left/);break
    default:
     assert.match(body,new RegExp('Charged\\s*'+(variant==='price'?51:50)))
     assert.equal(r.limits[1],variant==='bonus'?18:17)
     assert.equal(r.hp,variant==='raw'?6:7)
     assert.match(body,new RegExp('Leadership · incl. self\\s*'+(variant==='check'?6:5)))
   }
   if(['base','talk','cadence'].includes(variant)){
    await start(p);for(let i=0;i<3;i++)await move(p,'Left')
    const after=await p.locator('aside .card').first().innerText()
    const expected=(variant==='talk'?610:600)+' s · carry 1/2 round · interval '+(variant==='cadence'?0:1)
    assert.ok(after.includes(expected),after)
    await snap(p,variant+'-forecast')
    await click(p,'Who runs this crossing?')
    assert.ok((await p.locator('section').innerText()).includes(expected));r.forecast=expected
   }
  })
 }
}

const cases=Object.entries(data).map(([k,v])=>[k,v.input])
const refs=c.pools.caravanKeys
for(const a of [0,1,2,3])for(const b of [0,1,2,3])cases.push(['pair'+a+b,{...data.driver.input,draws:[refs.indexOf(1606),a,refs.indexOf(1606),b]}])
for(const [k,draws,cart] of [['dual',[415,415],{}],['split',[71,71],{1429:1}],['potion',[106,1,13],{1429:1}]])cases.push([k,{...data.driver.input,draws,cart}])
try{
 const jobs=cases.filter(([k])=>!process.env.ONLY||process.env.ONLY.split(',').includes(k))
 if(process.env.VARIANTS)await variants()
 else await Promise.all(Array.from({length:3},async()=>{while(jobs.length)await test(...jobs.shift())}))
}finally{
 fs.writeFileSync(out+'/screens.json',JSON.stringify(results,null,2))
 console.log('Screen records',Object.keys(results).length,'failures',Object.values(results).filter(x=>x.status==='FAIL').length)
 await browser.close();server.close()
}
