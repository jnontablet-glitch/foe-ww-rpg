import {check,keys,max} from './codec.mjs'
import {bindWorld} from './bind.mjs'

export function forecast(carry,steps,speed){
 check(Number.isSafeInteger(speed)&&speed>0&&Number.isInteger(steps)&&steps>=0&&steps<=4096)
 keys(carry,['p','q'])
 const decimal=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,31})$/.test(x)
 check(decimal(carry.p)&&decimal(carry.q))
 const p=BigInt(carry.p),q=BigInt(carry.q),S=BigInt(speed)
 function gcd(a,b){while(b)[a,b]=[b,a%b];return a}
 check(p<q&&gcd(p,q)===1n)
 const top=p*S+5n*BigInt(steps)*q, bottom=q*S, r=top%bottom, g=gcd(r,bottom)
 const carryAfter={p:String(r/g),q:String(bottom/g)}
 check(decimal(carryAfter.p)&&decimal(carryAfter.q))
 return {deltaSeconds:Number(top/bottom)*6,carryAfter}
}
export function clock(s,origin){
 const sec=origin.originSecond+s.elapsedSeconds
 return {yearAEW:origin.yearAEW,originDay:origin.originDay,originSecond:origin.originSecond,
 elapsedSeconds:s.elapsedSeconds,day:origin.originDay+Math.floor(sec/86400),
 time:[3600,60,1].map((v,i)=>String(Math.floor(sec/v)%(i?60:24)).padStart(2,'0')).join(':')}
}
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
 return path.length-1
}
export const order=(a,b)=>a.y-b.y||a.x-b.x
// Keep observations in private physical-key maps until the single command commits.
function recorder(w,s){
 const cells=new Map(s.seen.map(c=>[c.x+','+c.y,c]))
 const barriers=new Map(s.barriers.map(b=>[b.id,b]))
 const cache=new Map()
 function observe(){
  let v=cache.get(s.at)
  if(!v){v=w.sight(s.at,s.opened);cache.set(s.at,v)}
  for(const id of v.cells){
   const {x,y,surface}=w.C.get(id)
   cells.set(x+','+y,{x,y,surface})
  }
  for(const e of v.edges){
   if(!['door','wall','counter'].includes(e.kind))continue
   let [a,b]=e.ends
   if(!v.cells.has(a))[a,b]=[b,a]
   const {x,y}=w.C.get(a)
   const sample={near:[x,y],direction:w.direction(a,b),kind:e.kind}
   if(e.door)sample.state=passage(e,s)?'open':'closed'
   barriers.set(e.id,{id:e.id,sample})
  }
 }
 return {observe,finish(){
  s.seen=[...cells.values()].sort(order)
  s.barriers=[...barriers.values()].sort((a,b)=>a.id<b.id?-1:1)
 }}
}
export function initial(base,campaign){
 const domain=base.service.stage(campaign),w=bindWorld(base,domain)
 const s={revision:0,at:w.player.cell,elapsedSeconds:0,carry:{p:'0',q:'1'},lastDue:0,
 opened:[],answers:[],seen:[],barriers:[],pending:null,cursor:0}
 const r=recorder(w,s);r.observe();r.finish();delete s.at;s.domain=domain
 return s
}
// Only internal policy controls can interrupt. No event is registered in Paperweight.
export function resolve(base,prior,cmd,interrupt){
 const w=bindWorld(base,prior.domain),s={...prior,at:w.player.cell}
 if(base.fixture?.accept(cmd)){
  const domain=structuredClone(prior.domain)
  base.fixture.apply(domain,cmd)
  bindWorld(base,domain)
  return {state:{...prior,domain,revision:s.revision+1},facts:[],due:[],deltaSeconds:0,outcome:'committed'}
 }
 const n={...s,revision:s.revision+1},facts=[],due=[]
 const memory=recorder(w,n)
 function elapse(delta){
  n.elapsedSeconds+=delta
  check(n.elapsedSeconds+28800<=max)
 }
 function cadence(){
  while(n.lastDue<Math.floor(n.elapsedSeconds/600))due.push({k:++n.lastDue,effect:'none'})
 }
 if(s.pending)check(['ConfirmRemaining','CancelRemaining'].includes(cmd.op))
 switch(cmd.op){
 case 'ConfirmRemaining':
 case 'Walk':{
  const resume=cmd.op==='ConfirmRemaining'
  keys(cmd,resume?['op']:['op','path'])
  if(resume)check(s.pending)
  const path=resume?s.pending.path:cmd.path
  const count=preflight(w,s,path)
  n.pending=null
  let k=0
  while(k<count){
   const dest=path[k+1]
   if(!passage(w.G.get(n.at).get(dest),n)||w.blocked.has(dest)||!w.C.get(dest).walkable){
    check(k>0);n.pending={path:path.slice(k),reason:'blocked'};break
   }
   const f=forecast(n.carry,1,w.speed)
   n.at=dest;k++;n.carry=f.carryAfter;elapse(f.deltaSeconds)
   memory.observe();cadence()
   if(k<count&&interrupt?.(k)){
    n.pending={path:path.slice(k),reason:'event'};break
   }
  }
  facts.push({kind:'Moved',feet:k*5})
  if(n.pending)facts.push({kind:'Paused'})
  break
 }
 case 'CancelRemaining':
  keys(cmd,['op']);check(s.pending);n.pending=null;facts.push({kind:'PendingCancelled'});break
 case 'Open':{
  keys(cmd,['op','edge'])
  const e=w.E.get(cmd.edge)
  check(w.sight(s.at,s.opened).edges.has(e)&&canOpen(w,s,e))
  n.opened=[...s.opened,e.door].sort()
  memory.observe();facts.push({kind:'DoorOpened'});break
 }
 case 'Talk':{
  keys(cmd,['op','target','topic'])
  const o=w.entities.get(cmd.target),q=o?.topics?.find(t=>t.id===cmd.topic)
  check(q&&reach(w,s,o)&&!s.answers.some(x=>x.topic===q.id))
  n.answers=[...s.answers,{instance:o.instance,actor:o.id,topic:q.id,reply:q.replyKey}]
  elapse(600);cadence();facts.push({kind:'Answered'});break
 }
 default:throw Error('invalid')
 }
 memory.finish()
 if(n.at!==s.at){
  n.domain=structuredClone(s.domain)
  w.service.row(n.domain,n.domain.main).placement.cell=n.at
 }
 delete n.at
 return {state:n,facts,due,deltaSeconds:n.elapsedSeconds-s.elapsedSeconds,outcome:n.pending?'paused':'committed'}
}
