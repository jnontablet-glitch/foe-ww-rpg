import {canon,bytes,check,handle,keys,token,Mi} from '../core013/codec.mjs'
import {hash,fail,encode} from './store.mjs'
import {place,frame,transition} from './site.mjs'
import {draftView,inWorld} from '../packages/characters014/draft.mjs'
import {definition,bindDomain,verifySeedItems,verifyWorldItems} from '../packages/characters014/definition.mjs'
import {randomIndex} from '../packages/characters014/gear.mjs'
const equal=(a,b)=>check(canon(a)===canon(b))
export async function reserve(tx,kind){
 for(let attempt=0;attempt<8;attempt++){
  const id=token()
  if(await tx.get('reservations',id)===undefined){
   await tx.add('reservations',id,{kind})
   return id
  }
 }
 fail('conflict')
}
export async function freeze(R,d,book,creation){
 const result=await draftView(R,d,book)
 check(result.ready&&handle(creation))
 const recipe={schema:'ww15.recipe.2',forfeited:result.view.skillPool.remaining,release:R.id,creation,choices:result.view.choices,activeDraws:result.calc.active}
 const proof={recipe,receipt:await hash(book),trace:await hash(result.calc.calls)}
 const starter=await definition(R,d,result.calc,creation,recipe)
 await verifySeedItems(starter,result.calc.rows)
 const stored={schema:'ww15.entry.1',definition:starter,proof,book,ref:[starter.key,1,await hash(starter)]}
 encode(stored)
 return {stored,...result}
}
export async function restore(R,tx,stored){
 const {book,proof}=stored
 const draft={release:R.id,choices:proof.recipe.choices,draft:book.draft,rev:(await tx.get("reservations",proof.recipe.creation)).rev}
 const h=proof.recipe.creation
 check((await tx.get('reservations',h))?.kind==='creation')
 const rebuilt=await freeze(R,draft,book,h)
 equal(rebuilt.stored,stored)
 equal(await tx.get('reservations',h),{kind:'creation',digest:await hash(stored),rev:draft.rev})
 return rebuilt
}
const stamp=(rev,chain,state)=>({rev,chain,state})
const sessionKey=(session,kind,index=0)=>[session,kind,index]
const rowSize=(s,k,i,v)=>bytes(canon(sessionKey(s,k,i))).length+bytes(encode(v,4*Mi)).length
async function genesis(R,session,stored,calc,campaign,holder,withdrawal){
 const binding=place(R,calc,campaign,holder)
 const {hooks}=calc.plan
 if(hooks.chem){
  check(withdrawal?.index===0||withdrawal?.index===1)
  equal(withdrawal,{chem:hooks.chem,index:withdrawal.index,active:withdrawal.index===0})
 }else check(withdrawal===null)
 const initial=await bindDomain(R,stored,campaign)
 verifyWorldItems(R,stored,campaign,initial)
 equal(initial.bindings,binding.bindings)
 const draw=withdrawal?{scope:await hash([R.id,campaign,holder,stored.ref,withdrawal.chem,'genesis']),set:await hash(['active','inactive']),count:2,index:withdrawal.index,choice:withdrawal.active?'active':'inactive'}:null
 const genesis={schema:'ww15.genesis.1',session,initial,starter:stored,locale:initial.pins.locale,mail:hooks.mail?{region:2,...hooks.mail}:null,withdrawal:draw?{draw,active:withdrawal.active}:null}
 return {schema:'ww15.save.1',release:R.id,session,genesis,binding}
}
export async function start(R,tx,source,intent){
 const {session,campaign}=intent,holder=R.site.main.slot
 for(const [key,kind] of [[session,'session'],[campaign,'campaign']]){
  check((await tx.get('reservations',key))?.kind==='pending')
  await tx.put('reservations',key,{kind})
 }
 const chem=source.calc.plan.hooks.chem
 if(chem)await inWorld(R,source,true)
 const index=chem?intent.index:null
 const root=await genesis(R,session,source.stored,source.calc,campaign,holder,chem?{chem,index,active:index===0}:null)
 const chain=await hash(root),head=stamp(0,chain,root.binding.initial)
 await tx.add('sessions',sessionKey(session,'genesis'),root)
 await tx.add('sessions',sessionKey(session,'head'),head)
 await tx.add('reservations','head.'+session,{root:chain,chain,rev:0})
 return {session,revision:0}
}
async function replay(R,tx,session,through){
 const get=(name,i)=>tx.get('sessions',sessionKey(session,name,i))
 const seal=await tx.get('reservations','head.'+session)
 if(!seal)fail('unavailable')
 const root=await get('genesis')
 let chain=await hash(root)
 check(chain===seal.root&&root.session===session&&root.release===R.id)
 const source=await restore(R,tx,root.genesis.starter)
 const {campaign,holder}=root.binding
 equal(root,await genesis(R,session,source.stored,source.calc,campaign,holder,root.genesis.withdrawal?{index:root.genesis.withdrawal.draw.index,active:root.genesis.withdrawal.active,chem:source.calc.plan.hooks.chem}:null))
 const current=await inWorld(R,source,root.genesis.withdrawal?.active)
 source.view.sheet=current.sheet
 source.calc.summary=current.summary
 let head=stamp(0,chain,root.binding.initial)
 const count=through??seal.rev
 check(Number.isInteger(count)&&count>=0&&count<=seal.rev&&seal.rev<=4096)
 let size=rowSize(session,'genesis',0,root)
 const seen=new Map(),journal=[]
 for(let i=1;i<=count;i++){
  const row=await get('journal',i)
  keys(row,['id','previous','cmd','revision','after'])
  check(handle(row.id)&&!seen.has(row.id)&&row.revision===i&&row.previous===chain)
  const state=transition(R,head.state,row.cmd,root.binding,source.calc)
  check(row.after===await hash(state))
  chain=await hash(row)
  head=stamp(i,chain,state)
  if(through===undefined&&i%32===0&&i>count-count%32-64)equal(head,await get('snapshot',i))
  size+=rowSize(session,'journal',i,row)
  seen.set(row.id,row);journal.push(row)
 }
 if(through===undefined){
  equal(head,await get('head'))
  check(chain===seal.chain)
 }
 return {source,root,head,seen,size,journal,seal}
}
export async function append(tx,session,context,id,cmd,state){
 const {head,seal}=context,revision=head.rev+1
 if(revision>4096)fail('limit')
 const row={id,cmd,revision,previous:head.chain,after:await hash(state)}
 const next=stamp(revision,await hash(row),state)
 context.size+=rowSize(session,'journal',revision,row)
 if(context.size+3*rowSize(session,'head',0,next)>64*Mi)fail('capacity')
 await tx.add('sessions',sessionKey(session,'journal',revision),row)
 if(revision%32===0){
  await tx.add('sessions',sessionKey(session,'snapshot',revision),next)
  if(revision>64)await tx.put('sessions',sessionKey(session,'snapshot',revision-64),undefined)
 }
 await tx.put('sessions',sessionKey(session,'head'),next)
 await tx.put('reservations','head.'+session,{root:seal.root,rev:revision,chain:next.chain})
 context.head=next
}
// One worker-local campaign. Never use a cache for a recovery prefix.
// The witness also covers the two retained snapshots and creation reservation.
let recent
async function current(R,tx,session){
 if(recent?.R===R&&recent.session===session&&await tx.matches(recent.rows))
  return {...recent.context}
 recent=undefined
 const context=await replay(R,tx,session)
 rememberSession(R,tx,session,context)
 return context
}
function rememberSession(R,tx,session,context){
 recent=undefined
 if(!tx.witness||context.size>4*Mi)return
 const rows=new Map()
 function add(name,key){
  const [id,row]=tx.witness(name,key)
  rows.set(id,row)
 }
 add('reservations','head.'+session)
 add('reservations',context.root.genesis.starter.proof.recipe.creation)
 const sessionRow=(kind,i)=>add('sessions',sessionKey(session,kind,i))
 sessionRow('genesis');sessionRow('head')
 const rev=context.head.rev
 for(let i=1;i<=rev;i++)sessionRow('journal',i)
 for(let i=rev-rev%32;i>0&&i>rev-rev%32-64;i-=32)sessionRow('snapshot',i)
 recent={R,session,rows,context:{...context}}
}
export async function game(R,tx,command,previous){
 const {session,op}=command
 check(handle(session))
 if(op==='Recover'){
  keys(command,['session','op','through','requestId'])
  check(handle(command.requestId))
  const old=await replay(R,tx,session,command.through)
  const fork=await reserve(tx,'session')
  const root={...old.root,session:fork,genesis:{...old.root.genesis,session:fork}},chain=await hash(root)
  const next={seal:{root:chain},head:stamp(0,chain,root.binding.initial),size:rowSize(fork,'genesis',0,root)}
  await tx.add('sessions',sessionKey(fork,'genesis'),root)
  await tx.add('sessions',sessionKey(fork,'head'),next.head)
  await tx.add('reservations','head.'+fork,{root:chain,rev:0,chain})
  for(const row of old.journal){
   const state=transition(R,next.head.state,row.cmd,root.binding,old.source.calc)
   await append(tx,fork,next,row.id,row.cmd,state)
  }
  return {result:{session:fork,revision:next.head.rev}}
 }
 const ctx=await current(R,tx,session)
 if(op==='Act'){
  keys(command,['session','op','revision','handle','requestId'])
  check(handle(command.handle)&&handle(command.requestId))
  if(previous?.session!==session||previous.revision!==command.revision||ctx.head.rev!==command.revision)fail('stale')
  if(ctx.seen.has(command.requestId))fail('conflict')
  const cmd=previous.actions.get(command.handle)
  if(!cmd)fail('stale')
  const state=transition(R,ctx.head.state,cmd,ctx.root.binding,ctx.source.calc)
  await append(tx,session,ctx,command.requestId,cmd,state)
  // Publish a separate context. Aborted writes cannot pass the byte check.
  const row=await tx.get('sessions',sessionKey(session,'journal',ctx.head.rev))
  ctx.seen=new Map(ctx.seen).set(row.id,row)
  ctx.journal=[...ctx.journal,row]
  ctx.seal={root:ctx.seal.root,rev:ctx.head.rev,chain:ctx.head.chain}
  rememberSession(R,tx,session,ctx)
  return {result:{revision:ctx.head.rev}}
 }
 const windowed=op==='View'&&Object.hasOwn(command,'base')
 check(op==='View');keys(command,windowed?['session','op','base']:['session','op'])
 if(windowed)check(command.base===null||handle(command.base))
 const f=frame(R,ctx.head.state,ctx.head.rev,session,ctx.source.calc,ctx.source.view.sheet,windowed)
 return {result:f.view,frame:f}
}
