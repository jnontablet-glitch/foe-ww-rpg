import {family} from './codec.mjs'
export async function openStore(){
 const db=await new Promise((ok,no)=>{
  const q=indexedDB.open(family,1)
  q.onupgradeneeded=()=>q.result.createObjectStore('records')
  q.onsuccess=()=>ok(q.result)
  q.onerror=()=>no(q.error)
 })
 function tx(mode,run){
  return new Promise((ok,no)=>{
   const t=db.transaction('records',mode,{durability:'strict'})
   let value
   t.oncomplete=()=>ok(value)
   t.onabort=()=>no(t.error??Error('abort'))
   run(t.objectStore('records'),v=>value=v)
  })
 }
 return {
  head:id=>tx('readonly',(s,set)=>{const q=s.get([id,'head',0]);q.onsuccess=()=>set(q.result)}),
  read:id=>tx('readonly',(s,set)=>{
   const range=IDBKeyRange.bound([id],[id,[]])
   const k=s.getAllKeys(range),v=s.getAll(range)
   v.onsuccess=()=>set(v.result.map((raw,i)=>[k.result[i][1],k.result[i][2],raw]))
  }),
  cas:(id,expected,rows,drop)=>tx('readwrite',(s,set)=>{
   const q=s.get([id,'head',0])
   q.onsuccess=()=>{
    if(q.result!==expected){set(false);return}
    for(const [k,i,v] of rows){
     const key=[id,k,i]
     if(k==='head')s.put(v,key)
     else s.add(v,key)
    }
    if(drop>0)s.delete([id,'snapshot',drop])
    set(true)
   }
  })
 }
}
