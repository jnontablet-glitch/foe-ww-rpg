import {token,check} from './codec.mjs'
import {clock,eligible,canOpen,reach,passage,preflight,route} from './reducer.mjs'
export function project(w,s,session){
 const refs=new Map(),rev=new Map()
 function h(id){
  if(!refs.has(id)){const t=token();refs.set(id,t);rev.set(t,id)}
  return refs.get(id)
 }
 const v=w.sight(s.at,s.opened)
 const terrain=[...v.cells].sort().map(id=>{
  const {x,y,surface,walkable}=w.C.get(id),occupied=id===s.at||w.blocked.has(id)
  return {handle:h(id),x,y,surface,walkable,occupied,enterable:walkable&&!occupied}
 })
 const remembered=s.seen.filter(k=>!v.cells.has(k)).map(k=>{
  const {x,y,surface}=w.C.get(k);return {x,y,surface}
 })
 const edges=[...v.edges].sort((a,b)=>a.id<b.id?-1:1).map(e=>{
  let [a,b]=e.ends
  if(!v.cells.has(a))[a,b]=[b,a]
  const r={handle:h(e.id),near:h(a),direction:w.direction(a,b),kind:e.kind,passable:passage(e,s),actions:[]}
  if(v.cells.has(b))r.far=h(b)
  if(e.door){
   r.label=w.doors.get(e.door).label;r.state=r.passable?'open':'closed'
   if(canOpen(w,s,e))r.actions.push('Open')
  }
  return r
 })
 const actor=h(w.player.id),actors=[{handle:actor,cell:h(s.at),name:w.player.name,controlled:true,actions:[]}],objects=[]
 for(const o of w.entities.values()){
  if(!v.cells.has(o.cell))continue
  const inReach=reach(w,s,o),base={handle:h(o.id),cell:h(o.cell)}
  if(o.topics){
   const p={...base,name:o.name,description:o.description,controlled:false,inReach,actions:['Select']}
   if(s.primary&&inReach&&!s.pending){
    const topics=o.topics.filter(q=>!s.answers.some(a=>a.topic===q.id)).map(q=>({handle:h(q.id),question:q.question}))
    if(topics.length){p.actions.push('Talk');p.topics=topics}
   }
   actors.push(p)
  }else objects.push({...base,label:o.label,text:o.text,actions:inReach?['Read','Inspect']:['Read']})
 }
 const notebook=s.answers.map(a=>{
  const o=w.entities.get(a.actor)
  return {handle:h(a.reply),speaker:o.name,text:o.topics.find(q=>q.id===a.topic).answer}
 })
 const frame={actor,actors,objects,terrain,remembered,edges,notebook,session,revision:s.revision,context:'settlement',
 clock:clock(s,w.d.clock),primary:s.primary,usedFeet:s.used,remainingFeet:3000-s.used,canClose:eligible(s)}
 if(s.pending){
  const {ordinal,path}=s.pending,needsClose=ordinal===s.ordinal
  const p=frame.pending={handle:token(),feetRequested:5*(path.length-1),canCancel:true,canConfirm:false,needsClose}
  try{preflight(w,s,path);p.path=path.map(k=>refs.get(k));p.canConfirm=!needsClose}catch{}
 }
 return {frame,refs,rev}
}
export function decode(w,s,view,r){
 const {frame:f,refs,rev}=view,op=r.op
 check(r.actor===f.actor&&r.expectedRevision===s.revision)
 const entity=w.entities.get(rev.get(r.target))
 switch(op){
 case 'Select':{
  const target=[...f.actors,...f.objects,...f.edges,...f.terrain].find(t=>t.handle===r.target)
  check(target);return {result:target}
 }
 case 'Read':{
  const fact=[...f.objects,...f.notebook].find(t=>t.handle===r.fact);check(fact)
  return {result:{text:fact.text}}
 }
 case 'Inspect':
  check(entity?.verbs?.includes('Inspect')&&reach(w,s,entity))
  return {result:{text:entity.feedback},outcome:'noEffect'}
 case 'Preview':{
  check(!s.pending)
  if(r.approach)check(w.entities.get(rev.get(r.approach))?.topics)
  const path=r.path?r.path.map(t=>rev.get(t)):route(w,s,rev.get(r.destination),w.entities.get(rev.get(r.approach)))
  const k=!r.path&&path.length===1?0:preflight(w,s,path)
  return {result:{path:path.map(k=>refs.get(k)),totalFeet:5*(path.length-1),payableFeet:k*5,remainingFeet:5*(path.length-1-k),stop:refs.get(path[k])}}
 }
 case 'Walk':return {op,path:r.path.map(k=>rev.get(k))}
 case 'Open':return {op,edge:rev.get(r.edge)}
 case 'Talk':return {op,target:rev.get(r.target),topic:rev.get(r.topic)}
 case 'ConfirmRemaining':case 'CancelRemaining':check(f.pending&&f.pending.handle===r.pending);return {op}
 case 'CloseRound':return {op}
 default:throw Error('invalid')
 }
}
