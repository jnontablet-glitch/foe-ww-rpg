import {canon,token,parse,check,Mi} from '../core013/codec.mjs'
const key='ww14.creator.3.intent'
export async function connect(){
 let saved=JSON.parse(sessionStorage.getItem(key)??'null')??{tab:token(),pending:null,source:null}
 const persist=()=>{sessionStorage.setItem(key,canon(saved));check(sessionStorage.getItem(key)===canon(saved))}
 persist()
 let release,worker,busy=false
 await new Promise((ok,no)=>{
  navigator.locks.request('ww14.tab.'+saved.tab,{ifAvailable:true},lock=>{
   if(!lock)return no(Error('conflict'))
   return new Promise(done=>{release=done;ok()})
  }).catch(no)
 })
 function launch(){worker=new Worker(new URL('./entry.mjs',import.meta.url),{type:'module'})}
 launch()
 async function send(command,channel='creator'){
  if(busy)throw Error('pending')
  const raw=canon(channel==='creator'?{version:'ww14.creator.3',command}:command)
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
   check(canon(body)===reply&&body.version===(channel==='creator'?'ww14.creator.3':'ww14.play.1')&&(!body.ok||body.op===command.op))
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
 return {send,recover,close(){worker.terminate();release()}}
}
