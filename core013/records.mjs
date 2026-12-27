
import {bytes,check,canon,parse,digest,handle,token,sized,wire} from './codec.mjs'
import {resolve,initial} from './reducer.mjs'
import {project} from './frame.mjs'
const limit=64<<20
const weight=(session,k,i,s)=>bytes(canon([session,k,i])).length+bytes(s).length
const encoded=(obj,cap)=>{sized(obj,cap);return canon(obj)}
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)
function header(campaign,session,pins,stateHash,chain,generation){
 return canon({campaign,session,pins,stateHash,chain,generation,version:'ww13.save.1'})
}
export async function genesis(w,pins,session,campaign="world.w"+token()){
 check(handle(session)&&canon(pins)===canon(w.service.pins))
 const state=initial(w,campaign),raw=encoded({pins,state},4<<20)
 const head=header(campaign,session,pins,await digest(raw),await digest(canon([pins,raw])),0)
 return {session,state,pins,head,snap:[],size:weight(session,'genesis',0,raw)+weight(session,'head',0,head),raw}
}
export async function advance(w,base,cmd,requestId,requestHash){
 const {session,state,pins,head,snap}=base
 const before=parse(head,4<<20)
 const step=resolve(w,state,cmd),n=step.state.revision
 const raw=encoded(step.state,4<<20)
 const post=await digest(raw)
 const entry={revision:n,requestId,requestHash,cmd,prior:before.chain,before:before.stateHash,after:post,due:step.due,receipt:{revision:n,outcome:step.outcome,deltaSeconds:step.deltaSeconds}}
 const journal=encoded(entry,256<<10)
 const nextHead=header(state.domain.campaign,session,pins,post,await digest(journal),n)
 const records=[...snap,weight(session,'snapshot',n,raw)]
 const size=base.size+weight(session,'journal',n,journal)+records.at(-1)
  +bytes(nextHead).length-bytes(head).length-(records.length>2?records.shift():0)
 return {session,pins,state:step.state,head:nextHead,snap:records,size,raw,journal,entry,step}
}
export function output(w,base,after,old){
 const view=project(w,after.state,after.session)
 const {cmd,requestId}=after.entry
 const facts=after.step.facts.map(x=>{
  if(x.kind==='DoorOpened')return {...x,edge:view.refs.get(cmd.edge)}
  if(x.kind==='Answered')return {...x,fact:view.frame.notebook.at(-1).handle}
  if(x.kind==='Moved'){
   const path=cmd.path??base.state.pending.path
   const portion=path.slice(0,1+x.feet/5)
   check(portion.every(k=>old.refs.has(k)))
   return {...x,path:portion.map(k=>old.refs.get(k))}
  }
  return x
 })
 const result={version:wire,requestId,revision:after.state.revision,outcome:after.step.outcome,facts,deltaSeconds:after.step.deltaSeconds,frame:view.frame}
 sized(result,2<<20)
 return {result,view}
}
export function fits(b){return b.size<=limit&&b.state.revision<=4096}
// Reserve capacity for a free cancellation with full-width request and handles.
export async function reserve(w,b){
 let peak=b.size,last=b.state.revision
 if(b.state.pending){
  const old=project(w,b.state,b.session)
  const r={version:wire,session:b.session,actor:old.frame.actor,expectedRevision:last,requestId:token(),op:'CancelRemaining',pending:old.frame.pending.handle}
  sized(r,192<<10)
  const next=await advance(w,b,{op:r.op},r.requestId,await digest(canon(r)))
  output(w,b,next,old)
  peak=Math.max(peak,next.size);last++
 }
 return {peak,last,ok:peak<=limit&&last<=4096}
}
// Compare all durable bytes with replay. Never trust a saved world or snapshot as input.
export async function replay(w,pins,session,rows,until=undefined){
 const data=new Map()
 let total=0
 for(const tuple of rows){
  check(Array.isArray(tuple)&&tuple.length===3);const [k,i,raw]=tuple
  check(typeof raw==='string'&&Number.isInteger(i)&&i>=0&&i<=4096&&['genesis','head','snapshot','journal'].includes(k))
  total+=weight(session,k,i,raw);check(total<=limit)
  check(!data.has(k+i));data.set(k+i,raw)
 }
 const head=parse(data.get('head0'),4<<20)
 check(head.version==='ww13.save.1'&&head.session===session&&canon(head.pins)===canon(pins))
 const n=head.generation
 check(Number.isInteger(n)&&n>=0&&n<=4096&&(!until||until<=n))
 const end=until??n
 check(Number.isInteger(end)&&end>=0&&end<=n)
 check(typeof head.campaign==="string")
 let b=await genesis(w,pins,session,head.campaign)
 check(data.get('genesis0')===b.raw)
 const receipts=new Map(),save=[['genesis',0,b.raw]]
 for(let i=1;i<=end;i++){
  const raw=data.get('journal'+i),j=parse(raw,256<<10)
  check(handle(j.requestId)&&hash(j.requestHash)&&!receipts.has(j.requestId))
  b=await advance(w,b,j.cmd,j.requestId,j.requestHash)
  check(b.journal===raw&&fits(b))
  receipts.set(j.requestId,b.entry);save.push(['journal',i,raw])
  if(i>end-2){
   if(until===undefined)check(data.get('snapshot'+i)===b.raw)
   save.push(['snapshot',i,b.raw])
  }
 }
 save.push(['head',0,b.head])
 if(until===undefined)check(b.head===data.get('head0')&&save.length===data.size&&total===b.size)
 return {b,receipts,save}
}
