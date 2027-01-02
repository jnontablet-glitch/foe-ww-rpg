import {check,keys,token} from '../core013/codec.mjs'
import {advanceClock} from '../packages/characters014/rules.mjs'
import {mapLedger,checkMapping} from '../packages/characters014/service.mjs'
import {id,xy,geometry,route,preflight,reach,canOpen,clock} from './exploration.mjs'
const position=(site,s)=>({at:s.at,opened:s.open?[site.grid.door.id]:[]})
function vision(site,s){return geometry(site).sight(s.at,position(site,s).opened)}
export function sight(site,s){return [...vision(site,s).cells].sort()}
function remember(site,state){
 const w=geometry(site),v=vision(site,state)
 state.memory=[...new Set([...state.memory,...v.cells])].sort()
 if(v.edges.has(w.door)){
  const [a,b]=site.grid.door.ends
  const first=v.cells.has(a),near=first?a:b,far=first?b:a
  const {x,y}=w.C.get(near),other=w.C.get(far)
  state.door={near,dx:other.x-x,dy:other.y-y,open:state.open}
 }
 return state
}
export function place(R,calc,campaign,holder){
 const {site,site:{resident,grid}}=R
 check(holder===site.main.slot&&resident.slot!==holder&&site.main.alias==='visitor'&&resident.alias==='customs')
 check(calc.actor.release===R.id&&calc.actor.status==='evaluated'&&!calc.summary.blocked&&calc.summary.speeds[0]>0)
 check(site.main.footprint===1&&resident.footprint===1&&grid.entry!==resident.cell)
 for(const cell of [grid.entry,resident.cell])check(geometry(site).C.get(cell)?.walkable)
 check(grid.rows.length===grid.height&&grid.rows.every(s=>s.length===grid.width))
 const items=mapLedger(calc.rows,campaign,holder)
 checkMapping(calc.rows,items,campaign,holder)
 return {campaign,holder,items,bindings:[{alias:site.main.alias,id:[campaign,holder]},...(site.testActors??[resident]).map(r=>({alias:r.alias,id:[campaign,r.slot]}))],
  initial:remember(site,{at:grid.entry,clock:site.clock,memory:[],open:grid.door.open,answered:null})}
}
function canTalk(site,s){
 const w=geometry(site)
 return !site.testActors&&!s.answered&&reach(w,position(site,s),w.officer)
}
function walk(R,clock,path,rate,visit){
 for(const cell of path.slice(1)){
  clock=advanceClock(R,clock,'Walk',rate)
  visit?.(cell)
 }
 return clock
}
export function transition(R,state,cmd,binding,calc){
 const {site}=R,mp=site.resident
 check(calc.actor.release===R.id&&calc.actor.status==='evaluated'&&!calc.summary.blocked)
 const next=structuredClone(state)
 switch(cmd.op){
 case 'Route':
  keys(cmd,['op','path'])
  preflight(geometry(site),position(site,state),cmd.path)
  next.clock=walk(R,state.clock,cmd.path,calc.summary.speeds[0],cell=>{
   next.at=cell
   remember(site,next)
  })
  return next
 case 'Walk':
  keys(cmd,['op','cell'])
  preflight(geometry(site),position(site,state),[state.at,cmd.cell])
  next.at=cmd.cell
  next.clock=advanceClock(R,state.clock,'Walk',calc.summary.speeds[0])
  break
 case 'Open':
  keys(cmd,['op']);check(canOpen(geometry(site),position(site,state),geometry(site).door));next.open=true;break
 case 'Talk':
  keys(cmd,['op']);check(canTalk(site,state))
  next.answered={instance:binding.bindings[1].id,topic:mp.topic,reply:mp.reply}
  next.clock=advanceClock(R,state.clock,'Talk')
  break
 default:check(false)
 }
 return remember(site,next)
}
export function frame(R,state,revision,session,calc,sheet,windowed=false){
 const {site}=R,mp=site.resident,w=geometry(site),s=position(site,state)
 const visible=vision(site,state),actions=new Map(),choices=[]
 const option=(label,command,forecast,extra={})=>{
  const handle=token()
  actions.set(handle,command)
  choices.push({label,handle,forecast,...extra})
  return handle
 }
 const rate=calc.summary.speeds[0],routes=new Set()
 for(const cell of visible.cells){
  if(cell===s.at||!w.C.get(cell).walkable||w.blocked.has(cell))continue
  let path
  try{path=route(w,s,cell)}catch(e){if(e.message==='unavailable')continue;throw e}
  const forecast=walk(R,state.clock,path,rate)
  option(cell,{op:'Route',path},forecast,{path,feet:(path.length-1)*site.grid.cellFeet,seconds:forecast.elapsedSeconds-state.clock.elapsedSeconds})
  routes.add(cell)
 }
 const door=state.door?{...state.door,visible:visible.edges.has(w.door)}:null
 if(door?.visible&&canOpen(w,s,w.door))option('Open',{op:'Open'},state.clock,{kind:'Open'})
 const actors=[{cell:state.at,name:sheet.name,inspection:{audience:'self',sheet}}]
 for(const npc of w.occupants??[]){
  if(!visible.cells.has(npc.cell))continue
  const inReach=reach(w,s,npc)
  const actor={cell:npc.cell,name:npc.name,description:npc.guard?'Test customs guard.':'Test resident.',inspection:{audience:'observed'},inReach}
  if(inReach){
   const sheet=npc.sheet
   actor.testDialogue={name:npc.name,race:sheet.species.value,sheet,inventory:sheet.inventoryRows.map(r=>r.label+' ×'+r.quantity),spells:sheet.spells.map(r=>r.label)}
  }else{
   try{const end=route(w,s,null,npc).at(-1);if(routes.has(end))actor.approach=end}
   catch(e){if(e.message!=='unavailable')throw e}
  }
  actors.push(actor)
 }
 if(!w.occupants&&visible.cells.has(mp.cell)){
  const actor={cell:mp.cell,name:mp.name,description:mp.description,inspection:{audience:'observed'},inReach:reach(w,s,w.officer)}
  if(canTalk(site,state))option(mp.question,{op:'Talk'},advanceClock(R,state.clock,'Talk'),{kind:'Talk'})
  if(!actor.inReach){
   try{const end=route(w,s,null,w.officer).at(-1);if(routes.has(end))actor.approach=end}
   catch(e){if(e.message!=='unavailable')throw e}
  }
  actors.push(actor)
 }
 // The legacy reader retains its full projection. The live renderer
 // looks up only a bounded window of the sorted, verified memory ledger.
 const source=windowed?{session,revision,floor:site.grid.z,width:site.grid.width,height:site.grid.height,
  center:xy(state.at),
  at(x,y){
   const cell=id(x,y),list=state.memory
   let a=0,b=list.length
   while(a<b){
    const mid=(a+b)>>>1
    if(list[mid]<cell)a=mid+1
    else b=mid
   }
   if(list[a]===cell)return {glyph:w.C.get(cell).glyph,visible:visible.cells.has(cell)}
  }}:null
 const terrain=windowed?[]:state.memory.map(cell=>({cell,visible:visible.cells.has(cell),glyph:w.C.get(cell).glyph}))
 return {session,revision,actions,...(source?{source}:{}),view:{revision,clock:state.clock,terrain,actors,choices,answer:state.answered?mp.answer:null,
  place:site.name,time:clock(state.clock,site.clock).time,day:clock(state.clock,site.clock).day,door,cellFeet:site.grid.cellFeet,
  talkSeconds:R.c.formulas.start.talkSeconds,roundSeconds:R.policy.round}}
}
