import {check,canon,digest} from '../../core013/codec.mjs'
import {integer} from './rules.mjs'

// Resolve only the historical parent draw or an explicit 015 stock identity.
export function roundKey(c,id){
 const {ammo}=c.inventory
 if(Object.hasOwn(ammo,id))return id
 if(typeof id==='number'&&Object.hasOwn(ammo,'i'+id))return 'i'+id
 if(typeof id==='string'&&id.startsWith('ammo:')){
  const hit=Object.keys(ammo).find(k=>ammo[k].default&&ammo[k].parent===id)
  check(hit)
  return hit
 }
}
export function detail(c,id){
 const d=c.inventory,a=d.ammo[id],m=d.magazines[id],i=d.items[id]
 if(a)return {category:'Ammunition',unit:'unit',lot:1,rarity:a.rarity,description:[a.family+' · '+a.perLight+' per Light',c.ammo.variantEvidence[a.effectSource]].filter(Boolean).join(' · '),compatible:[]}
 if(m)return {category:'Magazines',unit:'magazine',lot:1,capacity:m.capacity,description:'Empty · '+m.capacity+' rounds',compatible:m.compatible.map(k=>c.items[k].displayName)}
 const item=c.items[id]
 if(!i)return null
 return {category:item.skill||item.armorSkill||(c.food.portableRations===id?'Food':'Supplies'),unit:i.unit,lot:i.lot,
  description:Object.values(item.details??{}).join('\n'),compatible:(d.feeds[id]?.magazines??[]).map(k=>d.magazines[k].label)}
}
export function spellInfo(c,id){
 const {action,frequency,evidenceRange:[start,end]}=c.inventory.spells[id]
 const s=c.spells[id]
 const x=c.inventory.spellIndex[id],line=i=>c.spellEvidence[i]
 return {category:s.school,skill:s.skill,action,frequency:frequency??null,cost:s.cost,
  range:line(x.fields.Range),requirements:[line(x.fields.Duration),...Array.from({length:9},(_,i)=>line(2954+i))].join('\n'),effects:x.effects.map(line).join('\n'),
  description:Array.from({length:x.through-start+1},(_,i)=>line(start+i)).join('\n')}
}
// Start every revision from checked issuance. Draft transfers express desired totals, never deltas.
export function arrange(c,rows,orders=[]){
 const {ammo,feeds,magazines,allow}=c.inventory
 const slots=new Map(rows.map(r=>[r.slot,r]))
 const weapons=new Map(rows.filter(r=>feeds[r.id]?.magazines).map(r=>[r.slot,r]))
 for(const r of rows){
  if(r.kind==='magazine'&&!magazines[r.id]){
   const gun=weapons.get(r.slot.split('.feed.')[0])
   r.id=feeds[gun.id].defaultMagazine
   check(magazines[r.id].capacity===r.capacity)
  }
  if(r.kind==='cell'){
   r.variant=allow[r.family].find(k=>ammo[k].default)
   check(feeds[slots.get(r.slot.slice(0,-5)).id].cellOptions.includes(r.variant))
  }
  if(r.kind==='loose'||r.rounds){
   r.variant=roundKey(c,r.variant)??allow[r.family].find(k=>ammo[k].default)
   check(ammo[r.variant]?.family===r.family)
   if(r.kind==='loose')r.id=r.variant
  }
  if(r.rounds!=null)r.contents=r.rounds?{[r.variant]:r.rounds}:{}
 }
 const changed=new Set()
 for(const {target,source,count} of orders){
  const dst=slots.get(target),src=slots.get(source)
  check(dst&&(!source||src))
  if(weapons.has(target)){
   check(!changed.has(target)&&count===1)
   changed.add(target)
   check(source===null||src?.kind==='magazine'&&feeds[dst.id].magazines.includes(src.id))
   dst.projectile=src?.serial??null
  }else{
   check(src?.kind==='loose'&&dst.contents&&src.family===dst.family)
   const options=dst.kind==='magazine'?allow[dst.family]:dst.kind==='belt'?feeds[slots.get(target.split('.feed.')[0]).id].options:feeds[dst.id].options
   check(options.includes(src.variant))
   integer(count,1,Math.min(src.count,dst.capacity-dst.rounds))
   src.count-=count
   dst.rounds+=count
   dst.contents[src.variant]=(dst.contents[src.variant]??0)+count
   dst.variant=Object.keys(dst.contents).length===1?src.variant:null
  }
 }
 const installed=[...weapons.values()].map(r=>r.projectile).filter(v=>v!==null)
 check(new Set(installed).size===installed.length)
 return rows.filter(r=>r.count>0)
}
// The UI gets only draft-scoped choices, never writable row references.
export async function feedChoices(c,rows,ask,make){
 const {feeds,magazines,ammo,allow}=c.inventory
 const handles=new Map(await Promise.all(rows.filter(r=>r.family||feeds[r.id]?.magazines)
  .map(async r=>[r.slot,'u'+(await digest(canon([r.slot,r.id,r.variant??null]))).slice(0,24)])))
 const result=[]
 for(const r of rows){
  const mount=feeds[r.id]?.magazines
  const room=r.capacity-r.rounds
  if(!mount&&!(room>0))continue
  const options=mount?[make('empty','Remove magazine',null)]:[]
  const label=magazines[r.id]?.label??c.items[r.id]?.displayName??r.family
  for(const src of rows){
   if(mount?src.kind==='magazine'&&mount.includes(src.id)&&src.serial!==r.projectile:
      src.kind==='loose'&&src.family===r.family&&(feeds[r.id]?.options??allow[r.family]).includes(src.variant)){
    const title=mount?magazines[src.id].label:ammo[src.variant].label+' ×'+src.count
    options.push({...make(handles.get(src.slot),'#'+src.serial+' '+title,src.slot),maximum:mount?1:Math.min(room,src.count)})
   }
  }
  if(!options.length)continue
  const picks=ask('load','pack',(mount?'install.':'fill.')+handles.get(r.slot),
   (mount?'Install in ':'Load ')+label+' #'+r.serial,options,0,mount?1:options.length,mount?1:room)
  for(const p of picks)result.push({target:r.slot,source:p.value,count:p.quantity})
 }
 return result
}

// Display metadata is issued by the worker. Numeric quantities and prices stay structured.
export function itemView(c,id){
 const info=detail(c,id)
 if(!info)return {info:null,category:'Equipment',detail:'',soundCategory:null}
 const item=c.items[id]
 const soundCategory=item?.armorSkill?'apparel':({'Small Guns':'smallArms','Big Guns':'heavyArms','Melee Weapons':'melee'})[item?.skill]??null
 const description=[info.description,info.compatible.length?'Compatible with '+info.compatible.join(', '):''].filter(Boolean).join(' · ')
 return {info,category:info.category,detail:description,soundCategory}
}
export function spellView(c,id){
 const info=spellInfo(c,id)
 return {info,school:info.category,detail:[info.cost,info.frequency,info.description].filter(Boolean).join(' · ')}
}
