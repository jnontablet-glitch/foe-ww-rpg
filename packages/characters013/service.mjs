import {canon,digest,check,keys,limit,max} from '../../core013/codec.mjs'
const key=k=>check(typeof k==='string'&&k.length<=64&&/^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)*$/.test(k))
export const equal=(a,b)=>canon(a)===canon(b)
export const known=(value,source)=>({state:'known',value,source})
export const value=f=>f?.state==='known'?f.value:undefined
export function bounded(n,min=0){
 if(typeof n==='bigint'){check(n>=BigInt(min)&&n<=BigInt(max));return Number(n)}
 check(Number.isInteger(n)&&n>=min&&n<=max);return n
}
export const modifier=x=>bounded(Math.floor((bounded(x,-max)-10)/2),-max)
export const actions=x=>bounded(3+Math.max(0,Math.floor((bounded(x,-max)-10)/5)))
export const sp=(mod,race,trait)=>bounded(BigInt(bounded(mod,-max))*BigInt(bounded(race,1))*BigInt(bounded(trait,1)))
export function tier(tiers,points){bounded(points);return tiers.findLast(t=>points>=t[2])??['Untrained',0,0]}
export function pool(p){
 const c=value(p.current),m=value(p.capacity)
 if(c!==undefined)bounded(c)
 if(m!==undefined)bounded(m)
 if(c!==undefined&&m!==undefined)check(c<=m)
}
export function debit(f,n,source){return known(bounded(bounded(value(f))-bounded(n)),source)}
export function graphLimits(d){
 limit(d.actors.length<=256&&d.ledger.length<=256&&d.items.length<=1024&&d.links.length<=2048)
}
export function exchangeLimits(list){
 limit(list.length<=64)
 for(const e of list)limit(e.via.length<=64&&e.definition.dependencies.length<=256)
}
export function gear(items,owners,compatible){
 const index=new Map(items.map(i=>[canon(i.id),i])),used=new Set()
 check(index.size===items.length)
 for(const i of items){
  check(owners.has(canon(i.owner))&&i.owner[0]===i.id[0])
  bounded(i.count,1);pool(i.durability)
  if(value(i.holder))check(owners.has(canon(value(i.holder))))
  let p=i,depth=0
  while(value(p.container)){
   limit(++depth<=16);p=index.get(canon(value(p.container)));check(p&&equal(p.owner,i.owner))
  }
  const f=value(i.ammunition)
  if(!f)continue
  if(f.kind!=='loose')check(i.count===1)
  if(f.kind==='loose'||f.kind==='cell'){keys(f,['kind']);continue}
  if(f.kind==='internal'||f.kind==='magazine'){
   keys(f,['kind','ammo','rounds']);pool(f.rounds);check(compatible(i,f.ammo,value(f.rounds.capacity)));continue
  }
  const energy=f.kind==='energy'
  check(energy||f.kind==='detachable')
  keys(f,energy?['kind','cell','shots']:['kind','magazine'])
  if(energy)pool(f.shots)
  const ref=canon(energy?f.cell:f.magazine),part=index.get(ref)
  check(part&&part!==i&&!used.has(ref)&&equal(part.owner,i.owner)&&equal(value(part.holder),value(i.holder)))
  check(value(part.ammunition)?.kind===(energy?'cell':'magazine')&&compatible(i,part.catalog))
  used.add(ref)
 }
}
function freeze(x){
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}
 return x
}
export async function registry(trusted){
 const data=freeze(structuredClone(trusted)),{catalog,pins,bindings,slots}=data
 check(await digest(canon(catalog))===pins.catalog)
 const cat=new Map(catalog.entries.map(x=>[canon(x.ref),x])),byKey=new Map()
 check(cat.size===catalog.entries.length)
 function lookup(ref,kind){
  const c=cat.get(canon(ref));check(c&&c.kind===kind);return c
 }
 function resolve(ref){
  const e=byKey.get(ref[0]);check(e&&equal(e.ref,ref));return e.definition
 }
 for(const d of data.definitions){
  key(d.key);check(!byKey.has(d.key)&&d.version===1&&d.previous===null&&equal(d.pins,pins))
  limit(d.dependencies.length<=256)
  const needed=new Set()
  const need=(r,k)=>{if(r){lookup(r,k);needed.add(canon(r))}}
  if(d.origin.kind==='authored')need(d.origin.package,'package')
  const s=d.seed
  need(value(s.species),'species');need(value(s.background),'background')
  for(const x of value(s.skills)?.entries??[])need(x.skill,'skill')
  for(const x of value(s.grants)?.entries??[])need(x.ref,x.kind)
  for(const x of value(s.defenses)?.entries??[])need(x.type,'defense')
  for(const x of value(d.items)?.entries??[])need(x.catalog,'gear')
  check(equal([...needed].sort(),d.dependencies.map(canon).sort()))
  byKey.set(d.key,freeze({ref:[d.key,1,await digest(canon(d))],definition:d,via:[]}))
 }
 const entries=freeze([...byKey.values()])
 function validateEntries(list){
  exchangeLimits(list);check(list.length>0)
  let prior=''
  for(const e of list){
   check(e.ref[0]>prior&&equal(byKey.get(e.ref[0]),e));prior=e.ref[0]
  }
 }
 validateEntries(entries)
 const specs=[...bindings.map(b=>[...b.definition,'map.'+b.actor,b.cell]),...slots]
 function row(domain,id){const a=domain.actors.find(x=>equal(x.id,id));check(a);return a}
 function bind(domain,alias){
  const b=domain.bindings.find(x=>x.alias===alias);check(b);return row(domain,b.id)
 }
 function calculate(a){
  const def=resolve(a.definition),s=a.values
  const mods={},skillTotals={}
  for(const [k,x] of Object.entries(s.special)){
   const raw=value(x.raw)
   mods[k]=raw===undefined?value(x.printedMod):modifier(raw)
  }
  const rates=value(s.movement)?.entries??[]
  const ground=value(rates.find(x=>x.mode==='ground')?.effectiveFeet)
  const out={mods,ground,actions:value(s.actions),dodge:value(s.dodge),dt:value(s.dt),skills:skillTotals}
  for(const t of value(s.skills)?.entries??[]){
   const name=lookup(t.skill,'skill').label,points=value(t.points)
   skillTotals[name]=points===undefined?value(t.printedTotal):bounded(mods[data.skillKeys[name]]+tier(data.tiers,points)[1]+mods.LCK,-max)
  }
  out.leadership=skillTotals.Leadership
  if(def.key==='qa.rules.pc'){
   const hp=bounded(data.race.hpEntry+mods.END),capacity=sp(mods.INT,1,1)
   check(value(s.hp.capacity)===hp&&value(s.sp.capacity)===capacity)
   Object.assign(out,{startingHP:hp,spCapacity:capacity,actions:actions(value(s.special.AGI.raw)),dodge:10+skillTotals['Light Armor'],dt:2})
  }
  return out
 }
 function stage(campaign){
  key(campaign)
  const id=slot=>[campaign,slot]
  const d={schema:'ww13.domain.1',campaign,pins,main:id('map.visitor'),ledger:[],bindings:[],actors:[],items:[],links:[]}
  for(const [k,v,slot,cell] of specs){
   const {ref:definition,definition:def}=byKey.get(k);check(definition[1]===v)
   const items=value(def.items)
   d.ledger.push({slot,definition})
   const placement=cell?{cell,locale:pins.locale,footprint:1}:null
   d.actors.push({id:id(slot),definition,values:structuredClone(def.seed),placement,
    inventoryCoverage:items?known(items.coverage,def.source):def.items})
   if(cell)d.bindings.push({id:id(slot),alias:slot.slice(4)})
   for(const {serial,...item} of items?.entries??[]){
    d.items.push({...structuredClone(item),id:[campaign,slot,serial],owner:id(slot),holder:known(id(slot),def.source),
     location:{state:'unknown',source:def.source,reason:'unplaced'}})
   }
  }
  if(slots.length){
   const source={artifact:pins.world,selector:'links'}
   const ref=kind=>catalog.entries.find(e=>e.kind===kind).ref
   const base={source,from:id('sample.pc'),status:{state:'unknown',reason:'test relation',source}}
   d.links=[{...base,id:'qa.relation',kind:'relation',to:id('sample.one'),descriptor:ref('relation')},
    {...base,id:'qa.goal',kind:'goal',to:ref('goal'),priority:base.status,target:known(id('sample.one'),source)}]
  }
  d.actors.sort((a,b)=>a.id[1]<b.id[1]?-1:1);d.ledger.sort((a,b)=>a.slot<b.slot?-1:1)
  return d
 }
 function validate(d,w){
  graphLimits(d);key(d.campaign)
  check(equal(d.pins,pins)&&d.schema==='ww13.domain.1'&&d.actors.length===specs.length&&d.ledger.length===specs.length)
  const owners=new Set(),unique=new Set(),cells=new Set()
  keys(d,['schema','campaign','pins','main','ledger','bindings','actors','items','links'])
  check(d.bindings.length===4&&equal(d.main,[d.campaign,'map.visitor']))
  for(const [k,v,slot,cell] of specs){
   const id=[d.campaign,slot],a=row(d,id),def=resolve(a.definition)
   keys(a,['id','definition','values','placement','inventoryCoverage'])
   check(equal(a.inventoryCoverage,value(def.items)?known(value(def.items).coverage,def.source):def.items))
   check(def.key===k&&def.version===v&&d.ledger.some(x=>x.slot===slot&&equal(x.definition,a.definition)))
   if(def.kind==='unique'){check(!unique.has(k));unique.add(k)}
   owners.add(canon(id))
   if(cell){
    const p=a.placement;keys(p,['cell','locale','footprint'])
    check(bind(d,slot.slice(4))===a&&p.footprint===1&&p.locale===pins.locale&&w.C.get(p.cell)?.walkable&&!cells.has(p.cell))
    check(slot==='map.visitor'||cell===p.cell);cells.add(p.cell)
   }else check(a.placement===null)
   const s=a.values
   if(k!=='qa.rules.pc')check(equal(s,def.seed))
   else{
    const {hp,sp:mana,caps,xp,dead,...rest}=s
    check(equal({...rest,hp:def.seed.hp,sp:def.seed.sp,caps:def.seed.caps,xp:def.seed.xp,dead:def.seed.dead},def.seed))
    bounded(value(caps));bounded(value(xp).amount);check(value(dead)===undefined||typeof value(dead)==='boolean')
   }
   pool(s.hp);pool(s.sp);calculate(a)
  }
  check(d.items.length===(slots.length?1:0)&&d.links.length===(slots.length?2:0))
  gear(d.items,owners,()=>false)
  for(const i of d.items){lookup(i.catalog,'gear');check(equal(i.owner,[d.campaign,'sample.pc'])&&equal(i.id,[d.campaign,'sample.pc',1]))}
  const links=new Set()
  for(const l of d.links){
   key(l.id);check(!links.has(l.id));links.add(l.id);row(d,l.from)
   if(value(l.status))lookup(value(l.status),'status')
   if(['relation','obligation'].includes(l.kind)){row(d,l.to);lookup(l.descriptor,l.kind==='relation'?'relation':'obligation-terms')}
   else if(l.kind!=='rumor'){check(['faction','goal','personality','knowledge'].includes(l.kind));lookup(l.to,l.kind==='knowledge'?'knowledge-fact':l.kind)}
   if(value(l.target))row(d,value(l.target))
  }
 }
 function derive(d,id){
  const a=row(d,id),v=calculate(a),s=a.values,source=resolve(a.definition).source
  const tag=x=>x===undefined?{state:'unknown',source,reason:'missing derivation input'}:known(x,source)
  const baseMod=Object.fromEntries(Object.entries(v.mods).map(([k,n])=>[k,tag(n)]))
  const skills=value(s.skills)
  return {baseMod,effectiveMod:structuredClone(baseMod),groundFeet:tag(v.ground),startingHP:tag(v.startingHP),
   spCapacity:tag(v.spCapacity),actions:tag(v.actions),leadership:tag(v.leadership),dodge:tag(v.dodge),dt:tag(v.dt),
   skills:skills?tag({coverage:skills.coverage,entries:skills.entries.map(t=>({
     skill:t.skill,tier:tag(value(t.points)===undefined?undefined:tier(data.tiers,value(t.points))[0]),
     baseline:tag(v.skills[lookup(t.skill,'skill').label])}))}):s.skills}
 }
 function checkTotal(d,id,label,specialty){
  const a=row(d,id),skill=value(a.values.skills)?.entries.find(t=>lookup(t.skill,'skill').label===label)
  check(skill)
  const bonus=specialty==='Mechanical Expertise'&&value(skill.specialty)===specialty?2:0
  return bounded(calculate(a).skills[label]+bonus,-max)
 }
 return {data,pins,entries,lookup,resolve,validateEntries,row,bind,stage,derive,calculate,checkTotal,validate}
}
