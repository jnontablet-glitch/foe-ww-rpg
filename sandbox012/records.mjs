import {bytes,check,canon,parse,digest,handle,token,sized,wire} from './codec.mjs'
import {eligible,resolve,initial,passage} from './reducer.mjs'
import {project} from './frame.mjs'
const limit=64<<20
const weight=(session,k,i,s)=>bytes(canon([session,k,i])).length+bytes(s).length
const encoded=(obj,cap)=>{sized(obj,cap);return canon(obj)}
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)
function header(session,pins,stateHash,chain,generation){
 return canon({session,pins,stateHash,chain,generation,version:'ww12.save.1'})
}
export async function genesis(w,pins,session){
 check(handle(session)&&pins.loadable===true)
 const state=initial(w),raw=encoded(state,4<<20)
 const head=header(session,pins,await digest(raw),await digest(canon([pins,raw])),0)
 return {session,state,pins,head,snap:[],size:weight(session,'genesis',0,raw)+weight(session,'head',0,head),raw}
}
export async function advance(w,base,cmd,requestId,requestHash){
 const {session,state,pins,head,snap}=base
 const before=JSON.parse(head)
 const step=resolve(w,state,cmd),n=step.state.revision
 const raw=encoded(step.state,4<<20)
 const post=await digest(raw)
 const entry={revision:n,requestId,requestHash,cmd,prior:before.chain,before:before.stateHash,after:post,receipt:{revision:n,outcome:step.outcome}}
 const journal=encoded(entry,256<<10)
 const nextHead=header(session,pins,post,await digest(journal),n)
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
 const result={version:wire,requestId,revision:after.state.revision,outcome:after.step.outcome,facts,frame:view.frame}
 sized(result,2<<20)
 return {result,view}
}
export function fits(b){return b.size<=limit&&b.state.revision<=4096}
// Stage each legal exit order using full-width IDs, actual state and record rotation.
export async function reserve(w,b,op){
 const paths=[[]],s=b.state
 if(s.pending)paths[0].push({op:'CancelRemaining'})
 if(eligible(s)){
  paths[0].push({op:'CloseRound'})
  if(s.pending)paths.push([...paths[0]].reverse())
 }else if(op==='Open'){
  const dest=[...w.G.get(s.at)].find(([k,e])=>passage(e,s)&&!w.blocked.has(k)&&w.C.get(k).walkable)
  check(dest);paths[0].push({op:'Walk',path:[s.at,dest[0]]},{op:'CloseRound'})
 }
 let peak=b.size,last=s.revision
 for(const path of paths){
  let cur=b
  for(const cmd of path){
   const old=project(w,cur.state,cur.session)
   const r={version:wire,session:cur.session,actor:old.frame.actor,expectedRevision:cur.state.revision,requestId:token(),op:cmd.op}
   if(cmd.path)r.path=cmd.path.map(k=>old.refs.get(k))
   if(cmd.op==='CancelRemaining')r.pending=old.frame.pending.handle
   sized(r,192<<10)
   const next=await advance(w,cur,cmd,r.requestId,await digest(canon(r)))
   output(w,cur,next,old)
   peak=Math.max(peak,next.size);last=Math.max(last,next.state.revision);cur=next
  }
 }
 return {peak,last,ok:peak<=limit&&last<=4096}
}
// Compare all durable bytes with replay. Never trust a saved world or snapshot as input.
export async function replay(w,pins,session,rows,until=undefined){
 const data=new Map()
 let total=0
 for(const [k,i,raw] of rows){
  check(typeof raw==='string'&&Number.isInteger(i)&&i>=0&&i<=4096&&['genesis','head','snapshot','journal'].includes(k))
  total+=weight(session,k,i,raw);check(total<=limit)
  check(!data.has(k+i));data.set(k+i,raw)
 }
 const head=parse(data.get('head0'),4<<20)
 check(head.version==='ww12.save.1'&&head.session===session&&canon(head.pins)===canon(pins))
 const n=head.generation
 check(Number.isInteger(n)&&n<=4096&&(!until||until<=n))
 const end=until??n
 check(Number.isInteger(end)&&end>=0&&end<=n)
 let b=await genesis(w,pins,session)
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
