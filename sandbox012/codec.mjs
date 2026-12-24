export const wire='ww12.wire.1', family='ww12-sandbox-v1', max=2147483647
export const bytes=s=>new TextEncoder().encode(s)
export const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
export const token=()=>hex(crypto.getRandomValues(new Uint8Array(16)))
export const handle=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)
export const digest=async s=>hex(await crypto.subtle.digest('SHA-256',typeof s==='string'?bytes(s):s))
export function check(x){if(!x)throw Error('invalid')}
export function keys(o,list){
 check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k)))
}
export function canon(o){
 return JSON.stringify(o,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
// Parse tokens before numeric coercion or duplicate-key collapse.
export function parse(s,limit,coords=false){
 check(typeof s==='string'&&s.length<=limit&&bytes(s).length<=limit)
 let i=0,count=0
 const ws=()=>{while(/[ \t\n\r]/.test(s[i]))i++}
 const str=/"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y
 const primitive=/true|false|null|-?[1-9][0-9]*|0/y
 function read(re){
  re.lastIndex=i
  const m=re.exec(s);check(m);i=re.lastIndex
  const v=JSON.parse(m[0])
  if(typeof v==='string')check(v.isWellFormed())
  return v
 }
 function value(depth,key){
  check(depth<=16&&++count<=1048576);ws()
  const c=s[i]
  if(c==='"')return read(str)
  if(c!=='['&&c!=='{'){
   const n=read(primitive)
   if(typeof n==='number')check(n<=max&&(n>=0||(coords&&['x','y'].includes(key)&&n>=-1024)))
   return n
  }
  const arr=c==='[', end=arr?']':'}', o=arr?[]:Object.create(null)
  i++;ws()
  if(s[i]!==end)for(let j=0;;j++){
   check(j<(arr?65536:64));ws()
   if(arr)o.push(value(depth+1))
   else{
    const k=read(str);check(!Object.hasOwn(o,k));ws();check(s[i++]===':')
    o[k]=value(depth+1,k)
   }
   ws();if(s[i]===end)break
   check(s[i++]===',')
  }
  i++;return o
 }
 const result=value(1);ws();check(i===s.length);return result
}
export function sized(o,limit){
 const s=canon(o);parse(s,limit);return bytes(s).length
}
export const writes=['Walk','Talk','Open','CloseRound','ConfirmRemaining','CancelRemaining']
export function request(raw,session){
 const r=parse(raw,192<<10)
 check(r?.version===wire&&r.session===session&&handle(session))
 const fields=['version','session','op']
 if(r.op==='View'){keys(r,fields);return r}
 check(handle(r.actor)&&Number.isInteger(r.expectedRevision))
 fields.push('actor','expectedRevision')
 if(writes.includes(r.op)){check(handle(r.requestId));fields.push('requestId')}
 const spec={Walk:['path'],Talk:['target','topic'],Open:['edge'],CloseRound:[],ConfirmRemaining:['pending'],CancelRemaining:['pending'],Select:['target'],Read:['fact'],Inspect:['target'],
  Preview:[Object.hasOwn(r,'path')?'path':Object.hasOwn(r,'approach')?'approach':'destination']}
 check(typeof r.op==='string'&&Object.hasOwn(spec,r.op))
 for(const k of spec[r.op]){
  if(k==='path')check(Array.isArray(r.path)&&r.path.length>=2&&r.path.length<=4097&&r.path.every(handle))
  else check(handle(r[k]))
  fields.push(k)
 }
 keys(r,fields)
 return r
}
