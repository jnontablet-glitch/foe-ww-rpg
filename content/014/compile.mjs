import {joinCatalog} from '../015/catalog.mjs'
import {masks} from '../../core014/exploration.mjs'
import {localeHash} from '../../core012c/world.mjs'
import {readFileSync} from 'node:fs'
import {digest,canon,check} from '../../core013/codec.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url))
const pinBytes=read('../../docs/014-a/inputs.json')
check(await digest(pinBytes)==='82fa8323777942554c3206f2d9df90311d3d1bbfd68de9bf362da190982e3c22')
const pins=JSON.parse(pinBytes)
function seal(x){
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){
  Object.values(x).forEach(seal)
  Object.freeze(x)
 }
 return x
}
export async function compileRelease(load=read){
 const inputs={},hashes={}
 for(const file of ['RULES-Catalog-v0.3.3.json','RULES-Graph-v0.3.3.json','RULES-Authority-v0.3.3.md','WORLD-Mountainhoof-v0.2.json','TECH-Types-v0.3.2.d.ts','sources.json']){
  const name=file==='sources.json'?file:'WWTRPG-014-A-'+file
  const data=Buffer.from(load(file.endsWith('ts')?'../../docs/014-a/creator.d.ts':name))
  const hash=await digest(data)
  check(hash===pins[name])
  hashes[name]=hash
  if(file.endsWith('.json'))inputs[file.split('-')[1]??file]=JSON.parse(data)
 }
 const contract=await digest(Buffer.from(load('../../core014/creator.d.ts')))
 check(contract==='30b95d30cab58037675c03b02137ec3c3880b0e751739ab7af9d4b98391cfce9')
 hashes['015-creator.d.ts']=contract
 const {Catalog:c,Graph:g,Mountainhoof:site}=inputs
 check(c.species['Bat Pony'].paragraph===248&&!c.handling.wing.includes('Bat Pony'))
 c.handling.wing.push('Bat Pony')
 // Anatomy source WWTRPG-015-B-RULES-Delta-v0.1 SHA256 'f43121a8ec7673b107bc4c8d3027fa47a974335539224bb8c3efc0b05e1b2a7a'
 const debtor=c.backgrounds[457]
 check(Number.isSafeInteger(debtor.goods.maxCaps)&&debtor.goods.maxCaps>=0&&debtor.goodsLimitCaps===debtor.goods.maxCaps)
 const deltaName='WWTRPG-014-B1-RULES-Addendum-v0.1.json'
 const bytes=Buffer.from(load(deltaName))
 hashes[deltaName]=await digest(bytes)
 check(hashes[deltaName]==='e6ce3d989bf6496e83ec7efb8b36b40a04d048b1f770654989d43acdeac48aba')
 const {basis,binding,stableBred,hoarder,selectors,sourceLines}=JSON.parse(bytes)
 for(const [file,h] of Object.entries(basis.sha256))check(pins[file]===h)
 for(const path of selectors)check(path.slice(1).split('/').reduce((o,k)=>o[k],c))
 for(const [k,line] of Object.entries(sourceLines))check(c.sourceLines[k]===line)
 check(canon(Object.values(binding.skillOptions).sort())===canon(Object.keys(c.skills).sort()))
 check(canon(hoarder.effect.targets)===canon(c.order)&&hoarder.predicate.operator==='lt')
 check(canon(c.backgrounds[stableBred.background].chooseOne)===canon(Object.values(binding.specialty.options)))
 const hpBytes=load('owner-hp.json')
 hashes['owner-hp.json']=await digest(hpBytes)
 check(hashes['owner-hp.json']==='9b779beaa20e2a967d2bddab131ff2d64a6707bbe15098250ef948c77e35207d')
 const hp=JSON.parse(hpBytes)
 check(hp.hpModifierSource==='higher-of-permanent-and-effective')
 const delta={binding,stableBred,hoarder,hp}
 const nodes=new Set()
 for(const {id,parents} of g.nodes){
  check(!nodes.has(id)&&parents.every(p=>nodes.has(p)))
  nodes.add(id)
 }
 check(nodes.size===18&&g.version===c.version)
 const start=c.formulas.start
 check(site.name===start.site&&site.grid.entry===start.entry&&site.resident.cell===start.customs&&site.clock.originSecond===start.second&&site.clock.yearAEW===start.year)
 const ammo=Object.fromEntries(c.pools.ammoExpanded.map(a=>[a.family,a]))
 check(Object.keys(ammo).length===c.pools.ammoExpanded.length)
 for(const [id,f] of Object.entries(c.ammo.feedRules)){
  check(c.items[id])
  if(f.cell)check(ammo[f.cell]?.perLight===f.cellsPerLight&&f.charges>0)
  if(f.ammo)check(f.loaded<=f.capacity&&f.loaded>0&&(f.dartRefs?f.dartRefs.every(k=>c.items[k]):ammo[f.ammo]?.perLight===f.perLight))
 }
 const pool=new Set(c.pools.caravanKeys)
 check(pool.size===421&&pool.size===c.pools.caravanKeys.length)
 for(const id of pool)check(typeof id==='number'?c.items[id]&&!c.food.consumeImmediately.includes(id):c.pools.ammoExpanded.some(x=>'ammo:'+x.name===id))
 for(const b of Object.values(c.backgrounds)){
  check(!b.requires||c.species[b.requires])
  for(const id of [...b.kit.fixedOtherLots,...b.gearAlternatives,b.kit.armor])check(id===null||(typeof id==='string'?c.pools[id]?.every(k=>c.items[k]):c.items[id]))
  for(const id of [b.perk,b.equipment,...b.chooseOne])check(c.sourceLines[id])
 }
 for(const [k,t] of Object.entries(c.traits))check(c.sourceLines[k]&&t.lines.every(i=>c.sourceLines[i]))
 for(const r of Object.values(c.species))check(r.features.every(i=>c.sourceLines[i])&&r.spellRefs.every(i=>c.spells[i]))
 for(const t of c.tiers)check(t.length===3&&Number.isInteger(t[2]))
 for(const id of [...c.magic.naturalIds,...c.magic.basic,...c.magic.free])check(c.spells[id]&&!c.magic.deviceOnly.includes(id))
 // Numeric policy selectors represent the approved text-only rules. Never read test vectors.
 const policy={round:6,cadence:600,lightPerBulk:10,soft:5,hard:10,donkey:[3,2],haulerDivisor:4,
  cap:20,step:c.formulas.buy.rawStep,rerolls:3,die:6,actionBase:3,actionStep:5,dcBase:10,
  trait:{556:{skills:{Conversation:2,Barter:2,Medicine:2}},583:{skills:{Survival:-2,Animals:-2}},562:{skills:{Sneak:-2}},529:{actions:2,dt:-3,dc:-3},526:{dc:2,AGI:2},565:{strength:2,speed:-5},595:{speed:-10},592:{dt:-2},541:{checks:1},553:{checks:-1}}}
 const withdrawal={}
 for(const id of c.pools.chem){
  const entry=Object.entries(c.items[id].details).find(([,line])=>line.startsWith('Withdrawal Symptoms:'))
  check(entry)
  const [paragraph,line]=entry,raw={},other=[]
  let movement=0,actions=0
  for(const part of line.split(': ')[1].split(', ')){
   const m=part.match(/^(Str|Int|Agi|Perc|Cha|End) (-[0-9]+)$/)
   if(m)raw[m[1].slice(0,3).toUpperCase()]=Number(m[2])
   else if(/^-\d+ AP$/.test(part))actions=parseInt(part)
   else if(/^-\d+ft Movement$/.test(part))movement=parseInt(part)
   else other.push(part)
  }
  withdrawal[id]={paragraph,raw,actions,movement,other,line}
 }
 const reference=read('../../sandbox012/dist/locale.json')
 check(await digest(reference)===localeHash)
 site.mask=masks(JSON.parse(reference))
 await joinCatalog(c,load('../015/catalog.json'),hashes)
 c.skillKeys=delta.binding.skillOptions
 const files=['../015/catalog.mjs','../../packages/characters014/inventory.mjs','../../core014/exploration.mjs','../../core012c/reducer.mjs','../../core012c/world.mjs','../../core012c/codec.mjs','../../docs/012-c/profile.json','../../sandbox012/dist/locale.json','compile.mjs','../../packages/characters014/definition.mjs',...['worker','site','atlas','session','store','codec','build'].map(k=>'../../core014/'+k+'.mjs'),'../../packages/characters014/draft.mjs','../../core013/codec.mjs','../../packages/characters013/service.mjs','../../packages/characters014/service.mjs','../../packages/characters014/rules.mjs','../../packages/characters014/gear.mjs']
 const compiler=await digest(canon(await Promise.all(files.map(p=>digest(read(p))))))
 const id=await digest(canon({hashes,compiler,policy}))
 return seal({withdrawal,delta,id,compiler,hashes,c,site,policy,nodes:[...nodes].flatMap(n=>n==='traits'?[n,'skills']:[n])})
}
