import a from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {registry,value,known,modifier,tier,actions,sp,bounded,gear} from '../../packages/characters013/service.mjs'
import {disclosure} from '../../packages/characters013/project.mjs'
import {canon,digest} from '../../core013/codec.mjs'
import {loadLocale} from '../../core013/world.mjs'
import w from './inputs/WWTRPG-013-A-WORLD-Vectors-v0.2.json' with {type:'json'}
import r from './inputs/WWTRPG-013-A-RULES-Vectors-v0.3.json' with {type:'json'}
import sources from './inputs/WWTRPG-013-A-RULES-Sources-v0.3.json' with {type:'json'}
import data from './private.json' with {type:'json'}
import playable from '../../content/013/map.json' with {type:'json'}
const out=process.argv[2],world=await loadLocale(fs.readFileSync('sandbox012/frozen/ww12.locale.1.json'))
let types=fs.readFileSync('docs/013-a/character.d.ts','utf8')+'\n'
for(const input of [playable,data]){
 const s=await registry(input),d=s.stage('qa.a')
 s.validate(d,world)
 for(const [type,obj] of [['Domain',d],['Catalog',input.catalog],['readonly Install[]',s.entries],['readonly Derived[]',d.actors.map(x=>s.derive(d,x.id))]])types+='const t'+types.length+':'+type+'='+canon(obj)+'\n'
}
fs.writeFileSync(out+'/runtime.ts',types)
try{execFileSync('node_modules/.bin/tsc',['--strict','--noEmit','--target','es2023','--skipLibCheck',out+'/runtime.ts'])}catch(e){console.log(String(e.stdout).slice(0,1000));throw Error('types')}
const s=await registry(data),d=s.stage('qa.a'),pc=['qa.a','sample.pc'],one=['qa.a','sample.one'],air=['qa.a','sample.air']
const x=s.derive(d,pc),c=r.controls
a.deepEqual([x.actions.value,x.dodge.value,x.dt.value,x.groundFeet.value,x.leadership.value,x.startingHP.value,x.spCapacity.value],[4,15,2,25,5,9,2])
a.equal(s.checkTotal(d,pc,'Repair'),7);a.equal(s.checkTotal(d,pc,'Repair','Mechanical Expertise'),9)
a.equal(s.derive(d,air).groundFeet.state,'unknown')
a.equal(s.derive(d,one).baseMod.CHA.value,0);a.equal(s.row(d,one).values.special.CHA.raw.state,'unknown')
a.equal(s.row(d,one).values.caps.state,'unknown')
a.notEqual(s.row(d,one),s.row(d,['qa.a','sample.two']))
a.equal(s.row(d,one),s.row(d,one));a.equal(d.items.length,1)
for(const [agi,n] of c.rawActions)a.equal(actions(agi),n)
for(const [i,[name,,min]] of data.tiers.entries()){
 a.equal(tier(data.tiers,min)[0],name);a.equal(tier(data.tiers,min-1)[0],data.tiers[i-1]?.[0]??'Untrained')
}
for(const [race,end,int,trait,hp,mana] of c.startingPools){
 a.equal(sources.species[race].hpEntry+modifier(end),hp)
 const fn=()=>sp(modifier(int),sources.ownerRulings.racialSP[race]??1,trait?2:1)
 if(mana<0)a.throws(fn);else a.equal(fn(),mana)
}
for(const [op,n,m,y] of c.integerRows){
 const fn=()=>op==='scoreModifier'?modifier(n):op==='multiply'?sp(n,m,1):bounded(BigInt(n)+BigInt(m))
 if(typeof y==='string')a.throws(fn);else a.equal(fn(),y)
}
const projected=w.definitions.filter(t=>t.source==='rules')
for(const [i,path,newValue] of r.reject){
 const copy=structuredClone(r.records[i]),parts=path.split('.'),field=parts.pop()
 parts.reduce((o,k)=>o[k],copy)[field]=newValue
 const accepted=projected.find(t=>t.record===copy.id)
 a.ok(!accepted||canon(copy)!==canon(accepted.projection))
}
for(const entry of s.entries){
 a.equal(entry.ref[2],await digest(canon(entry.definition)))
 a.throws(()=>s.validateEntries([entry,entry]))
 for(const change of [e=>e.definition.name+='!',e=>e.via.push({}),e=>e.ref[1]++,e=>e.definition.dependencies.push(entry.ref),e=>e.definition.source.selector='other']){
  const altered=structuredClone(entry);change(altered);altered.ref[2]=await digest(canon(altered.definition))
  a.throws(()=>s.validateEntries([altered]))
 }
}
const find=(q,id)=>s.row(q,id)
const mutate={
 duplicateUnique:q=>q.actors[0].definition=q.actors[1].definition,revisionDuplicate:q=>q.actors[0].definition[1]++,
 duplicateSlot:q=>q.ledger[0].slot=q.ledger[1].slot,unknownKey:q=>q.actors[0].definition[0]='missing',
 unknownVersion:q=>q.actors[1].definition[1]=7,unsafeKey:q=>q.campaign='__proto__',
 foreignOwner:q=>q.items[0].owner[0]='qa.b',doubleItem:q=>q.items.push(q.items[0]),
 foreignRelation:q=>q.links[0].to[0]='qa.b',missingGoal:q=>q.links[1].to[0]='missing',
 wrongCell:q=>q.actors[0].placement.cell='missing',unknownAsZero:q=>find(q,one).values.caps=known(0,{}),
 badPin:q=>q.pins.rules='',negativeWallet:q=>find(q,pc).values.caps.value=-1,
 secondMain:q=>q.actors[0].main=true,duplicateInstance:q=>q.actors.push(q.actors[0]),
 deadRespawn:q=>{find(q,pc).values.dead=known(true,{});q.ledger.push(q.ledger[0])},
 unknownGround:q=>s.bind(q,'visitor').values.movement={state:'unknown'},
 collision:q=>s.bind(q,'visitor').placement.cell=s.bind(q,'binder').placement.cell,
 misboundActor:q=>q.bindings[0].id=q.bindings[1].id
}
for(const {test} of w.cases){
 const q=JSON.parse(canon(d))
 if(mutate[test]){mutate[test](q);a.throws(()=>s.validate(q,world),test)}
 else{
  a.ok(['staleSelection','hiddenSelection'].includes(test))
  const live=new Set(q.actors.filter(a=>a.placement).map(a=>a.placement.cell))
  const p=disclosure(s,q,{kind:'map',campaign:q.campaign,session:'a',head:'a',branch:'a'},live,q.main,[q.main],q.main)
  const t=s.bind(q,'binder'),sel=p.select(t.id)
  if(test==='hiddenSelection')live.delete(t.placement.cell);else p.revoke()
  a.throws(()=>p.inspect(sel))
 }
}
console.log('PASS typed catalogs, installs, derived and staged records, exact allowlist rejects',r.reject.length,'RULES changes,',w.cases.length,'WORLD cases, mechanical controls')
const api=(await import('../../packages/characters013/api.mjs')).characterService({...world,service:s},null,()=>null)
const slots=d.actors.map(({id,definition,placement})=>({slot:id[1],definition,placement}))
a.deepEqual(api.stage(d.campaign,d.pins,slots,d.bindings,d.main),{ok:true,value:d})
a.equal(api.stage(d.campaign,d.pins,slots.concat(slots[0]),d.bindings,d.main).ok,false)
a.deepEqual(api.bind(d,'visitor').value,d.main);a.deepEqual(api.derive(d,pc).value,x)
a.equal(api.inspect('',0,'').ok,false)
for(const [cost,dc] of c.spellCostDC)a.equal(bounded(14+cost),dc)
for(const [lvl,cha,p,ok] of c.fieldCommander)a.equal(lvl>=10&&cha>=16&&tier(data.tiers,p)[1]>=8,ok)
for(const [,raw,delta,adjusted,mod] of c.rawAdjustments){
 a.equal(bounded(raw+delta,-2147483647),adjusted);a.equal(modifier(adjusted),mod)
}
const effective=r.order.map((k,i)=>x.baseMod[k].value+c.lucidity.delta[i])
a.deepEqual(effective,c.lucidity.effective)
for(const entry of s.entries)for(const ref of entry.definition.dependencies){
 const actual=data.catalog.entries.find(c=>canon(c.ref)===canon(ref))
 a.throws(()=>s.lookup(ref,actual.kind==='gear'?'skill':'gear'))
 a.throws(()=>s.lookup([ref[0],2,ref[2]],actual.kind))
}
console.log('PASS scoped service facade, dependency kinds, prerequisites and effective modifier controls')
