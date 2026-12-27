import {canon,digest,wire,check,handle,request,sized,token} from './codec.mjs'
import {decode,project} from './frame.mjs'
import {genesis,advance,output,reserve,replay} from './records.mjs'

export async function connect(w,pins,db,session,campaign){
 let b,view,receipts
 function adopt(data){
  const v=project(w,data.b.state,session)
  sized(v.frame,2<<20)
  b=data.b;receipts=data.receipts;view=v
 }
 async function refresh(){
  const rows=await db.read(session)
  adopt(await replay(w,pins,session,rows))
 }
 if(!session){
  session=token()
  const g=await genesis(w,pins,session,campaign)
  check(await db.cas(session,undefined,[['genesis',0,g.raw],['head',0,g.head]]))
 }else check(handle(session))
 await refresh()
 let quarantined=false
 const rejected=()=>({version:wire,outcome:'rejected',reason:'unavailable',facts:[]})
 async function dispatch(raw){
  let r
  try{r=request(raw,session)}catch{return rejected()}
  const id=r.requestId?{requestId:r.requestId}:{}
  const reply=(outcome,props={})=>({version:wire,outcome,revision:b.state.revision,facts:[],...id,...props})
  const refuse=()=>reply('rejected',{reason:'unavailable'})
  const failure=(reason='storage')=>reply('storageFailure',{reason})
  async function sync(){
   if(quarantined)return false
   if(await db.head(session)!==b.head){
    try{await refresh()}catch{quarantined=true;return false}
   }
   return true
  }
  try{
   if(!await sync())return failure('quarantine')
   if(r.op==='View')return reply('query',{frame:view.frame})
   const hash=r.requestId?await digest(canon(r)):undefined
   function retry(){
    const accepted=receipts.get(r.requestId)
    if(!accepted||accepted.requestHash!==hash)return refuse()
    return reply('retry',{receipt:accepted.receipt,frame:view.frame})
   }
   if(receipts.has(r.requestId))return retry()
   let cmd,next
   try{
    cmd=decode(w,b.state,view,r)
    if(!r.requestId)return reply(cmd.outcome??'query',{result:cmd.result})
    next=await advance(w,b,cmd,r.requestId,hash)
   }catch{return refuse()}
   const {result,view:fresh}=output(w,b,next,view)
   const exit=await reserve(w,next,r.op)
   if(!exit.ok)return failure('capacity')
   const n=next.state.revision
   const rows=[['journal',n,next.journal],['snapshot',n,next.raw],['head',0,next.head]]
   if(!await db.cas(session,b.head,rows,n-2)){
    if(!await sync())return failure('quarantine')
    return retry()
   }
   b=next;view=fresh;receipts.set(r.requestId,b.entry)
   return result
  }catch{return failure()}
 }
 let queue=Promise.resolve()
 return {session,get head(){return b.head},
 inspect(id,revision,handle){
  check(!quarantined&&session===id&&b.state.revision===revision)
  const actor=view.frame.actors.find(a=>a.handle===handle)
  check(actor);return structuredClone(actor.inspection)
 },send(raw){
  const task=queue.then(()=>dispatch(raw));queue=task.catch(()=>{});return task
 }}
}
// Explicit local recovery copies a verified journal prefix to a new namespace key.
export async function recover(w,pins,db,source,through){
 check(handle(source)&&Number.isInteger(through))
 const {save}=await replay(w,pins,source,await db.read(source),through)
 const id=token()
 const head=save.at(-1)
 head[2]=canon({...JSON.parse(head[2]),session:id})
 await replay(w,pins,id,save)
 check(await db.cas(id,undefined,save,undefined,true))
 return id
}
export async function verifiedExport(w,pins,db,id){
 check(handle(id))
 const {save}=await replay(w,pins,id,await db.read(id))
 return save
}
