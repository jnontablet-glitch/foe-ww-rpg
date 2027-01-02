import {itemView} from './inventory.mjs'
// Private calculation boundary. Never install this as an RPC dispatcher.
import {canon,digest,check,handle} from '../../core013/codec.mjs'
import {evaluateBuild} from './rules.mjs'
import {lineQuote,issueEquipment,planEquipment,receipt,summarize} from './gear.mjs'

const hash=x=>digest(canon(x))
export async function evaluateRevision(R,input,book,commit=false){
 const x=structuredClone(input),next=structuredClone(book)
 check(handle(next.draft)&&next.release===R.id&&canon(next.evidence)===canon(x.evidence))
 check(new Set(next.draws.map(d=>d.scope)).size===next.draws.length)
 const calls=[],active=[]
 async function run(name,args,work){
  const inputHash=await hash(args)
  const value=await work()
  calls.push({name,release:R.id,draft:next.draft,rev:x.rev,inputHash,outputHash:await hash(value)})
  return value
 }
 const actor=await run('evaluateBuild',x,()=>evaluateBuild(R,x))
 if(actor.status!=='evaluated')throw Error(actor.status)
 const plan=await run('planEquipment',[x,actor,next],()=>planEquipment(R,x,actor,(slot,pool)=>receipt(R,next,slot,pool,commit,active)))
 const rows=await run('issueEquipment',plan,()=>issueEquipment(R,plan))
 const summary=await run('summarize',[x,actor,plan,rows],()=>summarize(R,x,actor,plan,rows))
 return {actor,plan,rows,summary,active,book:next,calls}
}

