import {url,browser,server,assert} from '../013/harness.mjs'
import {verify} from './conformance.mjs'
const pick=(field,slot,option,quantity=1)=>({field,slot,option,quantity})
const identity={name:'Grant test',sex:'Female',age:25}
const base=[pick('species','species','s220'),pick('background','background','b457'),pick('free','b457.free0','cha'),pick('penalty','b457.penalty','per'),pick('branch','b457.branch1','skill.sneak'),pick('specialty','b457.specialty','f465')]
const id=()=>crypto.randomUUID().replaceAll('-','')
try{
 for(const [variant,cap] of [['base',75],['debtor',50]]){
  const p=await browser.newPage()
  await p.goto(new URL(url).origin+'/'+variant+'/index.html')
  await p.evaluate(async()=>{window.client=await (await import('./transport.mjs')).connect()})
  const call=async(op,params={},write=false,channel='creator')=>{
   const cmd={op,...params,...(write?{requestId:id()}:{})}
   const r=await p.evaluate(([cmd,k])=>client.send(cmd,k),[cmd,channel])
   if(channel==='creator')verify('Response',r)
   assert.ok(r.ok,op+' '+r.error)
   return r.result
  }
  const {draft}=await call('Begin',{method:'buy',identity},true)
  let rev=0,principal
  for(const amount of new Set([0,cap+5,75,cap])){
   const picks=amount?[...base,pick('buy','debtor','i1293',amount/5)]:base
   const proposed=await call('Propose',{draft,rev,edit:{kind:'choices',choices:{...identity,picks}}})
   const check=view=>{
    const rows=view.budgets.filter(b=>b.key==='debtor.goods')
    assert.equal(rows.length,1)
    for(const [key,n] of Object.entries({available:cap,used:amount,remaining:cap-amount}))
     assert.deepEqual(rows[0][key],{state:'known',value:{numerator:n,denominator:1}})
   }
   check(proposed.after)
   assert.equal(proposed.canApply,amount<=cap)
   if(amount>cap){
    assert.ok(proposed.after.issues.some(i=>i.code==='budget'&&i.slot==='debtor'))
    await call('Discard',{draft,rev,proposal:proposed.proposal})
    continue
   }
   rev=(await call('Replace',{draft,rev,proposal:proposed.proposal},true)).rev
   const preview=await call('Preview',{draft,rev})
   check(preview)
   assert.ok(preview.ready)
   const debt=preview.sheet.obligations.find(v=>v.label==='Debt').detail
   principal??=debt
   assert.equal(debt,principal)
   assert.equal(preview.settlement.value.expired,800)
   assert.equal(preview.sheet.caps.value,10)
   if(amount!==cap)continue
   const f=await call('Complete',{draft,rev,review:preview.review},true)
   const {source}=await call('DecideSave',{completion:f.completion,save:false},true)
   const {selection,sheet}=await call('Select',{source,libraryRev:0})
   const {session}=await call('Start',{selection,libraryRev:0},true)
   const view=await call('View',{session},false,'play')
   assert.deepEqual(view.actors[0].inspection.sheet,sheet)
   assert.deepEqual(sheet,preview.sheet)
   assert.deepEqual(sheet.items.filter(i=>i.origin==='grant').map(i=>i.quantity),[cap/5])
  }
  console.log('PASS Debtor',cap,'empty, limit, over, exact budget, principal, wallet, allowance, issuance and self')
  await p.close()
 }
}finally{await browser.close();server.close()}
