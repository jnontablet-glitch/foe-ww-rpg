import {canon,check,digest} from '../../core013/codec.mjs'
const hash=value=>digest(canon(value))
function facts(source){
 const known=value=>({state:'known',value,source})
 const list=entries=>known({coverage:'complete',entries})
 const unknown={state:'unknown',reason:'No reviewed starting value',source}
 const na={state:'inapplicable',reason:'Does not apply',source}
 const pool=(n,k=n)=>n==null?{current:na,capacity:na}:{current:known(n),capacity:known(k)}
 return {known,list,unknown,na,pool}
}
export async function pinsFor(R){
 const by=key=>Object.entries(R.hashes).find(([file])=>file.includes(key))[1]
 return {rules:R.id,sources:await hash(R.hashes),world:await hash([R.site,R.compiler]),locale:by('Mountainhoof'),profile:await hash(R.policy),policy:R.compiler,catalog:by('RULES-Catalog')}
}
export async function definition(R,d,calc,creation,recipe){
 const {name,age,sex,picks}=d.choices,{actor,plan,rows,summary:s}=calc,a=s.effective
 const pins=await pinsFor(R)
 const source={artifact:await hash(recipe),selector:'/choices'}
 const {known,list,unknown,na,pool}=facts(source)
 const refs=new Map()
 async function ref(kind,id){
  const h=await hash([R.id,kind,id])
  const key=kind+'.r'+h.slice(0,32)
  const tuple=[key,1,h]
  refs.set(key,tuple)
  return tuple
 }
 const grant=async(kind,id)=>({kind,ref:await ref(kind,id),rank:na,event:source,atLevel:known(R.c.formulas.identity.level),prerequisites:known(true),uses:unknown,reset:unknown})
 const b=R.c.backgrounds[plan.background],race=R.c.species[plan.species],special={},skills=[]
 const grants=[await grant('species',race.paragraph),await grant('background',plan.background),await grant('perk',b.perk)]
 for(const p of picks.filter(p=>p.field==='specialty'))grants.push(await grant('perk',p.option))
 for(const trait of actor.retainPenalties)grants.push(await grant('trait',trait))
 for(const spell of actor.spells)grants.push(await grant('spell',spell))
 for(const [i,k] of R.c.order.entries())special[k]={raw:known(actor.raw[i]),printedMod:na}
 for(const [id,name] of Object.entries(R.delta.binding.skillOptions)){
  skills.push({skill:await ref('skill',id),points:known(actor.points[name]??0),grant:known(actor.training[name].tier??'Untrained'),printedTotal:na,specialty:a.careful===name?known('Careful Training'):na})
 }
 const hooks=plan.hooks,chem=hooks.chem?await ref('item',hooks.chem):null
 const equipment=[],issuance=[]
 for(const r of rows){
  const {serial,origin}=r
  const slot='issue.u'+(await hash(r.slot)).slice(0,32)
  issuance.push({serial,origin,slot})
  let supply=na
  if(r.kind==='device')supply=known({kind:'device',projectile:r.projectile,cell:r.cell})
  else if(r.rounds)supply=known({kind:r.kind,ammo:await ref('ammo',r.variant),rounds:pool(r.rounds,r.capacity)})
  else if(r.shots)supply=known({kind:'cell',shots:pool(r.shots,r.capacity)})
  else if(r.kind==='loose')supply=known({kind:'loose'})
  if(r.program)grants.push(await grant('program',r.program))
  equipment.push({serial,catalog:await ref('item',[r.kind,r.id,r.variant??null,r.program??null,r.rarity??null]),
   count:r.count,unit:r.kind==='loose'?'unit':'item',equipped:r.equipped===undefined?unknown:known(r.equipped),
   durability:pool(r.condition),functional:r.broken?known(false):r.condition!=null?known(true):unknown,
   bulk:r.light==null?unknown:known(r.light===1?'light':r.light===0?'negligible':r.light/R.policy.lightPerBulk),
   rarity:r.rarity==null?unknown:known(r.rarity),source,container:r.container?known(r.container):na,ammunition:supply,mount:r.mount??null})
 }
 const effects=[]
 if(s.active)for(const target of R.c.order)effects.push({ref:await ref('effect',R.delta.hoarder.penaltySource),channel:'raw',target,amount:known(R.delta.hoarder.effect.add),unit:'score',source,start:na,end:na,trigger:known('load'),stacking:na,stage:na,dc:na,uses:na})
 if(a.careful)effects.push({ref:await ref('effect',R.delta.stableBred.carefulTraining.selector),channel:'check',target:Object.keys(R.delta.binding.skillOptions).find(k=>R.delta.binding.skillOptions[k]===a.careful),amount:known(R.delta.stableBred.carefulTraining.effect.add),unit:'check',source,start:na,end:na,trigger:na,stacking:na,stage:na,dc:na,uses:na})
 const seed={species:known(grants[0].ref),body:unknown,size:known(actor.size),background:known(grants[1].ref),culture:unknown,age:unknown,
  years:known({years:age,asOfDay:R.site.clock.originDay}),occupation:unknown,level:known(R.c.formulas.identity.level),xp:known({amount:R.c.formulas.identity.xp,basis:'lifetime'}),
  special,adjustments:list([]),skills:list(skills),grants:list(grants),hp:pool(a.hp),sp:pool(a.sp),tempHP:unknown,otherPools:list([]),
  movement:list(s.speeds.map((feet,i)=>({mode:i?'flight':'ground',baseFeet:known(a.preLoadSpeeds[i]),effectiveFeet:known(feet),restriction:na}))),
  actions:known(a.actions),dodge:s.dodge==null?na:known(s.dodge),dt:s.dt==null?na:known(s.dt),perception:unknown,
  defenses:unknown,attacks:unknown,effects:list(effects),injuries:list([]),addictions:list(chem?[chem]:[]),exposures:list([]),caps:known(plan.wallet),dead:known(false)}
 const objectives=hooks.objective?[await ref('objective',hooks.objective)]:[]
 return {schema:'ww14.starter.3',kind:'unique',key:'local.c'+creation,version:1,previous:null,
  origin:{kind:'player-created',scope:'local',creation:'pc.u'+creation,snapshot:source},name,source,pins,
  seed,items:list(equipment),issuance,identity:{name,age,sex},creditHalfUnits:actor.creditHalfUnits,
  hooks:{familyIntroduction:hooks.familyIntroduction,debt:hooks.debt?known(hooks.debt):na,mailTargets:[],objectives,withdrawalChem:chem},
  dependencies:[...refs.values()].sort(([a],[b])=>a<b?-1:a>b?1:0)}
}
export async function bindDomain(R,stored,campaign){
 const {site}=R,d=stored.definition,pins=d.pins
 const main=[campaign,site.main.slot],mp=[campaign,site.resident.slot]
 const source={artifact:pins.locale,selector:'/resident'}
 const {known,unknown,na}=facts(source)
 const residentRef=[...site.resident.definition,await hash(site.resident)]
 const special=Object.fromEntries(R.c.order.map(k=>[k,{raw:unknown,printedMod:unknown}]))
 const pool={current:unknown,capacity:unknown}
 const values={special,hp:pool,sp:pool}
 for(const k of Object.keys(d.seed))if(!Object.hasOwn(values,k))values[k]=unknown
 const entries=d.items.value.entries
 const ids=new Map(entries.map(r=>[r.serial,[...main,r.serial]]))
 check(ids.size===entries.length)
 function lookup(serial){check(ids.has(serial));return ids.get(serial)}
 const items=entries.map(({serial,...item})=>{
  const out=structuredClone(item)
  if(out.container.state==='known')out.container.value=lookup(out.container.value)
  const supply=out.ammunition.value
  if(supply?.kind==='device')for(const k of ['projectile','cell'])if(supply[k]!=null)supply[k]=lookup(supply[k])
  return {...out,id:lookup(serial),owner:main,holder:known(main),location:na}
 })
 const actor=(id,definition,values,cell,inventoryCoverage)=>({id,definition,values,inventoryCoverage,placement:{locale:pins.locale,cell,footprint:1}})
 return {schema:'ww14.domain.3',release:R.id,campaign,pins,main,starter:stored.ref,
  ledger:[{slot:main[1],definition:stored.ref},{slot:mp[1],definition:residentRef}],
  bindings:[{alias:site.main.alias,id:main},{alias:site.resident.alias,id:mp}],
  actors:[actor(main,stored.ref,d.seed,site.grid.entry,facts(d.source).known('complete')),actor(mp,residentRef,values,site.resident.cell,unknown)],items,links:[]}
}
