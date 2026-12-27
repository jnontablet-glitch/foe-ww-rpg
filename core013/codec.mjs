export const wire='ww13.wire.1', family='ww13-characters-v1', max=2147483647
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
export const Mi=1<<20
export function limit(ok){if(!ok)throw Error('limit')}
// Scan bounded tokens before any object construction by JSON.parse. Never match a string with a regex.
export function parse(s,cap,coords=false,budget={left:262144},exchange=false){
 check(typeof s==='string');limit(s.length<=cap&&bytes(s).length<=cap)
 let i=0,result,finished=false
 const stack=[]
 function ws(){while(i<s.length&&' \n\r\t'.includes(s[i]))i++}
 function str(n){
  const start=i++
  while(i<s.length&&s[i]!=='"'){
   limit(i-start<=6*n)
   if(s[i++]==='\\')i++
  }
  check(s[i]==='"')
  const v=JSON.parse(s.slice(start,++i))
  check(v.isWellFormed());limit(bytes(v).length<=n)
  return v
 }
 function consume(parent,val){
  if(!parent){result=val;finished=true}
  else {
   if(parent.array)parent.value.push(val)
   else parent.value[parent.key]=val
   parent.state='comma'
  }
 }
 while(stack.length||!finished){
  ws()
  const p=stack.at(-1)
  if(p){
   const close=p.array?']':'}'
   if(s[i]===close&&p.state!=='next'){stack.pop();i++;continue}
   if(p.state==='comma'){check(s[i++ ]===',');p.state='next';continue}
   limit(++p.count<=(p.array?(coords?65536:8192):64))
   if(!p.array){
    check(s[i]==='"');limit(--budget.left>=0)
    p.key=str(64)
    check(!['constructor','__proto__','prototype'].includes(p.key)&&!Object.hasOwn(p.value,p.key))
    ws();check(s[i++]===':');ws()
   }
  }
  limit(--budget.left>=0)
  const c=s[i]
  if(c==='{'||c==='['){
   limit(stack.length<24)
   const array=c==='[',value=array?[]:Object.create(null)
   consume(p,value);stack.push({value,array,count:0,state:'first'});i++
  }else if(c==='"'){
   const record=exchange&&stack.length===3&&stack[0].key==='rows'&&stack[1].array&&p.array&&p.count===3
   const n=record?(p.value[0]==='journal'?256<<10:4*Mi):['name','label'].includes(p?.key)?256:4096
   const value=str(n)
   if(record){
    const inner=parse(value,n,false,budget)
    check(inner&&typeof inner==='object'&&inner.schema!=='ww13.exchange.1'&&canon(inner)===value)
   }
   consume(p,value)
  }else{
   const start=i
   while(i<s.length&&!' \r\n\t,]}'.includes(s[i])){i++;limit(i-start<=11)}
   const tok=s.slice(start,i)
   check(/^(true|false|null|0|-?[1-9][0-9]*)$/.test(tok))
   const value=JSON.parse(tok)
   if(typeof value==='number')check(Math.abs(value)<=max)
   consume(p,value)
  }
 }
 ws();check(i===s.length)
 return result
}
// Above the smaller envelope ceiling, grant the larger budget only for
// a single literal top-level campaign discriminator. The canonical key may
// follow a large entries array. Scan bytes in place, without decoding values,
// allocating substrings or honoring nested/escaped lookalikes.
const campaignTag=bytes('"kind":"campaign"')
function campaignEnvelope(data){
 const end=data.length-1
 if(data[0]!==123||data[end]!==125)return false
 let depth=1,key=true,seen=false
 for(let i=1;i<end;i++){
  const c=data[i]
  if(key&&c!==34)return false
  if(c===34){
   const start=i
   while(++i<end&&data[i]!==34){
    if(data[i]===92){
     if(key)return false
     i++
    }
   }
   if(i>=end)return false
   if(key){
    if(data[i+1]!==58)return false
    if(i-start===5&&data[start+1]===107&&data[start+2]===105&&data[start+3]===110&&data[start+4]===100){
     if(seen)return false
     for(let j=0;j<campaignTag.length;j++)if(data[start+j]!==campaignTag[j])return false
     const next=start+campaignTag.length
     if(next!==end&&data[next]!==44)return false
     seen=true
    }
    key=false
   }
  }else if(c===123||c===91){if(++depth>24)return false}
  else if(c===125||c===93){if(--depth<1)return false}
  else if(depth===1&&c===44)key=true
 }
 return seen&&depth===1&&!key
}
export function exchangeBytes(data){
 check(data instanceof Uint8Array&&data.buffer instanceof ArrayBuffer)
 limit(data.byteLength<=8*Mi)
 if(data.byteLength>2*Mi)limit(campaignEnvelope(data))
 const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data)
 const obj=parse(raw,8*Mi,false,{left:262144},true)
 if(data.byteLength>2*Mi)check(obj.kind==='campaign')
 check(canon(obj)===raw)
 return obj
}
export function sized(o,limit){
 const s=canon(o);parse(s,limit);return bytes(s).length
}
export const writes=['Walk','Talk','Open','ConfirmRemaining','CancelRemaining']
export function request(raw,session){
 const r=parse(raw,192<<10)
 check(r?.version===wire&&r.session===session&&handle(session))
 const fields=['version','session','op']
 if(r.op==='View'){keys(r,fields);return r}
 check(handle(r.actor)&&Number.isInteger(r.expectedRevision)&&r.expectedRevision>=0)
 fields.push('actor','expectedRevision')
 if(writes.includes(r.op)){check(handle(r.requestId));fields.push('requestId')}
 const spec={Walk:['path'],Talk:['target','topic'],Open:['edge'],ConfirmRemaining:['pending'],CancelRemaining:['pending'],Select:['target'],Read:['fact'],Inspect:['target'],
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
