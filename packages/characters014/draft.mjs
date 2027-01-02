import {itemView,spellView,feedChoices} from './inventory.mjs'
import {pool} from '../characters013/service.mjs'
export function healthMeter(current,capacity){
 const result={current:known(current),capacity:known(capacity)}
 pool(result)
 return result
}
import {canon,check,limit,digest} from '../../core013/codec.mjs'
import {skillBudget,resolvedPerk,learningBudget,allocate,backgroundStage,evaluateBuild,eligible,trainingPoints} from './rules.mjs'
import {equipmentSlots,lineQuote,summarize,settleBasket,grantBudget} from './gear.mjs'
import {evaluateRevision,projectEvaluated} from './service.mjs'
const known=value=>({state:'known',value}),pending={state:'pending'},na={state:'inapplicable'}
const meter=n=>({current:known(n),capacity:known(n)})
const row=(label,detail)=>({label,detail})
const amount=n=>known({numerator:n,denominator:1})
const budget=(key,label,unit,n,used)=>({key,label,unit,available:amount(n),used:amount(used),remaining:amount(n-used)})
const cmp=(a,b)=>a<b?-1:a>b?1:0
export const speciesOptions=R=>Object.values(R.c.species).map(r=>'s'+r.paragraph).sort()
export function backgrounds(R,species){
 return Object.keys(R.c.backgrounds).filter(id=>!R.c.backgrounds[id].requires||R.c.backgrounds[id].requires===species).map(id=>'b'+id).sort()
}
export function speciesName(R,key){return Object.keys(R.c.species).find(s=>'s'+R.c.species[s].paragraph===key)}
function learningRows(c,x,prices){
 return x.spells.map(n=>({option:'s'+n,label:c.spells[n].displayName,cost:Object.hasOwn(prices,n)?known(prices[n]):pending}))
}
function blank(x){
 const {name,age,sex}=x
 return {equipmentSlots:pending,learningQuotes:[],name,age,sex,species:pending,body:pending,size:pending,background:pending,level:pending,xp:pending,scores:[],skills:[],leadership:pending,
 hp:{current:pending,capacity:pending},sp:pending,naturalCasting:pending,clumsy:pending,preLoadDC:pending,rates:[],actions:pending,dodge:pending,dt:pending,
 features:[],traits:[],perks:[],spells:[],defenses:[],effects:[],obligations:[],items:[],load:pending,feeds:[],ammo:[],caps:pending,incomplete:[]}
}
async function project(R,x,calc,current=calc.summary,currentHP=calc.actor.hp){
 const s=current,{actor:base,plan}=calc,c=R.c,b=c.backgrounds[x.background],race=c.species[x.species]
 const a=s.effective
 const gear=projectEvaluated(R,x,calc)
 const line=i=>c.sourceLines[i].trim()
 const obligations=[],effects=[]
 for(const id of a.suppressBenefits)effects.push(row(c.traits[id].name,'Opposite benefit suppressed. Penalty retained.'))
 const {technicalEducation,carefulTraining}=R.delta.stableBred
 if(x.specialty===technicalEducation.selector)effects.push(row('Technical Education',line(x.specialty)+' · Lore, deferred until AI integration'))
 if(a.careful)effects.push(row('Careful Training',a.careful+' +'+carefulTraining.effect.add+' to checks'))
 if(s.active)effects.push(row('Hoarder',c.order.map((k,i)=>k+' '+a.effectiveRaw[i]).join(', ')))
 if(plan.hooks.objective)obligations.push(row('Objective',line(plan.hooks.objective)))
 if(plan.hooks.debt)obligations.push(row('Debt',plan.hooks.debt+' caps'))
 if(plan.hooks.mail)obligations.push(row('Mail',plan.hooks.mail.pending+' pending'))
 if(plan.hooks.familyIntroduction)obligations.push(row('Family introduction','Available'))
 if(plan.hooks.chem)obligations.push(row('Addiction',c.items[plan.hooks.chem].displayName))
 return {...blank(x),...gear,equipmentSlots:known(equipmentSlots(c,x.species)),learningQuotes:learningRows(c,x,base.learningCosts),load:known(s.load),species:known(x.species),background:known(b.name),body:{state:'unknown'},size:known(a.size),
 level:known(c.formulas.identity.level),xp:known(c.formulas.identity.xp),leadership:known(a.leadership),
 scores:c.order.map((ability,i)=>({ability,raw:known(a.raw[i]),baseMod:known(base.mods[ability]),effectiveMod:known(a.mods[ability])})),
 skills:Object.keys(c.skills).map(label=>({label,points:known(a.points[label]??0),tier:known(a.training[label].tier??'Untrained'),
 baseline:known(base.totalsBeforeEffects[label]),effects:[row('Check',String(s.checks[label]))]})),
 hp:healthMeter(currentHP,a.hp),sp:a.natural?known(meter(a.sp)):na,naturalCasting:known(a.natural),actions:known(a.actions),
 rates:s.speeds.map((n,i)=>({mode:i?'flight':'ground',preLoadFeet:known(a.preLoadSpeeds[i]),feet:known(n),restriction:na})),
 preLoadDC:s.preLoadDC===null?na:known(s.preLoadDC),dodge:s.dodge===null?na:known(s.dodge),dt:s.dt===null?na:known(s.dt),clumsy:known(s.clumsy),
 features:race.features.map(i=>row(x.species,line(i))),traits:x.traits.map(i=>row(c.traits[i].name,c.traits[i].lines.map(line).filter(t=>!a.suppressBenefits.includes(i)||!/^Benefits?:/.test(t)).join(' '))),
 perks:resolvedPerk(b,x.specialty)==null?[]:[row(b.name,line(resolvedPerk(b,x.specialty)))],effects,
 spells:base.spells.map(i=>({label:c.spells[i].displayName,...spellView(c,i)})),obligations,caps:known(plan.wallet)}
}
// Read-only release data. The client loads one table instead of receiving it in every proposal and receipt.
export function staticOptions(R){
 const {c}=R
 return {release:R.id,stock:Object.entries(c.inventory.stock).map(([key,value])=>({
  key,label:(c.inventory.ammo[value]??c.inventory.magazines[value]??c.inventory.items[value]).label,
  help:'',enabled:true,reason:null,...itemView(c,value),unitPrice:c.pools.children[value]?pending:known(lineQuote(c,{id:value,count:1}).unit)
 })),spells:Object.fromEntries(Object.keys(c.spells).map(id=>['s'+id,spellView(c,id)]))}
}
export async function draftView(R,d,book,commit=false){
 const {c}=R,{name,sex,age,picks}=d.choices
 check(d.release===R.id&&d.draft===book.draft&&book.release===R.id)
 const cartQuotes=[],issues=[],slots=[],kept=[],budgets=[],nodes=new Map()
 const problem=(node,slot,message,code='required')=>issues.push({node,slot,message,code,decision:null})
 const make=(key,label,value,enabled=true)=>({key,label,value,enabled})
 // Read-only presentation strings from the same catalog as the active draft.
 function optionHelp(field,value){
  const line=n=>c.sourceLines[n]?.trim()??''
  if(field==='traits')return c.traits[value].lines.map(line).join('\n')
  if(field==='species'){
   const r=c.species[value]
   return [r.size+' · '+r.hpEntry+' racial HP · '+r.speedsFt.join(' / ')+' ft',
    'Bonuses · '+r.up.join(', '),'Penalties · '+r.down.join(', '),...r.features.map(line)].join('\n')
  }
  if(field==='background'){
   const b=c.backgrounds[value]
   const description=line(value+1).replace(/^.*?Description:\s*/,'')
   return [description,b.chooseOne.length?'Perk choices · '+b.chooseOne.map(n=>line(n).split(':')[0]).join(' / '):line(b.perk),
    b.gearAlternatives.length?'Equipment choice required':'',b.caps+' caps'].filter(Boolean).join('\n')
  }
  if(field==='specialty'||field===R.delta.binding.specialty.field)return line(value)
  return ''
 }
 function ask(node,field,slot,title,options,min=1,max=1,quantityMax=1){
  limit(slots.length<256&&options.length<=8192)
  check(!nodes.has(slot));nodes.set(slot,node)
  const matching=picks.filter(z=>z.field===field&&z.slot===slot)
  const result=[]
  for(const p of matching){
   const o=options.find(t=>t.key===p.option)
   if(!o?.enabled)continue
   check(p.quantity<=(o.maximum??quantityMax))
   result.push({value:o.value,quantity:p.quantity,key:p.option})
   kept.push(p)
  }
  check(result.length<=max)
  if(result.length<min)problem(node,slot,'Choose '+title+'.')
  slots.push({node,field,slot,title,min,max,quantityMin:1,quantityMax,options:slot==="purchase"?[]:options.map(({key,label,enabled,reason,value,maximum})=>({key,label,help:optionHelp(field,value),enabled,
   ...(maximum?{maximum}:{}),
   ...(field==='buy'?{...itemView(c,value),unitPrice:c.pools.children[value]?pending:known(lineQuote(c,{id:value,count:1}).unit)}:{}),
   reason:enabled?null:reason??'Unavailable for this build'}))})
  return result
 }
 const oneOptional=(...args)=>ask(...args,0,1)[0]?.value
 const one=(...args)=>ask(...args)[0]?.value
 const skills=Object.keys(c.skills)
 const skill=names=>Object.entries(R.delta.binding.skillOptions).filter(([,k])=>names.includes(k)).map(([key,k])=>make(key,k,k))
 const abilities=c.order.map(k=>make(k.toLowerCase(),k,k))
 const species=one('species','species','species','species',speciesOptions(R).map(k=>make(k,speciesName(R,k),speciesName(R,k))))
 let alloc
 try{alloc=allocate(R,species??null,book.evidence)}
 catch{problem('allocation',null,'Allocation conflicts with species. Adjust points or restart.','conflict');alloc=allocate(R,null,{method:'buy',steps:[]})}
 const background=species?one('background','background','background','background',backgrounds(R,species).map(k=>make(k,c.backgrounds[k.slice(1)].name,Number(k.slice(1))))):undefined
 const b=c.backgrounds[background]
 let sheet=blank(d.choices),afterBackground=pending,settlement=pending,calc=null,dead=false
 if(species){sheet.species=known(species);sheet.equipmentSlots=known(equipmentSlots(c,species))}
 const fixedSkills=[];let skillPool=null
 const x={name,sex,age,release:R.id,rev:d.rev,evidence:book.evidence,species,background,free:[],branch:[],investment:[],specialty:null,gear:null,spells:[],options:{},purchase:[],traits:[],gift:[],penalties:[]}
 if(b){
  sheet.background=known(b.name)
  const group='b'+background
  for(const [i,k] of b.boostSlots.entries())if(k==='*'){
   const v=one('background','free',group+'.free'+i,'ability boost '+(i+1),abilities.filter(a=>background!==296||!x.free.includes(a.value)))
   if(v)x.free.push(v)
  }
  if(b.minusTwoChoices)x.penalties=ask('background','penalty',group+'.penalty','penalties',abilities,b.minusTwoChoices,b.minusTwoChoices).map(o=>o.value)
  const stage=!issues.length?backgroundStage(R,x,alloc):null
  if(stage)afterBackground=known(stage.afterBackground)
  for(const {slot:i,oneOf,rank,kind} of c.inventory.trainingGrants[background]){
   if(kind==='fixed')fixedSkills.push(rank+' · '+oneOf[0])
   if(kind==='complement'&&x.branch.length)fixedSkills.push(rank+' · '+b.training[0].oneOf.find(n=>n!==x.branch[0]))
   if(kind!=='restricted')continue
   const v=one('training','branch',group+'.branch'+i,rank+' skill '+(i+1),skill(oneOf))
   if(v)x.branch.push(v)
  }
  x.traits=ask('traits','traits','traits','traits',Object.entries(c.traits).map(([k,v])=>make(Object.keys(R.delta.binding.trait).find(key=>R.delta.binding.trait[key]===+k)??'t'+k,v.name,+k)),...c.formulas.startingTraits).map(o=>o.value)
  if(x.traits.includes(553))x.gift=ask('traits','gifted','gifted','Gifted abilities',abilities,2,2).map(o=>o.value)
  nodes.set('skills','skills')
  x.investment=picks.filter(z=>z.field==='investment'&&z.slot==='skills'&&Object.hasOwn(c.skillKeys,z.option))
  kept.push(...x.investment)
  if(!issues.length){
   const {available,spent}=skillBudget(R,x,alloc),remaining=available-spent
   const totals=trainingPoints(c,x)
   if(remaining<0)problem('skills','skills','Refund excess skill points.','budget')
   const rows=Object.entries(c.skillKeys).map(([option,label])=>{
    const own=x.investment.find(v=>v.option===option)?.quantity??0
    const points=totals[label]??0,rank=c.tiers.findLast(t=>t[2]<=points)?.[0]??'Untrained',next=c.tiers.find(t=>t[2]>points)
    const edit=delta=>({kind:'skill',option,delta})
    return {label,points,rank,progression:next?next[0]+' at '+next[2]:'Maximum',constraint:points>own?(points-own)+' locked':'',increase:remaining>0&&next?edit(1):null,decrease:own?edit(-1):null}
   })
   skillPool={available,spent,remaining,rows,reason:remaining>0?remaining+' unspent points will be forfeited at completion.':''}
  }
  const {binding,stableBred}=R.delta
  if(background===stableBred.background){
   const spec=binding.specialty
   x.specialty=one('background',spec.field,spec.slot,'Stable-Bred benefit',Object.entries(spec.options).map(([key,n])=>make(key,c.sourceLines[n].split(':')[0],n)))
   if(x.specialty===stableBred.carefulTraining.selector){
    const p=stableBred.carefulTraining.parameter
    let valid=[]
    try{valid=eligible(R,trainingPoints(c,x))}catch{problem('skills',null,'Complete training choices.')}
    if(!valid.length)problem('skills',p.slot,'No eligible trained skills.','ineligible')
    const k=one('skills',p.field,p.slot,'trained skill',valid.map(([key,v])=>make(key,v,key)))
    if(k)x.careful=[{field:p.field,slot:p.slot,option:k,quantity:p.quantity}]
   }
  }else if(b.chooseOne.length)x.specialty=one('background','specialty',group+'.specialty','specialty',b.chooseOne.map(n=>make('f'+n,c.sourceLines[n].split(':')[0],n)))
  if(x.specialty===432)x.drill=one('skills','parameter','drill','weapon drills',skill(c.backgrounds[425].training[1].oneOf))
  if(b.gearAlternatives.length)x.gear=one('kit','weapon',group+'.gear','equipment',b.gearAlternatives.map(id=>make('w'+id,c.items[id]?.displayName??id,id)))
  if(background===457)x.goods=Object.fromEntries(ask('kit','buy','debtor','granted goods',c.pools.debtorGoods.map(id=>make('i'+id,c.items[id].displayName,id)),0,c.pools.debtorGoods.length,8192).map(o=>[o.value,o.quantity]))
  if(x.goods){
   const {available,used,remaining}=grantBudget(R,x.goods)
   budgets.push(budget('debtor.goods','Debtor goods','caps',available,used))
   if(remaining<0)problem('kit','debtor','Granted goods exceed '+available+' caps.','budget')
  }
  const race=c.species[species]
  if(race.natural&&(background===402||background===354&&skillPool?.rows.some(r=>['Sorcery','Spellcraft'].includes(r.label)&&r.points))){
   const ids=background===354?c.magic.basic:c.magic.naturalIds.filter(n=>!race.spellRefs.includes(n)&&n!==4151)
   x.spells=ask('spellbook','spells',group+'.learn','spells',ids.map(n=>make('s'+n,c.spells[n].displayName,n)),background===354?1:0,background===354?1:ids.length).map(o=>o.value)
   for(const n of x.spells){
    const r=c.magic.variable[n]
    if(!r)continue
    const slot='spell.s'+n
    if(r.additionalInclusive)x.options[n]=one('spellbook','parameter',slot,'additional points',Array.from({length:r.additionalInclusive[1]+1},(_,v)=>make('p'+v,String(v),v)))
    else if(r.establish)x.options[n]=one('spellbook','parameter',slot,'mode',['establish','recall'].map(v=>make(v,v,v)))
    else x.options[n]=ask('spellbook','parameter',slot,'known components',[...race.spellRefs,4151,...x.spells].filter(k=>k!==n&&c.spells[k].skill==='Spellcraft').map(k=>make('s'+k,c.spells[k].displayName,k)),r.knownSpellcraft,r.knownSpellcraft).map(o=>o.value)
   }
  }
  sheet.learningQuotes=learningRows(c,x,{})
  let balance=null
  const learnSlot=group+'.learn'
  const over=()=>problem('spellbook',learnSlot,'Learning costs exceed the available budget of '+balance.available+' SP.','budget')
  const stock=Object.entries(c.inventory.stock).map(([key,id])=>make(key,
   (c.inventory.ammo[id]??c.inventory.magazines[id]??c.inventory.items[id]).label,id))
  for(const {key,value:id,quantity:count} of ask('cart','buy','purchase','purchases',stock,0,stock.length,8192)){
   const line={key,id,count},child=c.pools.children[id],dart=c.ammo.feedRules[id]?.dartRefs
   if(child?.rarity)line.rarity=one('cart','parameter',key+'.rarity','rarity',Array.from({length:child.rarity[1]},(_,i)=>make('r'+(i+1),String(i+1),i+1)))
   if(child?.capsPerSP)line.program=one('cart','parameter',key+'.program','program',c.magic.naturalPriced.map(i=>make('s'+i,c.spells[i].displayName,i)))
   if(dart)line.dart=one('cart','parameter',key+'.load','loaded dart',dart.map(i=>make('i'+i,c.items[i].displayName,i)))
   const incomplete=issues.some(i=>i.slot?.startsWith(key+'.'))
   const label=stock.find(o=>o.key===key).label
   cartQuotes.push({option:key,label,quote:incomplete?pending:known(lineQuote(c,line))})
   x.purchase.push(line)
  }
  if(!issues.some(i=>i.node==='cart')){
   try{settlement=known(settleBasket(R,x.purchase,b.caps))}
   catch(e){
    if(e.message!=='invalid')throw e
    problem('cart','purchase','The purchase exceeds available funds.','budget')
   }
  }
  if(!issues.length){
   try{
    x.purchase.sort((a,b)=>cmp(a.key,b.key))
    for(const k of ['traits','gift','spells','penalties'])x[k].sort((a,b)=>typeof a==='number'?a-b:cmp(a,b))
    const actor=evaluateBuild(R,x,(prices,limit)=>{
     sheet.learningQuotes=learningRows(c,x,prices)
     balance=limit
    })
    if(actor.status==='deadOnArrival')dead=true
    if(actor.status!=='evaluated')problem('stats',null,'Health or condition prevents completion.','ineligible')
    else{
     calc=await evaluateRevision(R,x,book,commit)
     const layout=calc.rows.filter(r=>r.packable||r.mountable)
     const packs=[],mounts=[]
     for(const r of layout){
      const key='u'+(await digest(canon([r.slot,r.id,r.rarity??null]))).slice(0,24)
      const label=c.items[r.id].displayName
      const o=make(key,label,r.slot)
      if(r.packable)packs.push(o)
      if(r.mountable)mounts.push(o)
     }
     const mode=oneOptional('load','pack','pack.mode','packing',[make('auto','Automatic','auto'),make('manual','Choose contents','manual')])
     if(mode==='manual')x.packing=ask('load','pack','pack.items','Saddlebags contents',packs,0,packs.length,8192).map(o=>[o.value,o.quantity])
     if(mounts.length){
      const mount=oneOptional('load','pack','mount.mode','mounts',[make('auto','Automatic','auto'),make('manual','Choose weapons','manual')])
      if(mount==='manual')x.mounts=ask('load','pack','mount.items','mounted weapons',mounts,0,c.handling.ponyMountSlots).map(o=>o.value)
     }
     x.orders=await feedChoices(c,calc.rows,ask,make)
     if(x.packing||x.mounts||x.orders.length)calc=await evaluateRevision(R,x,calc.book)
     if(balance){
      balance=learningBudget(actor.learningCosts,calc.summary.effective.sp)
      if(balance.remaining<0)over()
     }
     sheet=await project(R,x,calc)
     settlement=known(calc.plan.settlement)
     budgets.push(budget('allowance','Allowance','caps',c.formulas.allowanceCaps,calc.plan.settlement.allowanceUsed),budget('wallet','Personal','caps',b.caps,calc.plan.settlement.personalUsed))
     if(calc.summary.blocked)problem('load',null,'Hard carrying limit exceeded.','budget')
    }
   }catch(e){
    if(e.message==='pending')problem('receipts',null,'Grant will be drawn on confirmation.','decision')
    else if(e.message==='invalid'&&balance?.remaining<0)over()
    else if(e.message==='invalid'&&x.orders?.length)problem('load',null,'Check quantities, compatible feeds and installed magazines.','conflict')
    else if(e.message==='invalid')problem('review',null,'Check skill choices, spells, equipment and funds.','conflict')
    else throw e
   }
  }
  if(race.natural&&background===402){
   budgets.push(balance?budget('learning','Spell learning','SP',balance.available,balance.used):
    {key:'learning',label:'Spell learning',unit:'SP',available:pending,used:pending,remaining:pending})
  }
 }
 const removed=picks.filter(z=>!kept.includes(z))
 kept.sort((a,b)=>R.nodes.indexOf(nodes.get(a.slot))-R.nodes.indexOf(nodes.get(b.slot))||cmp(a.field,b.field)||cmp(a.slot,b.slot)||cmp(a.option,b.option))
 const choices={name,sex,age,picks:kept}
 sheet.incomplete=issues.map(i=>i.message)
 const permitted=['Propose','Randomize','Restart','Preview','Cancel']
 if(book.evidence.method==='roll'&&alloc.remaining)permitted.push('Reroll')
 const view={skillPool,fixedSkills,draft:d.draft,rev:d.rev,rules:R.id,permitted,choices,scores:alloc.scores,afterAllocation:species?known(alloc.afterAllocation):pending,
 afterBackground,slots,budgets,cartQuotes,settlement,issues,removed,sheet}
 return {view,dead,calc,x,book:calc?.book??book,ready:!!calc&&!issues.length&&!removed.length}
}

export async function inWorld(R,source,active){
 const {x,calc}=source
 if(!active)return {sheet:source.view.sheet,summary:calc.summary}
 const effect=R.withdrawal[calc.plan.hooks.chem]
 check(effect)
 const summary=summarize(R,x,calc.actor,calc.plan,calc.rows,effect)
 if(summary.blocked||summary.effective.actions<1)throw Error('blockedStart')
 const sheet=await project(R,x,calc,summary)
 sheet.effects.push(row('Withdrawal',effect.line))
 return {sheet,summary}
}
