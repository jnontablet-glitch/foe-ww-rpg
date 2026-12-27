// Worker-local capability. The caller supplies the live session accessor, never a page object.
import {check} from '../../core013/codec.mjs'
import {install,exportBundle} from '../../core013/exchange.mjs'
import {equal} from './service.mjs'
const failure=e=>({ok:false,error:e.message==='limit'?'limit':'unavailable'})
const result=f=>{try{return {ok:true,value:f()}}catch(e){return failure(e)}}
const asyncResult=async f=>{try{return {ok:true,value:await f()}}catch(e){return failure(e)}}
export function characterService(w,db,active){
 const s=w.service
 return Object.freeze({
  resolve:ref=>result(()=>s.resolve(ref)),
  stage:(campaign,pins,slots,bindings,main)=>result(()=>{
   check(equal(pins,s.pins))
   const d=s.stage(campaign)
   check(equal(d.bindings,bindings)&&equal(d.main,main))
   check(equal(slots,d.actors.map(({id,definition,placement})=>({slot:id[1],definition,placement}))))
   s.validate(d,w);return d
  }),
  bind:(d,alias)=>result(()=>{s.validate(d,w);return s.bind(d,alias).id}),
  derive:(d,id)=>result(()=>{s.validate(d,w);return s.derive(d,id)}),
  inspect:(session,revision,handle)=>result(()=>active().inspect(session,revision,handle)),
  exportBundle:selection=>asyncResult(async()=>{
   const current=active()
   if(selection.kind==='campaign'){
    check(current.session===selection.session&&current.head===await db.head(current.session))
   }else await db.revision()
   const bytes=await exportBundle(w,db,current?.session,selection)
   if(selection.kind==='campaign')check(current.head===await db.head(current.session))
   return bytes
  }),
  install:(bytes,{requestId,expectedRevision})=>asyncResult(()=>install(w,db,{bytes,requestId,expectedRevision}))
 })
}
