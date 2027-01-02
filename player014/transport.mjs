import {canon,token,parse,check,Mi} from '../core013/codec.mjs'
const key='ww15.creator.5.intent'
// Keep same-document double connects separate from competing tabs.
let active=false
export async function connect(){
 if(active)throw Error('conflict')
 active=true
 try{return await acquire()}catch(e){active=false;throw e}
}
async function acquire(){
 let saved=JSON.parse(sessionStorage.getItem(key)??'null')??{tab:token(),pending:null,source:null}
 const persist=()=>{sessionStorage.setItem(key,canon(saved));check(sessionStorage.getItem(key)===canon(saved))}
 // The opener's sessionStorage is copied even if the child loads only
 // after the opener closes. Its navigation history is independent.
 const ownerKey=key+'.entry'
 const nav=globalThis.navigation
 const previous=sessionStorage.getItem(ownerKey)
 function detach(){
  sessionStorage.removeItem(key)
  sessionStorage.removeItem(ownerKey)
  throw Error('conflict')
 }
 if(previous&&nav?.currentEntry&&!nav.entries().some(e=>e.key===previous))detach()
 persist()
 let release,worker,busy=false
 await new Promise((ok,no)=>{
  navigator.locks.request('ww15.tab.'+saved.tab,{ifAvailable:true},lock=>{
   if(!lock)detach()
   return new Promise(done=>{release=done;ok()})
  }).catch(no)
 })
 function launch(){worker=new Worker(new URL('./entry.mjs',import.meta.url),{type:'module'})}
 try{
  if(nav?.currentEntry)sessionStorage.setItem(ownerKey,nav.currentEntry.key)
  launch()
 }catch(e){release();throw e}
 async function send(command,channel='creator'){
  if(busy)throw Error('pending')
  const raw=canon(channel==='creator'?{version:'ww15.creator.1',command}:command)
  if(saved.pending&&(saved.pending.raw!==raw||saved.pending.channel!==channel))throw Error('pending')
  busy=true
  try{
   if(command.requestId){
    const previous=saved.pending
    saved.pending={raw,channel}
    try{persist()}catch(e){saved.pending=previous;throw e}
   }
   const reply=await new Promise((ok,no)=>{
    const {port1,port2}=new MessageChannel()
    function fail(){clearTimeout(alarm);port1.close();worker.terminate();launch();no(Error('unavailable'))}
    const alarm=setTimeout(fail,15000)
    worker.onerror=fail
    port1.onmessage=e=>{clearTimeout(alarm);worker.onerror=null;port1.close();ok(e.data)}
    worker.postMessage({raw,channel,tab:saved.tab},[port2])
   })
   const body=parse(reply,2*Mi)
   check(canon(body)===reply&&body.version===(channel==='creator'?'ww15.creator.1':'ww15.play.1')&&(!body.ok||body.op===command.op))
   if(command.requestId&&body.error!=='storage'){
    if(body.ok){
     if(command.op==='Complete')saved.source={complete:raw}
     if(command.op==='DecideSave')saved.source=command.save?null:{...saved.source,decision:raw,completion:command.completion}
     if(command.op==='Release'||command.op==='Start'&&saved.selection===command.selection)saved.source=null
    }
    if(body.error==='unavailable'&&[saved.source?.complete,saved.source?.decision].includes(raw))saved.source=null
    saved.pending=null;persist()
   }
   if(body.ok&&command.op==='Select'){
    saved.selection=command.source.kind==='session'?body.result.selection:null
    persist()
   }
   if(body.ok&&channel==='creator'){
    for(const v of [body.result,body.result.before,body.result.after]){
     if(!v?.slots)continue
     check(v.rules===releaseTable.release)
     for(const slot of v.slots){
      if(slot.slot==='purchase')slot.options=structuredClone(releaseTable.stock)
      if(slot.field==='spells')for(const option of slot.options)Object.assign(option,structuredClone(releaseTable.spells[option.key]))
     }
    }
   }
   return body
  }finally{busy=false}
 }
 async function recover(){
  if(saved.pending){
   const {channel,raw}=saved.pending
   return send(channel==='creator'?JSON.parse(raw).command:JSON.parse(raw),channel)
  }
  if(saved.source)return send(JSON.parse(saved.source.decision??saved.source.complete).command)
  return null
 }
 function terrain(x,y,base){
  return new Promise((ok,no)=>{
   const {port1,port2}=new MessageChannel()
   const timer=setTimeout(()=>{port1.close();no(Error('stale'))},5000)
   port1.onmessage=e=>{
    clearTimeout(timer);port1.close()
    try{
     const page=parse(e.data,128*1024)
     check(page.base===base)
     ok(page)
    }catch(e){no(e)}
   }
   worker.postMessage({channel:'terrain',tab:saved.tab,raw:canon({x,y,base})},[port2])
  })
 }
 return {send,recover,terrain,close(){if(!release)return;worker.terminate();release();release=null;active=false}}
}

export {applyPage} from '../core014/atlas.mjs'
export {id as cellId} from '../core014/exploration.mjs'
import {createMusic} from './media.mjs'
globalThis.wwMusic??=createMusic(mediaBank)
export {createAudio} from './sound.mjs'
