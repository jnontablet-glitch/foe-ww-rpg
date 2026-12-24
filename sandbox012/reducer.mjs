import {check,keys} from './codec.mjs'
export const initial=w=>({revision:0,at:w.player.cell,used:0,primary:1,ordinal:0,elapsed:0,opened:[],answers:[],
 seen:[...w.sight(w.player.cell,[]).cells].sort(),pending:null,cursor:0})
export function clock(s,origin){
 const sec=origin.originSecond+s.elapsed
 return {...origin,elapsedSeconds:s.elapsed,roundOrdinal:s.ordinal,day:origin.originDay+Math.floor(sec/86400),
 time:[3600,60,1].map((v,i)=>String(Math.floor(sec/v)%(i?60:24)).padStart(2,'0')).join(':')}
}
export const eligible=s=>s.used>0||!s.primary
export const passage=(e,s)=>!!e&&(e.passable||s.opened.includes(e.door))
export function reach(w,s,o,a=s.at){
 return o.approaches.some(p=>p.cell===a&&w.E.get(p.edge).interaction)&&w.sight(a,s.opened).cells.has(o.cell)
}
export function canOpen(w,s,e){
 const d=w.doors.get(e.door)
 return !!d&&!s.pending&&d.approaches.includes(s.at)&&!s.opened.includes(d.id)&&d.cleared&&d.openedPreviously&&d.operable&&!d.locked
}
function valid(w,s,view,a,b){
 const e=w.G.get(a).get(b)
 return view.cells.has(b)&&view.edges.has(e)&&passage(e,s)&&w.C.get(b).walkable&&!w.blocked.has(b)
}
export function route(w,s,goal,actor){
 const view=w.sight(s.at,s.opened),prev=new Map([[s.at,null]])
 if(actor)check(actor.topics&&view.cells.has(actor.cell))
 for(const a of prev.keys()){
  if(actor?reach(w,s,actor,a):a===goal){
   const path=[]
   for(let b=a;b;b=prev.get(b))path.push(b)
   return path.reverse()
  }
  for(const b of w.G.get(a).keys())if(!prev.has(b)&&valid(w,s,view,a,b))prev.set(b,a)
 }
 throw Error('unavailable')
}
export function preflight(w,s,path){
 check(Array.isArray(path)&&path.length>=2&&path.length<=4097&&path[0]===s.at)
 const v=w.sight(s.at,s.opened)
 for(let i=1;i<path.length;i++)check(valid(w,s,v,path[i-1],path[i]))
 return Math.min(path.length-1,(3000-s.used)/5)
}
export function resolve(w,s,cmd){
 const n={...s,revision:s.revision+1}, facts=[]
 const v=w.sight(s.at,s.opened)
 if(s.pending)check(['ConfirmRemaining','CancelRemaining','CloseRound'].includes(cmd.op))
 switch(cmd.op){
 case 'ConfirmRemaining':
 case 'Walk':{
  const resume=cmd.op==='ConfirmRemaining'
  keys(cmd,resume?['op']:['op','path'])
  if(resume)check(s.pending&&s.ordinal>s.pending.ordinal)
  const path=resume?s.pending.path:cmd.path
  const k=preflight(w,s,path);check(k>0)
  const seen=new Set(s.seen),visited=new Set(path.slice(1,k+1))
  for(const a of visited)for(const b of w.sight(a,s.opened).cells)seen.add(b)
  n.at=path[k];n.used+=5*k;n.seen=[...seen].sort()
  n.pending=k+1<path.length?{path:path.slice(k),ordinal:s.ordinal}:null
  facts.push({kind:'Moved',feet:k*5})
  if(n.pending)facts.push({kind:'Paused'})
  break
 }
 case 'CancelRemaining':
  keys(cmd,['op']);check(s.pending);n.pending=null;facts.push({kind:'PendingCancelled'});break
 case 'CloseRound':
  keys(cmd,['op']);check(eligible(s))
  n.ordinal++;n.elapsed+=600;n.primary=1;n.used=0
  facts.push({kind:'RoundClosed',before:clock(s,w.d.clock),after:clock(n,w.d.clock)});break
 case 'Open':{
  keys(cmd,['op','edge'])
  const e=w.E.get(cmd.edge)
  check(v.edges.has(e)&&canOpen(w,s,e))
  n.opened=[...s.opened,e.door].sort()
  n.seen=[...new Set([...s.seen,...w.sight(s.at,n.opened).cells])].sort()
  facts.push({kind:'DoorOpened'});break
 }
 case 'Talk':{
  keys(cmd,['op','target','topic'])
  const o=w.entities.get(cmd.target),q=o?.topics?.find(t=>t.id===cmd.topic)
  check(q&&s.primary&&reach(w,s,o)&&!s.answers.some(x=>x.topic===q.id))
  n.answers=[...s.answers,{actor:o.id,topic:q.id,reply:q.replyKey}];n.primary=0
  facts.push({kind:'Answered'});break
 }
 default:throw Error('invalid')
 }
 return {state:n,facts,outcome:n.pending&&facts[0].kind==='Moved'?'paused':'committed'}
}
