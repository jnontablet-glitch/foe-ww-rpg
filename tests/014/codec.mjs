import {compileRelease} from '../../content/014/compile.mjs'
import {canon} from '../../core013/codec.mjs'
import {version,decode} from '../../core014/codec.mjs'
import assert from 'node:assert/strict'
const R=await compileRelease()
const token='a'.repeat(32),stamp={draft:token,rev:1},write={requestId:token},library={...write,libraryRev:0}
const target={entry:token,edition:1},init={...write,identity:{name:'Test',age:18,sex:'Female'},method:'buy'}
const commands={
 Catalog:{},Begin:init,Resume:{draft:token},Propose:{...stamp,edit:{kind:'point',step:{ability:'STR',delta:1}}},
 Discard:{...stamp,proposal:token},Replace:{...stamp,...write,proposal:token},Reroll:{...stamp,...write,ability:'INT'},
 Randomize:{...stamp,...write,field:'background'},Restart:{...stamp,...init},Preview:stamp,Cancel:{...stamp,...write},
 Complete:{...stamp,...write,review:token},DecideSave:{...library,completion:token,save:true},Release:{...write,completion:token},
 List:{archived:false,cursor:null},ReadStarter:target,Select:{libraryRev:0,source:{kind:'saved',target}},
 Start:{...library,selection:token},Archive:{...target,...library,archived:true}
}
const send=command=>decode(R,canon({version,command}))
for(const [op,value] of Object.entries(commands)){
 assert.equal(send({op,...value}).op,op)
 assert.throws(()=>send({op,...value,proof:{}}))
 for(const k of Object.keys(value)){
  const command={op,...value}
  delete command[k]
  assert.throws(()=>send(command))
 }
}
send({op:'DecideSave',...write,save:false,completion:token})
send({op:'Select',libraryRev:0,source:{kind:'session',completion:token}})
const choices={...init.identity,picks:[{field:'traits',slot:'trait',option:'t.a',quantity:1}]}
const propose=()=>send({op:'Propose',...stamp,edit:{kind:'choices',choices}})
propose();choices.picks[0].faces=[];assert.throws(propose)
for(const raw of ['{"op":"Catalog","op":"Catalog"}','{"op":"Catalog","__proto__":0}','{"op":"Import"}','{"op":"List","cursor":null,"archived":false}','{"op":"Preview","rev":-0}','{"op":"Preview","rev":1e2}']){
 assert.throws(()=>decode(R,'{"command":'+raw+',"version":"'+version+'"}'))
}
assert.throws(()=>decode(R,' '.repeat(192*1024+1)))
console.log('19 request shapes, missing and extra fields, nested edits, save branches, unsupported import and byte limits passed')
import {parse,Mi} from '../../core013/codec.mjs'
import {encode,unpack} from '../../core014/store.mjs'
import {append} from '../../core014/session.mjs'
function exact(size){
 const values=[]
 let n=size-2
 while(n>4098){values.push('a'.repeat(4000));n-=4003}
 values.push('a'.repeat(n-2))
 const raw=canon(values)
 assert.equal(raw.length,size)
 return raw
}
for(const [store,key,cap] of [['entries',token,2*Mi],['sessions',[token,'journal',1],Mi/4],...['genesis','head','snapshot'].map(k=>['sessions',[token,k,0],4*Mi])]){
 assert.equal(canon(unpack(store,key,exact(cap))).length,cap)
 assert.throws(()=>unpack(store,key,exact(cap+1)),/limit/)
}
for(const cap of [192*1024,2*Mi]){
 assert.equal(encode(parse(exact(cap),cap),cap).length,cap)
 assert.throws(()=>encode(JSON.parse(exact(cap+1)),cap),/limit/)
 assert.throws(()=>parse(exact(cap+1),cap),/limit/)
}
for(const raw of ['['.repeat(25)+']'.repeat(25),canon(['é'.repeat(2049)]),canon(Array(8193).fill(1)),String(2**31),'{"a":0,"\\u0061":1}','"\\ud800"'])assert.throws(()=>parse(raw,2*Mi))
const previous=()=>({head:{rev:0,chain:'a'.repeat(64)},seal:{root:'b'.repeat(64)},size:0})
const ctx=previous(),rows=new Map(),put=async(_,key,val)=>{if(val)rows.set(canon(key),val);else rows.delete(canon(key))}
const tx={add:async(n,k,v)=>{assert.ok(!rows.has(canon(k)));await put(n,k,v)},put}
for(let i=1;i<=4096;i++)await append(tx,token,ctx,i.toString(16).padStart(32,'0'),{op:'Walk',cell:'c09.05'},{i})
assert.equal(ctx.head.rev,4096)
assert.deepEqual([...rows.keys()].filter(k=>k.includes('snapshot')).map(k=>JSON.parse(k)[2]),[4064,4096])
await assert.rejects(append(tx,token,ctx,token,{},{}),/limit/)
const add=async size=>{
 const x=previous();x.size=size
 await append({put(){},add(){}},token,x,token,{},{})
 return x.size+3*(canon([token,'head',0]).length+canon(x.head).length)
}
const edge=64*Mi-await add(0)
assert.equal(await add(edge),64*Mi)
await assert.rejects(add(edge+1),/capacity/)
for(const op of ['Import','Install','Debug','Export'])assert.throws(()=>send({op}))
assert.throws(()=>decode(R,canon({version:'ww14.creator.2',command:{op:'Catalog'}})),/version/)
choices.picks=Array.from({length:256},(_,i)=>({field:'buy',slot:'a'.repeat(64),option:'b'+String(i).padStart(63,'0'),quantity:2147483647}))
propose()
choices.picks.push({field:'buy',slot:'c',option:'d',quantity:1})
assert.throws(propose,/limit/)
console.log('PASS scanner, exact byte gates +/-1, 256 picks, session accounting 64MiB, append 4096/4097 and two snapshots')
