import {check,keys,canon,handle,token} from '../core013/codec.mjs'
import {advanceClock} from '../packages/characters014/rules.mjs'
import {mapLedger,checkMapping} from '../packages/characters014/service.mjs'
const directions=[[0,-1],[1,0],[0,1],[-1,0]]
function offset(cell,[dx,dy]){
 const x=Number(cell.slice(1,3))+dx,y=Number(cell.slice(4))+dy
 return 'c'+String(x).padStart(2,'0')+'.'+String(y).padStart(2,'0')
}
function tile(grid,cell){return grid.rows[Number(cell.slice(4))]?.[Number(cell.slice(1,3))]}
function pass(site,a,b,open){
 const {grid}=site,s=tile(grid,b)
 return s&&s!=='#'&&(open||!grid.door.ends.every(c=>c===a||c===b))
}
export function sight(site,state){
 const seen=new Set([state.at])
 for(const dir of directions){
  let p=state.at
  for(;;){
   const q=offset(p,dir)
   if(!pass(site,p,q,state.open)){
    if(tile(site.grid,q)==='#')seen.add(q)
    break
   }
   seen.add(q);p=q
  }
 }
 return [...seen].sort()
}
function remember(site,state){
 state.memory=[...new Set([...state.memory,...sight(site,state)])].sort()
 return state
}
export function place(R,calc,campaign,holder){
 const {site,site:{resident,grid}}=R
 check(holder===site.main.slot&&resident.slot!==holder&&site.main.alias==='visitor'&&resident.alias==='customs')
 check(calc.actor.release===R.id&&calc.actor.status==='evaluated'&&!calc.summary.blocked&&calc.summary.speeds[0]>0)
 check(site.main.footprint===1&&resident.footprint===1&&grid.entry!==resident.cell)
 for(const cell of [grid.entry,resident.cell])check(['.','=','D'].includes(tile(grid,cell)))
 check(grid.rows.length===grid.height&&grid.rows.every(s=>s.length===grid.width))
 const items=mapLedger(calc.rows,campaign,holder)
 checkMapping(calc.rows,items,campaign,holder)
 return {campaign,holder,items,bindings:[{alias:site.main.alias,id:[campaign,holder]},{alias:resident.alias,id:[campaign,resident.slot]}],
  initial:remember(site,{at:grid.entry,clock:site.clock,memory:[],open:grid.door.open,answered:null})}
}
function neighbors(site,state){
 return directions.map(d=>offset(state.at,d)).filter(q=>pass(site,state.at,q,state.open)&&q!==site.resident.cell)
}
function canOpen(site,s){
 const d=site.grid.door
 return !s.open&&d.ends.includes(s.at)&&d.operable&&!d.locked&&d.cleared
}
function canTalk(site,s){
 return !s.answered&&site.resident.approaches.includes(s.at)&&sight(site,s).includes(site.resident.cell)
}
export function transition(R,state,cmd,binding,calc){
 const {site}=R,mp=site.resident
 check(calc.actor.release===R.id&&calc.actor.status==='evaluated'&&!calc.summary.blocked)
 const next=structuredClone(state)
 switch(cmd.op){
 case 'Walk':
  keys(cmd,['op','cell'])
  check(neighbors(site,state).includes(cmd.cell))
  next.at=cmd.cell
  next.clock=advanceClock(R,state.clock,'Walk',calc.summary.speeds[0])
  break
 case 'Open':
  keys(cmd,['op']);check(canOpen(site,state));next.open=true;break
 case 'Talk':
  keys(cmd,['op']);check(canTalk(site,state))
  next.answered={instance:binding.bindings[1].id,topic:mp.topic,reply:mp.reply}
  next.clock=advanceClock(R,state.clock,'Talk')
  break
 default:check(false)
 }
 return remember(site,next)
}
export function frame(R,state,revision,session,calc,sheet){
 const {site}=R,mp=site.resident,visible=sight(site,state),actions=new Map()
 const option=(label,command)=>{
  const id=token()
  actions.set(id,command)
  const forecast=command.op==='Open'?state.clock:advanceClock(R,state.clock,command.op,calc.summary.speeds[0])
  return {label,handle:id,forecast}
 }
 const choices=neighbors(site,state).map(cell=>option(cell,{op:'Walk',cell}))
 if(canOpen(site,state))choices.push(option('Open',{op:'Open'}))
 if(canTalk(site,state))choices.push(option(mp.question,{op:'Talk'}))
 const actors=[{cell:state.at,name:sheet.name,inspection:{audience:'self',sheet}}]
 if(visible.includes(mp.cell))actors.push({cell:mp.cell,name:mp.name,description:mp.description,inspection:{audience:'observed'}})
 const terrain=state.memory.map(cell=>({cell,visible:visible.includes(cell),glyph:tile(site.grid,cell)}))
 return {session,revision,actions,view:{revision,clock:state.clock,terrain,actors,choices,answer:state.answered?mp.answer:null}}
}
