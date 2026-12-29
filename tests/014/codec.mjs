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
