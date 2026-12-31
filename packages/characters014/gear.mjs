import {check,canon,keys,digest} from '../../core013/codec.mjs'
import {integer,gcd,deriveLoad,deriveActor,loadDodge} from './rules.mjs'

function amount(n,d=1){
 const f=gcd(n,d)
 return {numerator:integer(n/f),denominator:integer(d/f,1)}
}
function ammo(c,id){
 return c.pools.ammoExpanded.find(a=>'ammo:'+a.name===id)
}
export function variantGroup(c,a){
 return c.ammo.cellUnitsPerLight[a.family]?'energy':a.family.includes('Gauge')||a.family.includes('ShotShell')?'shotgun':'gun'
}
export function variantRarity(c,a,variant){
 if(!variant)return a.rarity
 const rule=c.ammo.elemental[variant],line=c.ammo.variantEvidence[variant]
 const match=/Rarity ([+-]\d+) \((min|max) (\d+)\)/.exec(line)
 if(rule)return Math.min(rule.rarityMax,a.rarity+rule.rarityAdd)
 if(!match)return a.rarity
 return Math[match[2]==='min'?'max':'min'](+match[3],a.rarity+Number(match[1]))
}
function quote(c,{id,rarity,program,variant}){
 const a=ammo(c,id),child=c.pools.children[id]
 if(a){
  if(variant===undefined)return amount(a.hundredthsOfCap,100)
  const group=variantGroup(c,a)
  check(c.ammo.variants[group].includes(variant))
  const rule=c.ammo.elemental[variant]
  const percent=c.ammo.variantEvidence[variant].match(/Cost ([+-]\d+)%/)
  const [n,d]=rule?.multiplyPrice??[100+Number(percent?.[1]??0),100]
  return amount((a.hundredthsOfCap+100*(rule?.addCapsPerRound??0))*n,100*d)
 }
 check(!variant&&c.items[id]&&!c.food.consumeImmediately.includes(id))
 if(child?.unitCapsPerR)return amount(integer(rarity,...child.rarity)*child.unitCapsPerR)
 if(child?.capsPerSP){
  check(c.magic.naturalPriced.includes(program))
  return amount(child.capsPerSP*integer(c.spells[program].sp))
 }
 if(c.ammo.variants.dart.includes(id)){
  const [,caps,fraction='']=c.ammo.variantEvidence[id].match(/Cost: (\d+)(?:\.(\d+))? Caps/)
  return amount(Number(caps+fraction),10**fraction.length)
 }
 return amount(integer(c.items[id].capsPerPrintedLot))
}
function exactPrice(caps){
 const {numerator:n,denominator:d}=caps
 return {caps,exactHundredths:n*100%d?null:n*100/d}
}
export function lineQuote(c,line){
 const unit=quote(c,line),quantity=integer(line.count,1)
 const total=amount(unit.numerator*quantity,unit.denominator)
 const basis=ammo(c,line.id)||c.ammo.variants.dart.includes(line.id)?'projectile':'lot'
 return {basis,quantity,unit:exactPrice(unit),total:exactPrice(total)}
}
function priceBasket(c,lines){
 let exactCaps=amount(0)
 for(const line of lines){
  const q=lineQuote(c,line).total.caps,{numerator:n,denominator:d}=exactCaps
  exactCaps=amount(n*q.denominator+d*q.numerator,d*q.denominator)
 }
 const {numerator:n,denominator:d}=exactCaps
 return {exactCaps,exactHundredths:exactPrice(exactCaps).exactHundredths,charged:Math.ceil(n/d)}
}
export function grantBudget({c},goods){
 const lines=Object.entries(goods).map(([id,count])=>{
  check(c.pools.debtorGoods.includes(+id)&&String(+id)===id)
  return {id:+id,count:integer(count,1,8192)}
 })
 const available=c.backgrounds[457].goods.maxCaps
 const used=priceBasket(c,lines).charged
 return {available,used,remaining:available-used}
}
export function settleBasket({c},lines,personal){
 integer(personal)
 const price=priceBasket(c,lines),{charged}=price,limit=c.formulas.allowanceCaps,allowanceUsed=Math.min(limit,charged)
 check(charged<=limit+personal)
 return {...price,allowanceUsed,personalUsed:charged-allowanceUsed,expired:limit-allowanceUsed}
}
export function randomIndex(n){
 integer(n,1)
 const end=2**32-(2**32%n)
 let word
 do{word=crypto.getRandomValues(new Uint32Array(1))[0]}while(word>=end)
 return word%n
}
export async function receipt(R,book,slot,options,commit,active=null){
 check(book.release===R.id&&options.length&&new Set(options).size===options.length)
 const set=await digest(canon(options)),count=options.length
 const code=async i=>'pick.k'+(await digest(canon(options[i]))).slice(0,48)
 const scope=await digest(canon([R.id,book.draft,slot,set]))
 if(active){check(!active.includes(scope));active.push(scope)}
 const hits=book.draws.filter(d=>d.scope===scope)
 check(hits.length<=1)
 if(!hits.length){
  if(!commit)throw Error('pending')
  const index=randomIndex(count)
  const d={scope,set,count,index,choice:await code(index)}
  book.draws.push(d);return options[index]
 }
 const [d]=hits
 keys(d,['scope','set','count','index','choice'])
 check(d.set===set&&d.count===count&&await code(integer(d.index,0,count-1))===d.choice)
 return options[d.index]
}
export async function planEquipment(R,x,actor,draw){
 const {c}=R,j=x.background,b=c.backgrounds[j],kit=b.kit,P=c.pools,g=x.gear
 check(actor.release===R.id&&actor.rev===x.rev)
 const lines=[],hooks={familyIntroduction:j===393,mail:j===347?c.formulas.start.mail:null,objective:b.objective}
 const add=(slot,id,count=1,extra={},origin='kit')=>lines.push({...extra,slot,id,count,origin})
 const pick=(s,opts)=>draw(j+'.'+s,opts)
 check(b.gearAlternatives.length?b.gearAlternatives.includes(g):g===null)
 let armor=kit.armor
 if(j===435)armor=g
 if(j===425)armor=await pick('armor',P.armorGeneric)
 add('armor',armor)
 add('bandages',1173,kit.bandages)
 add('rations',c.food.portableRations,b.rations)
 kit.fixedOtherLots.forEach((id,i)=>add('fixed.'+i,id,1,id===c.magic.deviceGrant.item?{program:c.magic.deviceGrant.program}:{}))
 if(j===332||j===471)check(actor.points[c.items[g].skill])
 if([310,332,425,471,494].includes(j))add('weapon',g,g===1907?8:1)
 if(j===446)add('weapon',await pick('weapon.'+g,P[g]))
 if(j===324||j===435){
  const pools=j===324?P.weaponBySkill:P.mercenary
  const rank=k=>c.tiers.findIndex(t=>t[0]===actor.training[k].tier)
  const best=Math.max(...Object.keys(pools).map(rank))
  check(best>=0)
  const fit={hoof:x.species!=='Griffon',claw:x.species==='Griffon',wing:c.handling.wing.includes(x.species)}
  const ids=[...new Set(Object.keys(pools).filter(k=>rank(k)===best).flatMap(k=>pools[k]))].filter(id=>fit[c.items[id].anatomy]!==false).sort((a,b)=>a-b)
  const min=Math.min(...ids.map(id=>c.items[id].rarity))
  add('weapon',await pick('weapon',ids.filter(id=>j!==324||c.items[id].rarity===min)))
 }
 if(j===366){
  hooks.chem=await pick('chem',P.chem)
  add('doses',hooks.chem,2)
 }
 if(j===457)hooks.debt=await pick('debt',Array.from({length:2501},(_,i)=>1500+i))
 if(j===503)add('electronic',1368,1,{rarity:2})
 for(let i=0;i<2;i++){
  const s='material.'+i
  if(j===317)add(s,1359,1,{rarity:await pick(s,[1,2,3])})
  if(j===471)add(s,1365,1,{rarity:2})
  if(j===324||j===302&&!i||j===484||j===503){
   const id=j===484?1368:j===503?1371:await pick(s+'.type',P.materialType)
   add(s,id,1,{rarity:j===302?2:await pick(s+'.rarity',[2,3])})
  }
  if(j===477){
   const slot='caravan.'+i,id=await pick(slot,P.caravanKeys),child=P.children[id],extra={}
   if(child?.rarity)extra.rarity=await pick(slot+'.'+id,Array.from({length:child.rarity[1]},(_,k)=>k+1))
   if(child?.capsPerSP)extra.program=await pick(slot+'.program',c.magic.naturalPriced)
   const darts=c.ammo.feedRules[id]?.dartRefs
   if(darts)extra.dart=await pick(slot+'.dart',darts)
   add(slot,id,1,extra)
  }
 }
 for(const [id,count] of Object.entries(x.goods??{})){
  check(j===457&&P.debtorGoods.includes(+id))
  add('goods.'+id,+id,count,{},'grant')
 }
 if(j===457)check(grantBudget(R,x.goods??{}).remaining>=0)
 for(const line of x.purchase){
  const {id,count,key,...params}=line
  check(typeof key==='string'&&key.length<=64&&P.caravanKeys.includes(id))
  const allowed=[]
  if(P.children[id]?.rarity)allowed.push('rarity')
  if(P.children[id]?.capsPerSP)allowed.push('program')
  if(c.ammo.feedRules[id]?.dartRefs)allowed.push('dart')
  if(ammo(c,id)&&params.variant!==undefined)allowed.push('variant')
  keys(params,allowed)
  add('cart.'+key,id,count,params,'purchase')
 }
 const settlement=settleBasket(R,lines.filter(l=>l.origin==='purchase'),b.caps)
 return {release:R.id,rev:x.rev,species:x.species,packing:x.packing??null,mounts:x.mounts??null,background:j,lines,hooks,settlement,wallet:b.caps-settlement.personalUsed}
}
function isIndividual(item,feed,id){
 return !!(feed||item.skill||item.armorSkill||item.durability||id===1286)
}
function itemAttributes(c,background,line){
 const {id}=line,item=c.items[id],child=c.pools.children[id]
 if(child)quote(c,line)
 const light=child?.unitCapsPerR?child.lightByR1to5Then6to10[Number(line.rarity>5)]:integer(item.lightUnits)
 return {light,rarity:line.rarity??item.rarity,program:line.program??null,broken:background===354&&id===1286&&line.origin==='kit',condition:item.durability}
}
function feedGrant(c,j,{id,origin}){
 const grant=origin==='kit'&&[302,310,332,347,384,393,425,494,402].includes(j)?c.ammo.weapons[id]:null
 const override=c.ammo.overrides[j]
 const loose=origin==='kit'?(override?.[id]??(c.pools.pistol.includes(id)?override?.pistol:null)??grant?.[2]??c.ammo.unspecifiedLoose):0
 return {loose,feeds:grant?.[0]||1}
}
export function equipmentSlots(c,species){
 return {wing:c.handling.wing.includes(species),armor:c.handling.armor==='all species',mounts:species==='Griffon'?0:c.handling.ponyMountSlots}
}
function handling(c,species,item){
 const {wing,mounts}=equipmentSlots(c,species),hands=species==='Griffon'
 return {fit:({wing,hoof:!hands,claw:hands})[item.anatomy]??true,mountable:mounts>0&&['2H','BS'].includes(item.grip)}
}
function packCount(c,custom,row,total,remaining){
 return custom?(custom.get(row.slot)??0):row.id<1390&&!c.pools.children[row.id]?Math.min(total,Math.floor(remaining/row.light)):0
}
export function issueEquipment(R,plan){
 check(plan.release===R.id)
 const {c}=R,j=plan.background,rows=[],slots=new Set()
 function emit(line,slot,id,kind,count,data={}){
  check(!slots.has(slot));slots.add(slot)
  check(rows.length<8192)
  const row={serial:rows.length+1,slot,id,kind,count,origin:line.origin,...data}
  rows.push(row)
  return row
 }
 const bag=emit({origin:'kit'},'saddlebags','Saddlebags','item',1,{light:c.pack.wornLight,equipped:true})
 for(const l of plan.lines){
  const {id,slot,count}=l,f=c.ammo.feedRules[id],a=ammo(c,id),it=c.items[id]
  integer(count,1,8192)
  if(a||c.ammo.variants.dart.includes(id)){
   emit(l,slot,id,'loose',count,{family:a?.family??c.ammo.feedRules[1606].ammo,variant:l.variant??id,rarity:a?variantRarity(c,a,l.variant):it.rarity})
   continue
  }
  check(it&&!c.food.consumeImmediately.includes(id))
  const device=isIndividual(it,f,id),attributes=itemAttributes(c,j,l)
  check(!device||count<=8192-rows.length)
  for(let i=0;i<(device?count:1);i++){
   const path=slot+'.'+i
   const row=emit(l,path,id,'item',device?1:count,attributes)
   if(!f)continue
   row.kind='device';row.projectile=null;row.cell=null
   const {loose,feeds}=feedGrant(c,j,l)
   if(f.ammo){
    if(f.dartRefs)check(f.dartRefs.includes(l.dart))
    const data={family:f.ammo,variant:l.dart??f.ammo,rounds:f.loaded,capacity:f.capacity}
    if(f.kind==='internal')Object.assign(row,{kind:f.kind,...data})
    else for(let k=0;k<feeds;k++){
     const sub=emit(l,path+'.feed.'+k,f.ammo,f.kind,1,data)
     if(k===0)row.projectile=sub.serial
    }
   }
   if(f.cell)row.cell=emit(l,path+'.cell',f.cell,'cell',1,{family:f.cell,shots:f.charges,capacity:f.charges}).serial
   if(loose)emit(l,path+'.loose',f.ammo??f.cell,'loose',loose,{family:f.ammo??f.cell,variant:f.ammo??f.cell})
  }
 }
 let remaining=c.pack.contentsBulk*R.policy.lightPerBulk
 const custom=plan.packing===null?null:new Map(plan.packing)
 const manual=plan.mounts===null?null:new Set(plan.mounts)
 const ordered=rows.slice().sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0))
 let mounted=0
 for(const row of ordered){
  const item=c.items[row.id]
  if(!item)continue
  const {fit,mountable}=handling(c,plan.species,item)
  row.fit=fit
  row.mount=null
  row.equipped=row.slot==='armor.0'
  if(!row.fit)continue
  row.mountable=mountable
  if(row.mountable&&(manual?manual.has(row.slot):mounted<c.handling.ponyMountSlots)){
   row.mount=++mounted;manual?.delete(row.slot);row.equipped=true
  }
  if(!row.light||row.equipped||row.kind!=='item'||item.armorSkill||item.skill)continue
  row.packable=true
  const count=packCount(c,custom,row,row.count,remaining)
  custom?.delete(row.slot)
  integer(count,0,row.count)
  remaining-=row.light*count
  check(remaining>=0)
  if(!count)continue
  if(count<row.count){
   const {serial,slot,id,kind,count:n,origin,...rest}=row
   emit(row,slot+'.outside',id,kind,n-count,{...rest,packable:false})
   row.count=count
  }
  row.container=bag.serial
 }
 check(!manual?.size&&!custom?.size&&mounted<=c.handling.ponyMountSlots)
 check(rows.length<=8192)
 return rows
}
export function validateLedger(R,plan,rows){
 const {c}=R,j=plan.background
 check(plan.release===R.id&&rows.length<=8192)
 const paid=plan.lines.filter(l=>l.origin==='purchase')
 const wallet=c.backgrounds[j].caps
 const settlement=settleBasket(R,paid,wallet)
 check(canon(settlement)===canon(plan.settlement)&&wallet-settlement.personalUsed===plan.wallet)
 const grants={},slots=new Map(),serials=new Set(),sources=new Set()
 for(const r of rows){
  integer(r.serial,1,rows.length)
  check(!slots.has(r.slot)&&!serials.has(r.serial))
  slots.set(r.slot,r);serials.add(r.serial)
 }
 // Consume each planned occurrence once. Child identity follows its named
 // source occurrence even when several guns use the same ammunition.
 const take=(slot,origin,id,kind,count)=>{
  const r=slots.get(slot)
  check(r&&r.id===id&&r.origin===origin&&r.kind===kind&&r.count===count)
  slots.delete(slot)
  return r
 }
 const bag=take('saddlebags','kit','Saddlebags','item',1)
 check(bag.equipped&&bag.light===c.pack.wornLight)
 const roots=[]
 for(const line of plan.lines){
  const {slot,origin,id,count}=line
  integer(count,1,8192)
  check(!sources.has(slot));sources.add(slot)
  check(origin===(slot.startsWith('cart.')?'purchase':slot.startsWith('goods.')?'grant':'kit'))
  if(origin==='grant'){
   check(j===457&&slot==='goods.'+id)
   grants[id]=count
  }
  const a=ammo(c,id),f=c.ammo.feedRules[id],item=c.items[id]
  if(a||c.ammo.variants.dart.includes(id)){
   const lot=take(slot,origin,id,'loose',count)
   check(lot.family===(a?.family??c.ammo.feedRules[1606].ammo)&&lot.variant===(line.variant??id))
   check(lot.rarity===(a?variantRarity(c,a,line.variant):item.rarity))
   if(item)roots.push([lot,line,count])
   continue
  }
  const units=isIndividual(item,f,id)?count:1
  for(let n=0;n<units;n++){
   const path=slot+'.'+n,kind=!f?'item':f.kind==='internal'?'internal':'device'
   const split=slots.get(path+'.outside')
   const amount=count/units
   if(split){
    check(kind==='item'&&split.count>0&&split.count<amount)
    take(split.slot,origin,id,kind,split.count)
   }
   const parent=take(path,origin,id,kind,amount-(split?.count??0))
   roots.push([parent,line,amount,split])
   const attributes=itemAttributes(c,j,line)
   for(const k of Object.keys(attributes))check(parent[k]===attributes[k])
   if(!f)continue
   const spec=feedGrant(c,j,line)
   const rounds=r=>check(r.family===f.ammo&&r.variant===(line.dart??f.ammo)&&r.rounds===f.loaded&&r.capacity===f.capacity)
   if(f.dartRefs)check(f.dartRefs.includes(line.dart))
   if(f.ammo&&kind==='internal')rounds(parent)
   if(f.ammo&&kind==='device'){
    for(let i=0;i<spec.feeds;i++){
     const child=take(path+'.feed.'+i,origin,f.ammo,f.kind,1)
     rounds(child)
     if(i===0)check(parent.projectile===child.serial)
    }
   }else check(parent.projectile===null)
   if(f.cell){
    const cell=take(path+'.cell',origin,f.cell,'cell',1)
    check(parent.cell===cell.serial&&cell.family===f.cell&&cell.shots===f.charges&&cell.capacity===f.charges)
   }else check(parent.cell===null)
   if(spec.loose){
    const family=f.ammo??f.cell
    const lot=take(path+'.loose',origin,family,'loose',spec.loose)
    check(lot.family===family&&lot.variant===family)
   }
  }
 }
 check(!slots.size&&grantBudget(R,grants).remaining>=0)
 let remaining=c.pack.contentsBulk*R.policy.lightPerBulk,mounted=0
 const custom=plan.packing===null?null:new Map(plan.packing)
 const manual=plan.mounts===null?null:new Set(plan.mounts)
 for(const [r,line,total,split] of roots.sort(([a],[b])=>Number(a.id)-Number(b.id))){
  const {fit,mountable}=handling(c,plan.species,c.items[r.id])
  check(r.fit===fit&&r.mountable===(fit?mountable:undefined))
  const mount=fit&&mountable&&(manual?manual.delete(r.slot):mounted<c.handling.ponyMountSlots)?++mounted:null
  check(r.mount===mount&&r.equipped===(mount!==null||r.slot==='armor.0'))
  const item=c.items[r.id]
  const eligible=fit&&!!r.light&&!r.equipped&&r.kind==='item'&&!item.armorSkill&&!item.skill
  check(r.packable===(eligible?true:undefined))
  const packed=eligible?packCount(c,custom,r,total,remaining):0
  if(eligible)custom?.delete(r.slot)
  check(packed>=0&&packed<=total&&r.count===(packed||total)&&r.container===(packed?bag.serial:undefined))
  remaining-=packed*(r.light??0)
  if(split){
   const {serial,slot,count,container,...base}=r
   check(canon(split)===canon({...base,packable:false,serial:split.serial,slot:slot+'.outside',count:total-count}))
  }
 }
 check(!manual?.size&&!custom?.size&&mounted<=c.handling.ponyMountSlots&&remaining>=0)
 for(const r of rows){
  if(!['device','internal'].includes(r.kind))check(!('cell'in r)&&!('projectile'in r))
  if(r.kind!=='cell')check(!('shots'in r))
  if(!['magazine','belt','internal'].includes(r.kind))check(!('rounds'in r))
  if(r.kind!=='item')check(!('container'in r))
 }
 return true
}
export function summarize(R,x,actor,plan,rows,withdrawal=null){
 validateLedger(R,plan,rows)
 const {c,policy:p}=R,groups=new Map(),balances=new Map()
 let grossLight=0,packedLight=0
 for(const r of [...rows].sort((a,b)=>Number(a.id)-Number(b.id))){
  if(r.light){
   grossLight+=r.light*r.count
   if(r.container)packedLight+=r.light*r.count
  }
  if(!r.family)continue
  const n=r.rounds??r.count
  groups.set(r.family,(groups.get(r.family)??0)+n)
  if(c.ammo.cellUnitsPerLight[r.family])continue
  const balanceKey=typeof r.id==='string'&&r.id.startsWith('ammo:')?r.family+(typeof r.variant==='number'?' '+c.ammo.variantEvidence[r.variant].split(' - ')[0]:''):r.variant
  const b=balances.get(balanceKey)??{loaded:0,loose:0,total:0}
  b[r.rounds?'loaded':'loose']+=n;b.total+=n;balances.set(balanceKey,b)
 }
 for(const [name,n] of groups){
  const per=name===c.ammo.feedRules[1606].ammo?c.ammo.feedRules[1606].perLight:c.pools.ammoExpanded.find(a=>a.family===name)?.perLight
  grossLight+=Math.ceil(n/integer(per,1))
 }
 const armor=c.items[rows.find(r=>r.slot==='armor.0').id]
 const expr=/^AgiMod\s*([+−-]\d+)?$/.exec(armor.dodge)
 const derive=active=>deriveActor(R,c.species[x.species],actor.units,actor.points,x.traits,actor.careful,active,withdrawal)
 const pre=withdrawal?derive(false):actor
 const result=deriveLoad(R,{strength:pre.effectiveRaw[c.order.indexOf('STR')],donkey:x.species==='Donkey',perk:c.backgrounds[x.background].perk,hoarder:x.traits.includes(R.delta.hoarder.trait),grossLight,packedLight,worn:true,preLoadSpeeds:pre.preLoadSpeeds,preLoadDC:null})
 const effective=result.active?derive(true):pre
 const preLoadDC=expr?p.dcBase+effective.mods.AGI+Number((expr[1]??'0').replace('−','-'))+effective.training[armor.armorSkill].proficiency+effective.dcDelta:null
 const dt=typeof armor.dt==='number'?Math.max(x.traits.includes(592)?0:-Infinity,armor.dt+effective.dtDelta):null
 result.dodge=loadDodge(preLoadDC,result.clumsy)
 const checks={...effective.checks}
 for(const skill of c.load.affectedSkills)checks[skill]-=result.clumsy
 return {effective,balances:[...balances],groups:[...groups],dt,preLoadDC,checks,...result}
}
