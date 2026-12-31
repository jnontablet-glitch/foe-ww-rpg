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
 return d
}
import {verify} from '../014/conformance.mjs'
const examples={}
const eq=assert.deepEqual
const id=()=>crypto.randomUUID().replaceAll('-','')
const amount=(numerator,denominator=1)=>({numerator,denominator})
const expect=(price,n,d=1,h=n*100)=>eq(price,{caps:amount(n,d),exactHundredths:h})
try{
 for(const name of ['escape','tribal','pilot','hvp1871','hvp1877','hvp1883','magicPlus','compound','rounds']){
  const x=data[name].input,p=await browser.newPage()
  const draws=[...(x.evidence.initial??[]).flat().map(v=>v-1),...(x.evidence.rerolls??[]).flatMap(r=>r[1].map(i=>i-1)),...x.draws]
  await p.route('**/entry.mjs',async route=>{
   const response=await route.fetch()
   const init='const qaWords='+JSON.stringify(draws)+';const qaRandom=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1&&qaWords.length?a.fill(qaWords.shift()):qaRandom(a);'
   await route.fulfill({response,body:init+'\n'+await response.text()})
  })
  await p.route('**/setup.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title>'}))
  await p.goto(url+'setup.html')
  const {draft,rev}=await p.evaluate(setup,{x,picks:picks(x)})
  await p.evaluate(async()=>{window.client=await (await import('./transport.mjs')).connect()})
  const send=async(op,fields={},write=false,channel='creator')=>{
   const cmd={op,...fields,...write?{requestId:id()}:{}}
   const r=await p.evaluate(([cmd,k])=>client.send(cmd,k),[cmd,channel])
   if(channel==='creator')verify('Response',r)
   assert.ok(r.ok,op+' '+r.error);return r.result
  }
  const stamp={draft,rev},preview=()=>send('Preview',stamp)
  const v=await preview(),sheet=v.sheet,ex=examples[name]={species:sheet.species,equipmentSlots:sheet.equipmentSlots}
  assert.ok(v.ready)
  eq(sheet.equipmentSlots.value.wing,['Pegasus','Griffon'].includes(x.species))
  const edit=async picks=>{
   const change=await send('Propose',{...stamp,edit:{kind:'choices',choices:{...v.choices,picks}}})
   await send('Discard',{...stamp,proposal:change.proposal})
   return change
  }
  if(name.startsWith('hvp')){
   const [unit,quantity,total]={hvp1871:[6,20,120],hvp1877:[7,5,35],hvp1883:[8,5,40]}[name]
   const row=sheet.items.find(r=>r.projectileQuote.state==='known')
   const q=row.projectileQuote.value
   eq(q.basis,'projectile');eq(q.quantity,quantity);expect(q.unit,unit);expect(q.total,total)
   const cell=sheet.items.find(r=>r.shots.state==='known')
   eq(cell.projectileQuote.state,'inapplicable')
   assert.ok(sheet.ammo.some(a=>a.loaded===quantity&&a.loose===1&&a.total===quantity+1))
   Object.assign(ex,{row,cell,ammo:sheet.ammo})
  }
  if(name==='rounds'){
   const cart=async(labels,variant)=>{
    const items=v.slots.find(s=>s.slot==='purchase').options
    const added=labels.flatMap(label=>{
     const key=items.find(i=>i.label===label).key
     return [{field:'buy',slot:'purchase',option:key,quantity:1},{field:'parameter',slot:key+'.variant',option:'v'+variant,quantity:1}]
    })
    const result=await edit([...v.choices.picks,...added])
    assert.ok(result.canApply)
    return {cartQuotes:result.after.cartQuotes,settlement:result.after.settlement}
   }
   ex.guns=await cart(['9mm','10mm'],1106)
   ex.shotgun=await cart(['12 Gauge'],1113)
   for(const [label,n,h] of [['9mm',101,2525],['10mm',103,2575]]){
    const q=ex.guns.cartQuotes.find(row=>row.label===label).quote.value
    expect(q.unit,n,4,h);eq(q.unit,q.total)
   }
   eq(ex.guns.settlement.value.charged,51)
   expect(ex.shotgun.cartQuotes[0].quote.value.total,15,8,null)
  }
  if(name==='magicPlus'||name==='compound'){
   const balance=w=>w.budgets.find(b=>b.key==='learning')
   ex.learningQuotes=sheet.learningQuotes;ex.budget=balance(v)
   if(name==='magicPlus'){
    eq(ex.budget.used.value,amount(19));eq(ex.budget.available.value,amount(20));eq(ex.budget.remaining.value,amount(1))
    const over=await edit(v.choices.picks.map(t=>t.slot==='spell.s3356'?{...t,option:'p8'}:t))
    assert.ok(!over.canApply&&over.after.issues.some(i=>i.code==='budget'&&i.slot==='b402.learn'))
    ex.over={budget:balance(over.after),issues:over.after.issues}
   }else{
    const cost=w=>w.sheet.learningQuotes.find(t=>t.option==='s3582').cost
    eq(cost(v).value,10)
    const partial=await edit(v.choices.picks.filter(t=>!(t.slot==='spell.s3582'&&t.option==='s2976')))
    eq(cost(partial.after),{state:'pending'})
    assert.ok(partial.after.issues.some(i=>i.slot==='spell.s3582'&&i.code==='required'))
    eq(balance(partial.after).used.state,'pending')
    ex.partial={issues:partial.after.issues,cost:cost(partial.after),budget:balance(partial.after)}
   }
  }
  const review=await preview()
  eq(review.sheet,sheet)
  const {completion}=await send('Complete',{...stamp,review:review.review},true)
  const {source}=await send('DecideSave',{completion,save:false},true)
  const selected=await send('Select',{source,libraryRev:0})
  eq(selected.sheet,sheet)
  const {session}=await send('Start',{selection:selected.selection,libraryRev:0},true)
  await p.reload()
  await p.evaluate(async()=>{window.client=await (await import('./transport.mjs')).connect()})
  const world=await send('View',{session},false,'play')
  eq(world.actors[0].inspection.sheet,sheet)
  for(const actor of world.actors.slice(1))eq(actor.inspection,{audience:'observed'})
  console.log('PASS',name,'worker projection, selection, Start and reopened self')
  await p.close()
 }
 fs.writeFileSync(out+'/examples.json',JSON.stringify(examples,null,2)+'\n')
}finally{await browser.close();server.close()}
