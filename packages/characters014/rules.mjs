import {check,keys,canon} from '../../core013/codec.mjs'
export function integer(x,min=0,max=2147483647){
 check(Number.isInteger(x)&&!Object.is(x,-0)&&x>=min&&x<=max)
 return x
}
const unique=xs=>check(Array.isArray(xs)&&new Set(xs).size===xs.length)
const modifier=n=>Math.floor((n-10)/2)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
export function allocate({c,policy:p},species,e){
 const race=species===null?{up:[],down:[]}:c.species[species],order=c.order,b=c.formulas.buy
 check(race)
 const base=order.map(()=>b.base)
 let remaining
 if(e.method==='roll'){
  keys(e,['method','initial','replacements'])
  const face=a=>{check(Array.isArray(a)&&a.length===3);return sum(a.map(v=>integer(v,1,p.die)))}
  check(e.initial.length===order.length&&e.replacements.length<=p.rerolls)
  e.initial.forEach((a,i)=>base[i]=face(a))
  for(const r of e.replacements){
   keys(r,['ability','faces'])
   check(order.includes(r.ability))
   base[order.indexOf(r.ability)]=face(r.faces)
  }
  remaining=p.rerolls-e.replacements.length
 }else{
  keys(e,['method','steps'])
  check(e.method==='buy'&&Array.isArray(e.steps))
  remaining=b.initialPool
 }
 const afterAllocation=order.map((k,i)=>Math.max(b.min,base[i]+p.step*(Number(race.up.includes(k))-Number(race.down.includes(k)))))
 const possible=(i,d)=>remaining>=d&&afterAllocation[i]+b.rawStep*d>=b.min&&afterAllocation[i]+b.rawStep*d<=b.max
 for(const step of e.steps??[]){
  keys(step,['ability','delta'])
  const i=order.indexOf(step.ability),d=step.delta
  check(i>=0&&(d===-1||d===1)&&possible(i,d))
  base[i]+=b.rawStep*d;afterAllocation[i]+=b.rawStep*d;remaining-=d
 }
 const scores=e.method==='roll'?{...e,remaining,base}:{method:e.method,initialPool:b.initialPool,remaining,
  canAdd:order.filter((_,i)=>possible(i,1)),canRefund:order.filter((_,i)=>possible(i,-1))}
 return {base,remaining,afterAllocation,scores}
}
export function learningBudget(prices,available){
 const used=sum(Object.values(prices))
 return {used,available,remaining:available-used}
}
function learn(c,x,race,points,sp,report){
 const m=c.magic,known=[...race.spellRefs],prices={},active=new Set()
 unique(x.spells)
 if(race.natural&&x.background===413&&points.Spellcraft)known.push(3205)
 const magician=race.natural&&x.background===402
 if(magician)known.push(4151)
 const stable=race.natural&&x.background===354&&(points.Spellcraft||points.Sorcery)
 if(!magician)check(stable&&m.basic.length?x.spells.length===1&&m.basic.includes(x.spells[0]):!x.spells.length)
 keys(x.options,x.spells.filter(k=>m.variable[k]).map(String))
 function cost(id){
  check(!active.has(id)&&c.spells[id]&&(known.includes(id)||x.spells.includes(id)))
  if(Object.hasOwn(prices,id))return prices[id]
  active.add(id)
  const rule=m.variable[id],param=x.options[id]
  let price=c.spells[id].sp
  if(rule?.additionalInclusive)price=rule.base+integer(param,...rule.additionalInclusive)
  if(rule?.establish){check(['recall','establish'].includes(param));price=rule[param]}
  if(rule?.knownSpellcraft){
   unique(param);check(param.length===rule.knownSpellcraft)
   price=rule.base
   for(const other of param){
    const n=cost(other),s=c.spells[other]
    check(s.skill==='Spellcraft'&&n<=rule.maxEach)
    if(rule.maxActionsEach)check(!s.header.includes('Reaction')&&integer(s.header.slice(1).split('>').length-1,1,rule.maxActionsEach))
    price+=n
   }
  }
  active.delete(id)
  return integer(price)
 }
 for(const id of x.spells){
  check(m.naturalIds.includes(id)&&!known.includes(id))
  prices[id]=cost(id)
 }
 const balance=magician?learningBudget(prices,sp):null
 report?.(prices,balance)
 if(balance)check(balance.remaining>=0)
 return {learningCosts:prices,spells:[...new Set([...known,...x.spells])].sort((a,b)=>a-b)}
}
function whole(u,p){return u-Math.ceil(Math.max(0,u-p.cap)/2)}
export function effectiveScores(R,raw,active){
 const {floor,add}=R.delta.hoarder.effect
 return raw.map(value=>active?Math.max(floor,value+add):value)
}
export function deriveActor(R,race,units,points,traits,careful=null,active=false,temporary=null){
 const {c,policy:p}=R
 const raw=units.map(u=>whole(u,p))
 const creditHalfUnits=units.map(u=>Math.max(0,u-p.cap)%2)
 const effectiveRaw=effectiveScores(R,raw,active).map((n,i)=>Math.max(c.formulas.buy.min,n+(temporary?.raw[c.order[i]]??0)))
 const modifiers=values=>Object.fromEntries(c.order.map((k,i)=>[k,modifier(values[i])]))
 const permanent=modifiers(raw),mods=modifiers(effectiveRaw)
 // The creation baseline survives temporary penalties. Only a higher effective END modifier adds capacity.
 check(R.delta.hp.hpModifierSource==='higher-of-permanent-and-effective')
 const hp=race.hpEntry+Math.max(permanent.END,mods.END)
 const totalsBeforeEffects={},training={}
 for(const [name,k] of Object.entries(c.skills)){
  const t=c.tiers.findLast(t=>(points[name]??0)>=t[2])
  training[name]={tier:t?.[0]??null,proficiency:t?t[1]+mods.LCK:0}
  totalsBeforeEffects[name]=mods[k]+training[name].proficiency
 }
 const delta=field=>sum(traits.map(id=>p.trait[id]?.[field]??0))
 const checks={}
 for(const [name,ability] of Object.entries(c.skills)){
  const specific=sum(traits.map(id=>p.trait[id]?.skills?.[name]??0))
  checks[name]=totalsBeforeEffects[name]+delta('checks')+specific+delta(ability)+(careful===name?R.delta.stableBred.carefulTraining.effect.add:0)
 }
 const natural=race.natural
 const sp=natural?Math.max(1,mods.INT*race.raceFactor*(traits.includes(520)?c.owner.traitSP[c.traits[520].name]:1)):null
 const suppressed=c.oppositePairs.filter(pair=>pair.every(id=>traits.includes(id))).flat()
 return {raw,units,effectiveRaw,careful,mods,points,training,totalsBeforeEffects,creditHalfUnits,natural,sp,hp,
  checks,leadership:checks.Leadership,preLoadSpeeds:race.speedsFt.map(v=>Math.max(c.load.minimumFt,v+delta('speed')+(temporary?.movement??0))),
  size:traits.includes(526)?'Small':race.size,dcDelta:delta('dc'),dtDelta:delta('dt'),
  suppressBenefits:suppressed,retainPenalties:traits,
  actions:p.actionBase+Math.floor(Math.max(0,effectiveRaw[c.order.indexOf('AGI')]-c.formulas.buy.base)/p.actionStep)+delta('actions')+(temporary?.actions??0)}
}
export function normalizeIdentity(c,{name,age,sex}){
 const rule=c.formulas.identity
 check(typeof name==='string'&&name.isWellFormed()&&!/[\p{Cc}\p{Bidi_Control}]/u.test(name))
 const normalized=name.normalize('NFC').trim()
 check(normalized.length&&new TextEncoder().encode(normalized).length<=128&&rule.sex.includes(sex))
 integer(age,...rule.ageInclusive)
 return normalized
}
export function backgroundStage({c,policy:p},x,a){
 const b=c.backgrounds[x.background]
 const units=[...a.afterAllocation]
 function change(k,n){const i=c.order.indexOf(k);check(i>=0);units[i]+=n}
 let i=0
 for(const k of b.boostSlots)change(k==='*'?x.free[i++]:k,p.step)
 for(const k of x.penalties)change(k,-p.step)
 const clamp=()=>units.forEach((u,j)=>units[j]=Math.max(1,u))
 clamp()
 const afterBackground=units.map(u=>whole(u,p))
 return {units,afterBackground}
}
export function trainingPoints(c,x){
 const b=c.backgrounds[x.background]
 const points={},granted=[]
 function grant(name,rank){
  check(Object.hasOwn(c.skills,name))
  points[name]=(points[name]??0)+c.tiers.find(t=>t[0]===rank)[2]
  granted.push(name)
 }
 let i=0
 check(!Object.hasOwn(x,'extra')&&Array.isArray(x.investment))
 const grants=c.inventory.trainingGrants[x.background]
 for(const {oneOf,rank,kind} of grants){
  if(kind==='free')continue
  let name=oneOf[0]
  if(kind==='complement')name=grants[0].oneOf.find(k=>k!==granted[0])
  if(kind==='restricted'){name=x.branch[i++];check(oneOf.includes(name))}
  grant(name,rank)
 }
 check(i===x.branch.length)
 unique(x.investment.map(p=>p.option))
 for(const p of x.investment){
  keys(p,['field','slot','option','quantity'])
  const name=c.skillKeys[p.option]
  check(p.field==='investment'&&p.slot==='skills'&&Object.hasOwn(c.skillKeys,p.option))
  points[name]=(points[name]??0)+integer(p.quantity,1,110)
 }
 return points
}
export function eligible(R,points){
 const min=R.c.tiers.find(t=>t[0]===R.delta.stableBred.carefulTraining.parameter.minimumPermanentTier)[2]
 return Object.entries(R.delta.binding.skillOptions).filter(([,skill])=>(points[skill]??0)>=min)
}
export function checkSpecialty(R,x,points){
 const rule=R.delta.stableBred.carefulTraining,p=rule.parameter
 if(x.specialty!==rule.selector){check(!x.careful?.length);return null}
 const options=eligible(R,points)
 if(!options.length)throw Error('no eligible trained skills')
 check(x.background===R.delta.stableBred.background&&x.careful?.length===p.count)
 const [pick]=x.careful
 keys(pick,['field','slot','option','quantity'])
 check(pick.field===p.field&&pick.slot===p.slot&&pick.quantity===p.quantity)
 const selected=options.find(([key])=>key===pick.option)
 check(selected)
 return selected[1]
}
export function evaluateBuild(R,x,report){
 const {c,policy:p}=R,race=c.species[x.species],b=c.backgrounds[x.background]
 check(normalizeIdentity(c,x)===x.name)
 check(x.release===R.id&&integer(x.rev)>=0&&b&&race&&(!b.requires||b.requires===x.species))
 integer(x.background,1)
 if(x.specialty===432)check(c.backgrounds[425].training[1].oneOf.includes(x.drill))
 else check(x.drill===undefined)
 const a=allocate(R,x.species,x.evidence)
 unique(x.penalties);unique(x.traits);unique(x.gift)
 check(x.penalties.length===b.minusTwoChoices&&x.traits.length<=c.formulas.startingTraits[1]&&x.traits.every(k=>c.traits[integer(k)]))
 if(x.background===296)unique(x.free)
 check(x.gift.length===(x.traits.includes(553)?2:0))
 check(x.free.length===b.boostSlots.filter(k=>k==='*').length)
 check(b.chooseOne.length?b.chooseOne.includes(x.specialty):x.specialty===null)
 const {units,afterBackground,available:slots,spent}=skillBudget(R,x,a)
 check(spent<=slots)
 const points=trainingPoints(c,x)
 const careful=checkSpecialty(R,x,points)
 const actor=deriveActor(R,race,units,points,x.traits,careful)
 const status=actor.hp>0?'evaluated':x.evidence.method==='roll'?'deadOnArrival':'invalidHP'
 return {release:R.id,rev:x.rev,...a,slots,afterBackground,...actor,status,
  ...learn(c,x,race,points,actor.sp,report)}
}
export function underThreshold(R,charged,H0){
 const {left,right}=R.delta.hoarder.predicate
 return left[1]*charged<right[1]*H0
}
export function loadDodge(dc,clumsy){return dc===null?null:dc-clumsy}
export function deriveLoad(R,{strength,donkey,perk,hoarder,grossLight,packedLight,worn,preLoadSpeeds,preLoadDC}){
 const {c,policy:p}=R
 integer(strength,1);integer(grossLight);integer(packedLight,0,Math.min(grossLight,c.pack.contentsBulk*p.lightPerBulk))
 const ignoredLight=Math.min(packedLight,c.pack.ignoreContentsBulk*p.lightPerBulk)
 const carriedLight=grossLight-ignoredLight+(worn?c.pack.wornLight:c.pack.carriedLight)
 const chargedBulk=Math.floor(carriedLight/p.lightPerBulk)
 const packHauler=perk===c.load.packHauler.requiresPerk?Math.floor(strength/p.haulerDivisor):0
 const cap=n=>Math.floor((n+modifier(strength))*(donkey?p.donkey[0]/p.donkey[1]:1))+packHauler
 const S0=cap(p.soft),H0=cap(p.hard),bonus=hoarder?R.delta.hoarder.bonusEach:0
 const active=hoarder&&underThreshold(R,chargedBulk,H0)
 const soft=S0+bonus,hard=H0+bonus,heavy=chargedBulk>soft,clumsy=heavy?c.load.clumsy:0
 return {S0,H0,active,carriedLight,load:{grossLight,packedLight,ignoredLight,chargedBulk,packHauler,soft,hard},blocked:chargedBulk>hard,clumsy,
  dodge:loadDodge(preLoadDC,clumsy),speeds:preLoadSpeeds.map(n=>Math.max(c.load.minimumFt,n-(heavy?c.load.allSpeedPenaltyFt:0)))}
}
export function gcd(a,b){return b?gcd(b,a%b):a}
export function advanceClock({c,policy:p,site},clock,action,rate){
 check(['Walk','Talk'].includes(action))
 const [n,d]=clock.carry.map(Number)
 integer(n);integer(d,1);check(n<d&&gcd(n,d)===1&&canon([String(n),String(d)])===canon(clock.carry))
 const walk=action==='Walk',speed=walk?integer(rate,1):1
 let top=n*speed+(walk?site.grid.cellFeet*d:0),bottom=d*speed
 check(Number.isSafeInteger(top)&&Number.isSafeInteger(bottom))
 const elapsedSeconds=integer(integer(clock.elapsedSeconds)+(walk?Math.floor(top/bottom)*p.round:c.formulas.start.talkSeconds))
 top%=bottom
 const g=gcd(top,bottom),lastDue=Math.floor(elapsedSeconds/p.cadence)
 check(clock.lastDue===Math.floor(clock.elapsedSeconds/p.cadence))
 return {...clock,elapsedSeconds,lastDue,carry:[String(top/g),String(bottom/g)]}
}

// A choice heading is provenance only. An unfinished choice grants nothing.
export function resolvedPerk(background,choice){
 if(!background.chooseOne.length)return background.perk
 return background.chooseOne.includes(choice)?choice:null
}

export function skillBudget(R,x,a){
 const {c,policy:p}=R
 const {units,afterBackground}=backgroundStage(R,x,a)
 const change=(k,n)=>{const idx=c.order.indexOf(k);check(idx>=0);units[idx]+=n}
 const clamp=()=>units.forEach((u,j)=>units[j]=Math.max(1,u))
 for(const id of [...x.traits].sort((a,b)=>a-b)){
  for(const [k,v] of Object.entries(c.traits[id].raw??{}))change(k,v)
  if(id===553)for(const k of x.gift)change(k,p.step)
  if(p.trait[id]?.strength)change('STR',p.trait[id].strength)
  clamp()
 }

 const free=sum(c.inventory.trainingGrants[x.background].filter(t=>t.kind==='free').map(t=>t.points))
 const intellect=whole(units[c.order.indexOf('INT')],p)
 const available=free+Math.max(0,modifier(intellect)-Number(x.traits.includes(553)))
 return {units,afterBackground,available,spent:sum(x.investment.map(v=>integer(v.quantity,1,110)))}
}
