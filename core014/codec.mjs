import {parse,canon,keys,handle,check,limit} from '../core013/codec.mjs'
import {integer,normalizeIdentity} from '../packages/characters014/rules.mjs'
export const version='ww15.creator.1'
const stamp=['draft','rev'],write=['requestId'],library=[...write,'libraryRev'],target=['entry','edition']
export const shapes={
 Catalog:[],Begin:[...write,'identity','method'],Resume:['draft'],Propose:[...stamp,'edit'],Discard:[...stamp,'proposal'],
 Replace:[...stamp,...write,'proposal'],Reroll:[...stamp,...write,'ability'],Randomize:[...stamp,...write,'field'],
 Restart:[...stamp,...write,'identity','method'],Preview:stamp,Cancel:[...stamp,...write],Complete:[...stamp,...write,'review'],
 DecideSave:[...write,'completion','save'],Release:[...write,'completion'],List:['archived','cursor'],ReadStarter:target,
 Select:['source','libraryRev'],Start:[...library,'selection'],Archive:[...target,...library,'archived']
}
const fields='species background free branch specialty investment traits gifted spells weapon penalty buy pack parameter'.split(' ')
function key(k){check(typeof k==='string'&&k.length<=64&&/^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)*$/.test(k))}
function identity(R,value,choices=false){
 keys(value,choices?['name','age','sex','picks']:['name','age','sex'])
 value.name=normalizeIdentity(R.c,value)
 if(!choices)return
 check(Array.isArray(value.picks));limit(value.picks.length<=256)
 const seen=new Set()
 for(const pick of value.picks){
  keys(pick,['field','slot','option','quantity'])
  check(fields.includes(pick.field));key(pick.slot);key(pick.option);integer(pick.quantity,1)
  const id=canon([pick.field,pick.slot,pick.option])
  check(!seen.has(id));seen.add(id)
 }
}
export function decode(R,raw){
 const v=parse(raw,192<<10)
 check(canon(v)===raw);keys(v,['version','command'])
 if(v.version!==version)throw Error('version')
 const c=v.command
 check(c&&typeof c.op==='string'&&Object.hasOwn(shapes,c.op))
 const props=shapes[c.op]
 keys(c,['op',...props,...(c.op==='DecideSave'&&c.save===true?['libraryRev']:[])])
 for(const k of ['draft','requestId','proposal','review','completion','entry','selection'])if(k in c)check(handle(c[k]))
 for(const k of ['rev','libraryRev'])if(k in c)integer(c[k])
 if('edition'in c)check(c.edition===1)
 if('identity'in c)identity(R,c.identity)
 if('method'in c)check(['roll','buy'].includes(c.method))
 if('ability'in c)check(R.c.order.includes(c.ability))
 if('field'in c)check(['species','background'].includes(c.field))
 for(const k of ['save','archived'])if(k in c)check(typeof c[k]==='boolean')
 if('cursor'in c)check(c.cursor===null||handle(c.cursor))
 if('source'in c){
  const s=c.source
  if(s.kind==='saved'){
   keys(s,['kind','target']);keys(s.target,target)
   check(handle(s.target.entry)&&s.target.edition===1)
  }else{
   keys(s,['kind','completion']);check(s.kind==='session'&&handle(s.completion))
  }
 }
 if('edit'in c){
  const e=c.edit
  if(e.kind==='skill'){
   keys(e,['kind','option','delta']);check(Object.hasOwn(R.c.skillKeys,e.option)&&[1,-1].includes(e.delta))
  }else if(e.kind==='choices'){keys(e,['kind','choices']);identity(R,e.choices,true)}
  else{
   keys(e,['kind','step']);keys(e.step,['ability','delta'])
   check(e.kind==='point'&&R.c.order.includes(e.step.ability)&&[-1,1].includes(e.step.delta))
  }
 }
 return c
}
