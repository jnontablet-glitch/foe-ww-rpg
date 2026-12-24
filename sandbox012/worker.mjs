import {openStore} from './store.mjs'
import {connect,recover,verifiedExport} from './engine.mjs'
import {loadLocale} from './world.mjs'
import {check,keys,handle} from './codec.mjs'
export function start(pins){
 const ready=Promise.all([openStore(),fetch('./locale.json').then(async r=>{
  check(r.ok);return loadLocale(new Uint8Array(await r.arrayBuffer()))
 })])
 let current,queue=Promise.resolve()
 self.onmessage=({data,ports})=>{
  const port=ports[0]
  if(!port)return
  queue=queue.then(async()=>{
   try{
    const [db,w]=await ready
    if(typeof data==='string'){
     check(current);port.postMessage(await current.send(data));return
    }
    if(data.control==='export'){
     keys(data,['control']);check(current)
     port.postMessage({records:await verifiedExport(w,pins,db,current.session)});return
    }
    current=undefined
    let id
    if(data.control==='create')keys(data,['control'])
    else if(data.control==='load'){
     keys(data,['control','session']);check(handle(data.session));id=data.session
    }else{
     keys(data,['control','session','through']);check(data.control==='recover')
     id=await recover(w,pins,db,data.session,data.through)
    }
    current=await connect(w,pins,db,id)
    port.postMessage({session:current.session})
   }catch{port.postMessage({error:'unavailable'})}
   finally{port.close()}
  })
 }
}
