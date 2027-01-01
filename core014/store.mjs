import {bytes,canon,parse,digest,Mi,limit,check} from '../core013/codec.mjs'
export const hash=value=>digest(canon(value))
export function fail(error){throw Error(error)}
const stores=['metadata','drafts','evidence','completions','entries','listings','reservations','receipts','intents','sessions']
const names={drafts:2*Mi,evidence:2*Mi,entries:2*Mi,completions:2*Mi,receipts:2*Mi+4096,sessions:4*Mi}
const cap=(name,key)=>name==='sessions'&&key[1]==='journal'?256*1024:names[name]??192*1024
const size=(key,value)=>bytes(canon(key)).length+bytes(value).length
const open=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('ww15-creator-v2',1)
 req.onupgradeneeded=()=>{for(const name of stores)req.result.createObjectStore(name)}
 req.onerror=req.onblocked=()=>reject(Error('storage'))
 req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result)}
})
const request=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(Error('storage'))})
function completion(tx){
 return new Promise((ok,no)=>{
  tx.oncomplete=()=>ok()
  tx.onabort=()=>no(Error(tx.error?.name==='QuotaExceededError'?'capacity':'storage'))
 })
}
export function unpack(name,key,raw){
 if(raw===undefined)return
 const data=parse(raw,cap(name,key))
 check(raw===canon(data))
 return data
}
// Reads may cross transactions. Every read, including a missing key, is checked again at commit.
export async function transact(work,cleanup=false){
 const db=await open()
 try{
  const reads=new Map(),changes=new Map()
  async function get(name,key){
   const id=canon([name,key])
   if(changes.has(id))return unpack(name,key,changes.get(id).next)
   if(!reads.has(id)){
    const tx=db.transaction(name)
    const raw=await request(tx.objectStore(name).get(key))
    reads.set(id,{name,key,raw})
   }
   return unpack(name,key,reads.get(id).raw)
  }
  async function put(name,key,value,unique=false){
   const old=await get(name,key)
   if(unique&&old!==undefined)fail('conflict')
   const id=canon([name,key]),next=value===undefined?undefined:canon(value)
   unpack(name,key,next)
   changes.set(id,{...reads.get(id),next})
  }
  // A replay witness contains the exact bytes of every dependency. Even a
  // cache hit participates in the normal commit-time stale-read checks below.
  async function matches(rows){
   const tx=db.transaction(['sessions','reservations'])
   const same=await Promise.all([...rows].map(async ([id,row])=>{
    if(changes.has(id))return false
    if(!reads.has(id)){
     const {name,key}=row
     const raw=await request(tx.objectStore(name).get(key))
     reads.set(id,{name,key,raw})
    }
    return reads.get(id).raw===row.raw
   }))
   return same.every(Boolean)
  }
  function witness(name,key){
   const id=canon([name,key]),change=changes.get(id)
   return [id,change?{name,key,raw:change.next}:reads.get(id)]
  }
  const result=await work({get,put,matches,witness,add:(name,key,value)=>put(name,key,value,true)})
  if(changes.size){
   const ledger=await get('metadata','bytes')??{total:0}
   for(const {name,key,raw,next} of changes.values()){
    if(name==='sessions')continue
    ledger.total+=(next===undefined?0:size(key,next))-(raw===undefined?0:size(key,raw))
   }
   if(ledger.total<0||ledger.total+(cleanup?128:4096)>64*Mi)fail('capacity')
   await put('metadata','bytes',ledger)
  }
  if(!reads.size)return result
  const tx=db.transaction([...new Set(Array.from(reads.values(),r=>r.name))],changes.size?'readwrite':'readonly',{durability:'strict'})
  const done=completion(tx)
  let left=reads.size,stale=false
  for(const {name,key,raw} of reads.values()){
   const q=tx.objectStore(name).get(key)
   q.onsuccess=()=>{
    if(stale)return
    if(q.result!==raw){stale=true;tx.abort();return}
    if(--left)return
    for(const row of changes.values()){
     const store=tx.objectStore(row.name)
     if(row.next===undefined)store.delete(row.key)
     else if(row.raw===undefined)store.add(row.next,row.key)
     else store.put(row.next,row.key)
    }
   }
  }
  try{await done}catch(e){if(stale)fail('stale');throw e}
  return result
 }finally{db.close()}
}
export function encode(value,max=2*Mi){
 const raw=canon(value)
 limit(bytes(raw).length<=max)
 parse(raw,max)
 return raw
}
