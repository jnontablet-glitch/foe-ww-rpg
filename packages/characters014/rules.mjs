import {check,keys,canon} from '../../core013/codec.mjs'
export function integer(x,min=0,max=2147483647){
 check(Number.isInteger(x)&&!Object.is(x,-0)&&x>=min&&x<=max)
 return x
}
const unique=xs=>check(Array.isArray(xs)&&new Set(xs).size===xs.length)
const modifier=n=>Math.floor((n-10)/2)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
export function allocate({c,policy:p},species,e){
 const race=c.species[species],order=c.order,b=c.formulas.buy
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
function learn(c,x,race,points,sp){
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
 if(magician)check(sum(Object.values(prices))<=sp)
 return {learningCosts:prices,spells:[...new Set([...known,...x.spells])].sort((a,b)=>a-b)}
}
function whole(u,p){return u-Math.ceil(Math.max(0,u-p.cap)/2)}
export function deriveActor({c,policy:p},race,units,points,traits){
 const raw=units.map(u=>whole(u,p))
 const creditHalfUnits=units.map(u=>Math.max(0,u-p.cap)%2)
 const mods=Object.fromEntries(c.order.map((k,i)=>[k,modifier(raw[i])]))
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
  checks[name]=totalsBeforeEffects[name]+delta('checks')+specific+delta(ability)
 }
 const natural=race.natural
 const sp=natural?Math.max(1,mods.INT*race.raceFactor*(traits.includes(520)?c.owner.traitSP[c.traits[520].name]:1)):null
 const suppressed=c.oppositePairs.filter(pair=>pair.every(id=>traits.includes(id))).flat()
 return {raw,mods,points,training,totalsBeforeEffects,creditHalfUnits,natural,sp,hp:race.hpEntry+mods.END,
  checks,leadership:checks.Leadership,preLoadSpeeds:race.speedsFt.map(v=>Math.max(c.load.minimumFt,v+delta('speed'))),
  size:traits.includes(526)?'Small':race.size,dcDelta:delta('dc'),dtDelta:delta('dt'),
  suppressBenefits:suppressed,retainPenalties:traits,
  actions:p.actionBase+Math.floor(Math.max(0,raw[c.order.indexOf('AGI')]-c.formulas.buy.base)/p.actionStep)+delta('actions')}
}
export function normalizeIdentity(c,{name,age,sex}){
 const rule=c.formulas.identity
 check(typeof name==='string'&&name.isWellFormed()&&!/[\p{Cc}\p{Bidi_Control}]/u.test(name))
 const normalized=name.normalize('NFC').trim()
 check(normalized.length&&new TextEncoder().encode(normalized).length<=128&&rule.sex.includes(sex))
 integer(age,...rule.ageInclusive)
 return normalized
}
export function evaluateBuild(R,x){
 const {c,policy:p}=R,race=c.species[x.species],b=c.backgrounds[x.background]
 check(normalizeIdentity(c,x)===x.name)
 check(x.release===R.id&&integer(x.rev)>=0&&b&&race&&(!b.requires||b.requires===x.species))
 integer(x.background,1)
 if(x.specialty===361)throw Error('unresolved-task-361')
 if(x.specialty===432)check(c.backgrounds[425].training[1].oneOf.includes(x.drill))
 else check(x.drill===undefined)
 const a=allocate(R,x.species,x.evidence)
 unique(x.penalties);unique(x.traits);unique(x.gift)
 check(x.penalties.length===b.minusTwoChoices&&x.traits.length<=c.formulas.startingTraits[1]&&x.traits.every(k=>c.traits[integer(k)]))
 if(x.background===296)unique(x.free)
 check(x.gift.length===(x.traits.includes(553)?2:0))
 check(x.free.length===b.boostSlots.filter(k=>k==='*').length)
 const units=[...a.afterAllocation]
 function change(k,n){const i=c.order.indexOf(k);check(i>=0);units[i]+=n}
 let i=0
 for(const k of b.boostSlots)change(k==='*'?x.free[i++]:k,p.step)
 for(const k of x.penalties)change(k,-p.step)
 const clamp=()=>units.forEach((u,j)=>units[j]=Math.max(1,u))
 clamp()
 const afterBackground=units.map(u=>whole(u,p)),slots=Math.max(0,modifier(afterBackground[c.order.indexOf('INT')]))
 check(x.extra.length===slots&&(b.chooseOne.length?b.chooseOne.includes(x.specialty):x.specialty===null))
 const points={},granted=[]
 function grant(name,rank){
  check(Object.hasOwn(c.skills,name))
  points[name]=(points[name]??0)+c.tiers.find(t=>t[0]===rank)[2]
  granted.push(name)
 }
 i=0
 for(const {oneOf,rank} of b.training){
  let name=oneOf[0]
  if(name==='other')name=b.training[0].oneOf.find(k=>k!==granted[0])
  else if(oneOf.length>1||['any','education','upbringing'].includes(name)){
   name=x.branch[i++];check(oneOf.length===1||oneOf.includes(name))
  }
  grant(name,rank)
 }
 check(i===x.branch.length)
 for(const [u,v] of b.distinctTrainingSlots??[])check(granted[u]!==granted[v])
 for(const k of x.extra)grant(k,c.tiers[0][0])
 for(const id of [...x.traits].sort((a,b)=>a-b)){
  for(const [k,v] of Object.entries(c.traits[id].raw??{}))change(k,v)
  if(id===553)for(const k of x.gift)change(k,p.step)
  if(p.trait[id]?.strength)change('STR',p.trait[id].strength)
  clamp()
 }
 const actor=deriveActor(R,race,units,points,x.traits)
 const status=actor.hp>0?(x.traits.includes(538)?'unresolved-condition-540':'evaluated'):x.evidence.method==='roll'?'deadOnArrival':'invalidHP'
 return {release:R.id,rev:x.rev,...a,slots,afterBackground,...actor,status,
  ...learn(c,x,race,points,actor.sp)}
}
export function deriveLoad({c,policy:p},{strength,donkey,perk,hoarder,grossLight,packedLight,worn,preLoadSpeeds,preLoadDC}){
 integer(strength,1);integer(grossLight);integer(packedLight,0,Math.min(grossLight,worn?c.pack.contentsBulk*p.lightPerBulk:0))
 const ignoredLight=Math.min(packedLight,c.pack.ignoreContentsBulk*p.lightPerBulk)
 const chargedBulk=Math.floor((grossLight-ignoredLight)/p.lightPerBulk)
 const packHauler=perk===c.load.packHauler.requiresPerk?Math.floor(strength/p.haulerDivisor):0
 const cap=n=>Math.floor((n+modifier(strength))*(donkey?p.donkey[0]/p.donkey[1]:1))+packHauler+(hoarder?p.hoarder:0)
 const soft=cap(p.soft),hard=cap(p.hard),heavy=chargedBulk>soft,clumsy=heavy?c.load.clumsy:0
 return {load:{grossLight,packedLight,ignoredLight,chargedBulk,packHauler,soft,hard},blocked:chargedBulk>hard,clumsy,
  dodge:preLoadDC===null?null:preLoadDC-clumsy,speeds:preLoadSpeeds.map(n=>Math.max(c.load.minimumFt,n-(heavy?c.load.allSpeedPenaltyFt:0)))}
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
