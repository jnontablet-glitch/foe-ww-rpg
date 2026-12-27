import {openStore} from './store.mjs'
import {connect,recover} from './engine.mjs'
import {loadLocale} from './world.mjs'
import {check,keys,handle} from './codec.mjs'
import {registry} from '../packages/characters013/service.mjs'
import {characterService} from '../packages/characters013/api.mjs'
import {branch} from './exchange.mjs'
export function start(trusted,fixture){
 const ready=(async()=>{
  const service=await registry(trusted)
  const r=await fetch('./locale.json');check(r.ok)
  const w=await loadLocale(new Uint8Array(await r.arrayBuffer()))
  return {w:{...w,service,fixture},db:await openStore(service,fixture?.family),pins:service.pins}
 })()
 let current,queue=Promise.resolve()
 self.onmessage=({data,ports})=>{
  const port=ports[0]
  if(!port)return
  queue=queue.then(async()=>{
   try{
    const {db,w,pins}=await ready
    const send=v=>port.postMessage(v)
    const api=characterService(w,db,()=>current)
    const publish=(name,r)=>{check(r.ok);send({[name]:r.value})}
    if(typeof data==='string'){check(current);return send(await current.send(data))}
    const id=current?.session
    if(fixture&&data.control==='test')return send(await fixture.run(w,db,id,data))
    switch(data.control){
     case 'registryView':keys(data,['control']);return send({revision:await db.revision()})
     case 'install':
      keys(data,['control','bytes','requestId','expectedRevision'])
      return publish('receipt',await api.install(data.bytes,data))
     case 'exportDefinitions':
      keys(data,['control','roots'])
      return publish('bytes',await api.exportBundle({kind:'definitions',roots:data.roots}))
     case 'export':{
      keys(data,['control']);check(id)
      const {selection}=await branch(w,db,id)
      return publish('bytes',await api.exportBundle(selection))
     }
    }
    current=undefined
    let session
    if(data.control==='create')keys(data,['control'])
    else if(data.control==='load'){
     keys(data,['control','session']);check(handle(data.session));session=data.session
    }else{
     keys(data,['control','session','through']);check(data.control==='recover')
     session=await recover(w,pins,db,data.session,data.through)
    }
    current=await connect(w,pins,db,session)
    send({session:current.session})
   }catch{port.postMessage({error:'unavailable'})}
   finally{port.close()}
  })
 }
}
