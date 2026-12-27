import {check,token} from '../../core013/codec.mjs'
import {equal,value} from './service.mjs'
// This capability lives only for one verified view. No page-supplied context.
export function disclosure(service,d,scope,visible,viewer,controlled,frameActor){
 const generation=token(),table=new Map(),cells=new Set()
 const main=service.row(d,d.main)
 check(equal(viewer,d.main)&&equal(controlled,[d.main])&&equal(frameActor,d.main))
 const test=scope.kind==='test-only'
 check(scope.kind==='map'||test)
 check(equal(d.pins,service.pins)&&scope.campaign===d.campaign&&scope.session&&scope.head&&scope.branch)
 if(test)check(['qa.a','qa.b'].includes(d.campaign)&&d.actors.length===2)
 for(const a of d.actors){
  if(!a.placement){check(!test);continue}
  const cell=a.placement.cell
  check(!cells.has(cell)&&a.placement.footprint===1&&a.id[0]===d.campaign);cells.add(cell)
  const def=service.resolve(a.definition)
  if(test){
   const pair={'sample.pc':['fixture-left','qa.rules.pc'],'sample.second':['fixture-right','qa.user.second']}[a.id[1]]
   check(pair&&pair[0]===cell&&def.key===pair[1]&&def.version===1)
  }else check(def.key.startsWith('ww.c.')&&a.placement.locale===d.pins.locale)
  if(visible.has(cell))table.set(token(),{a,cell,pin:a.definition.slice()})
 }
 check([...table.values()].some(x=>x.a===main)&&value(main.values.dead)!==true)
 const context={...scope,generation}
 function select(id){
  const handle=[...table].find(([,{a}])=>equal(a.id,id))?.[0];check(handle)
  return {...context,handle}
 }
 function inspect(q){
  const {handle,...seen}=q
  check(equal(seen,context))
  const {a,pin,cell}=table.get(handle)??{};check(a&&equal(a.definition,pin)&&a.placement.cell===cell&&visible.has(a.placement.cell)&&visible.has(main.placement.cell)&&value(a.values.dead)!==true)
  if(a!==main)return {audience:'observed'}
  if(!test)return {audience:'self'}
  check(a.definition[0]==='qa.rules.pc')
  const fact=v=>v===undefined?{state:'unknown'}:{state:'known',value:v}
  const s=a.values,mods=service.calculate(a).mods
  const pool=x=>({current:fact(value(x.current)),capacity:fact(value(x.capacity))})
  return {audience:'self',species:fact(service.lookup(value(s.species),'species').label),
   background:fact(service.lookup(value(s.background),'background').label),age:{state:'unknown'},level:fact(value(s.level)),
   hp:pool(s.hp),sp:pool(s.sp),caps:fact(value(s.caps)),
   special:Object.fromEntries(Object.entries(s.special).map(([k,x])=>[k,{raw:fact(value(x.raw)),baseMod:fact(mods[k])}]))}
 }
 return {select,inspect,revoke:()=>table.clear()}
}