// Serial and edge conversion for the private ledger, prior to Domain serialization.
export function mapLedger(rows,campaign,holder){
 check(handle(campaign)&&(holder==='map.visitor'||handle(holder))&&holder!==campaign)
 const owner=[campaign,holder],index=new Map()
 for(const {serial} of rows){
  check(Number.isInteger(serial)&&serial>0&&!index.has(serial))
  index.set(serial,[campaign,holder,serial])
 }
 return rows.map(({serial,...data})=>{
  const row={...data,idRef:index.get(serial),owner,holder:owner}
  for(const k of ['cell','projectile'])if(row[k]!=null){
   check(index.has(row[k]));row[k]=index.get(row[k])
  }
  return row
 })
}
// Reverse the campaign bijection against the verified source, without
// invoking either mapper. A reference must belong to this exact owner.
export function reverseItems(rows,mapped,campaign,holder,unpack){
 check(handle(campaign)&&(holder==='map.visitor'||handle(holder))&&holder!==campaign)
 const owner=canon([campaign,holder])
 const source=new Map(rows.map(r=>[r.serial,r])),remaining=new Set(source.keys())
 check(source.size===rows.length&&rows.length===mapped.length)
 function serial(ref){
  check(Array.isArray(ref)&&ref.length===3&&ref[0]===campaign&&ref[1]===holder)
  check(Number.isInteger(ref[2])&&ref[2]>0&&source.has(ref[2]))
  return ref[2]
 }
 for(const item of mapped){
  check(canon(item.owner)===owner)
  const restored=unpack(structuredClone(item),serial,owner)
  check(remaining.delete(restored.serial)&&canon(restored)===canon(source.get(restored.serial)))
 }
 check(!remaining.size)
}
export function checkMapping(rows,mapped,campaign,holder){
 reverseItems(rows,mapped,campaign,holder,({idRef,holder,owner,...row},serial,key)=>{
  check(canon(holder)===key)
  for(const k of ['cell','projectile'])if(row[k]!=null)row[k]=serial(row[k])
  return {...row,serial:serial(idRef)}
 })
}
function displayName(c,id){
 const record=c.inventory.ammo[id]??c.inventory.magazines[id]
 if(record)return record.label
 const item=c.items[id]
 if(item)return item.displayName??item.header.replace(/^>/,'').split(/\s+(?:[-—]\s+)?Cost:/)[0].trim()
 return c.pools.ammoExpanded.find(a=>'ammo:'+a.name===id)?.family??String(id)
}
const known=value=>({state:'known',value})
const meter=(current,capacity)=>({current:known(current),capacity:known(capacity)})
const na={state:'inapplicable'},unknown={state:'unknown'}
// Only verified calculations reach the private gear projection used by creator and self sheets.
export async function projectAuthorized(R,x,calculation,audience){
 if(audience==='observed')return {audience}
 check(audience==='creator'&&x.release===R.id&&x.rev===calculation.actor.rev)
 const proof=await evaluateRevision(R,x,calculation.book)
 for(const part of ['actor','plan','rows','summary','active'])check(canon(proof[part])===canon(calculation[part]))
 return projectEvaluated(R,x,proof)
}
// Only the evaluator's current in-memory result reaches this path. Imports use projectAuthorized.
export function projectEvaluated(R,x,proof){
 const {rows,summary}=proof,c=R.c
 const index=new Map(rows.map(r=>[r.serial,r.serial]))
 const feeds=[],items=[]
 for(const r of rows){
  const variant=r.contents&&!r.variant?Object.entries(r.contents).map(([k,n])=>displayName(c,k)+' ×'+n).join(', ')||'Empty':displayName(c,r.variant??r.id)
  const rounds=r.rounds!=null?known(meter(r.rounds,r.capacity)):na
  if(r.rounds!=null)feeds.push({kind:r.kind,label:variant,rounds:rounds.value})
  const gear=c.items[r.id],grip=gear?.grip
  const handling=r.fit===false?[]:[...(c.handling[grip]??[])]
  if(r.mount)handling.push('Mount '+r.mount)
  if(r.program)handling.push(c.spells[r.program].displayName)
  if(r.broken)handling.push('Broken')
  if(r.fit!==false&&c.species[x.species].natural&&c.handling.telekineticHold.includes(grip))handling.push('telekinetic hold')
  const applicable=r.condition!=null
  let projectileQuote=na
  if(r.rounds&&r.variant)projectileQuote=known(lineQuote(c,{id:r.variant,count:r.capacity}))
  items.push({...itemView(c,r.id),projectileQuote,ordinal:index.get(r.serial),label:displayName(c,r.id),quantity:r.count,unit:r.kind==='loose'?'unit':'item',
   equipped:r.equipped===undefined?unknown:known(r.equipped),condition:applicable?meter(r.condition,gear.durability):{current:na,capacity:na},
   feed:r.rounds!=null?known(variant):na,container:r.container?known(index.get(r.container)):na,installed:r.projectile?known(index.get(r.projectile)):na,
   powerCell:r.cell?known(index.get(r.cell)):na,handling,rounds,shots:r.shots?known(meter(r.shots,r.capacity)):na,
   bulk:r.light!=null?known(r.light+' Light'):unknown,rarity:r.rarity!=null?known(r.rarity):unknown,origin:r.origin})
 }
 const groups=new Map(),inventoryRows=[]
 for(const [i,r] of rows.entries()){
  const item=items[i],gear=c.items[r.id]
  if(!['item','loose'].includes(r.kind)||r.condition!=null||gear?.skill||gear?.armorSkill||r.equipped||r.program||r.mount||r.broken||r.shots!=null||r.rounds!=null||r.unique||r.treasure||gear?.unique||gear?.treasure||/treasure/i.test(item.category??'')){
   inventoryRows.push(item);continue
  }
  const {ordinal,quantity,...rest}=item
  const id=canon([r.kind,r.id,r.variant??null,r.container??null,rest])
  if(groups.has(id))groups.get(id).quantity+=quantity
  else{const group={...rest,quantity};groups.set(id,group);inventoryRows.push(group)}
 }
 return {inventoryRows,items,feeds,ammo:summary.balances.map(([id,counts])=>({label:displayName(c,id),...counts})),load:known(summary.load)}
}
