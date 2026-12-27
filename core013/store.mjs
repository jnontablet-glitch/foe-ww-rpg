import {family,check,parse,canon,max} from './codec.mjs'
import {equal} from '../packages/characters013/service.mjs'
export async function openStore(service,name=family){
 const db=await new Promise((ok,no)=>{
  const q=indexedDB.open(name,1)
  q.onupgradeneeded=()=>{for(const k of ['records','registry'])q.result.createObjectStore(k)}
  q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
 })
 const range=id=>IDBKeyRange.bound([id],[id,[]])
 function tx(mode,run){
  return new Promise((ok,no)=>{
   const t=db.transaction(['records','registry'],mode,{durability:'strict'})
   let value
   t.oncomplete=()=>ok(value);t.onabort=()=>no(t.error??Error('abort'))
   const guard=fn=>{try{fn()}catch{t.abort()}}
   const get=(s,k,fn)=>{const q=s.get(k);q.onsuccess=()=>guard(()=>fn(q.result))}
   guard(()=>run(t.objectStore('records'),t.objectStore('registry'),x=>value=x,get))
  })
 }
 // One atomic registry record contains only the narrow allowlisted editions.
 function validate(old){
  check(old&&Number.isSafeInteger(old.revision)&&old.revision>=0&&old.revision<=max)
  if(old.entries.length)service.validateEntries(old.entries)
  return old
 }
 // The index stores canonical edition bytes. Verify each physical edition too.
 function verify(reg,old,get){
  validate(old)
  for(const entry of old.entries)get(reg,entry.ref.slice(0,2),v=>check(v===canon(entry.definition)))
  return old
 }
 const empty={revision:0,entries:[]}
 const sort=(a,b)=>a.ref[0]<b.ref[0]?-1:1
 function merge(reg,old,entries,changed){
  const all=new Map(old.entries.map(e=>[e.ref[0],e]))
  for(const e of entries){
   if(!all.has(e.ref[0]))reg.add(canon(e.definition),e.ref.slice(0,2))
   all.set(e.ref[0],e)
  }
  const next={revision:old.revision+Number(changed||all.size!==old.entries.length),entries:[...all.values()].sort(sort)}
  check(next.revision<=max)
  if(next.revision!==old.revision)reg.put(next,'index')
  return next.revision
 }
 function putRows(s,id,rows){
  for(const [kind,i,raw] of rows){
   const k=[id,kind,i]
   if(kind==='head')s.put(raw,k);else s.add(raw,k)
  }
 }
 return {
  close:()=>db.close(),
  revision:()=>tx('readonly',(s,r,set,get)=>get(r,'index',x=>set(verify(r,x??empty,get).revision))),
  head:id=>tx('readonly',(s,r,set,get)=>get(s,[id,'head',0],set)),
  read:id=>tx('readonly',(s,r,set,get)=>{
   get(r,'index',x=>check(equal(verify(r,x,get).entries,service.entries)))
   const k=s.getAllKeys(range(id),4101),v=s.getAll(range(id),4101)
   v.onsuccess=()=>set(v.result.map((raw,i)=>[k.result[i][1],k.result[i][2],raw]))
  }),
  cas:(id,expected,rows,drop,recovery=false)=>tx('readwrite',(s,r,set,get)=>{
   get(s,[id,'head',0],prior=>{
    if(prior!==expected){set(false);return}
    get(r,'index',index=>{
     const old=verify(r,index??empty,get)
     if(expected!==undefined)check(equal(old.entries,service.entries))
     else{
      const campaign=parse(rows.find(x=>x[0]==='head')[2],4<<20).campaign
      if(!recovery)r.add(id,['campaign',campaign])
      merge(r,old,service.entries,false)
     }
     putRows(s,id,rows)
     if(drop>0)s.delete([id,'snapshot',drop])
     set(true)
    })
   })
  }),
  install:(pkg,requestId,expectedRevision,requestHash,digest)=>tx('readwrite',(s,r,set,get)=>{
   const key=['install',requestId]
   get(r,key,previous=>{
    if(previous){check(previous.requestHash===requestHash);set(previous.receipt);return}
    get(r,'index',index=>{
     const old=verify(r,index??empty,get);check(old.revision===expectedRevision)
     function commit(create){
      const revision=merge(r,old,pkg.entries,create)
      if(create){r.add(pkg.session,['campaign',pkg.campaign]);putRows(s,pkg.session,pkg.rows)}
      const receipt={revision,digest};r.add({requestHash,receipt},key);set(receipt)
     }
     if(pkg.kind==='definitions')return commit(false)
     get(r,['campaign',pkg.campaign],occupant=>get(s,[pkg.session,'head',0],head=>{
      if(!occupant&&!head)return commit(true)
      check(occupant&&head===pkg.rows.at(-1)[2])
      const q=s.count(range(pkg.session))
      q.onsuccess=()=>{if(q.result!==pkg.rows.length){s.transaction.abort();return}
       for(const [kind,i,raw] of pkg.rows)get(s,[pkg.session,kind,i],v=>check(v===raw))
       commit(false)
      }
     }))
    })
   })
  })
 }
}
