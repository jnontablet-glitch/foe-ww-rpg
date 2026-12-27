// Settlement presentation only. Values come from authorized results, never local timers.
// This module has no worker or storage access. It deliberately defines no wire format.
const feet=n=>n.toLocaleString('en-US')+' ft'
const duration=n=>{
 const m=Math.floor(n/60),s=n%60
 if(m&&s)return m+'m '+s+'s'
 return [m&&m+' min',(s||!m)&&s+' s'].filter(Boolean).join(' ')
}
const el=(type,label,cls)=>{
 const e=document.createElement(type)
 e.textContent=label
 if(cls)e.className=cls
 return e
}
export function campaignTime({yearAEW,day,time}){
 return yearAEW+' AEW · DAY '+day+' · '+time
}
export function routeSummary({distance,seconds}){
 return feet(distance)+' · +'+duration(seconds)
}
export function activityLabel(seconds){
 return seconds==null?'Primary action':'Primary · +'+duration(seconds)
}
export function previewCopy(route){
 return {
  title:'Walk '+feet(route.distance),
  description:route.seconds===0?'Clock unchanged. Partial progress carries forward.':'Time to walk · '+duration(route.seconds)+'.',
  action:'Walk '+feet(route.distance)
 }
}
export function receiptCopy(result){
 if(result.retry)return 'Already saved. Current campaign restored.'
 if(result.activity)return 'Conversation · +'+duration(result.seconds)
 return 'Walked '+routeSummary(result)+(result.seconds===0?' · Progress saved.':'')
}
export function settlementHUD(root){
 const clock=root.querySelector('#clock'),hud=root.querySelector('#hud')
 // Replace the old block completely so no old action stays in the tab order.
 const stats=el('div','','pace'),pending=el('div','')
 pending.id='pending'
 stats.setAttribute('aria-live','polite')
 stats.setAttribute('aria-atomic','true')
 clock.setAttribute('aria-label','Campaign time')
 hud.classList.add('settlement')
 hud.replaceChildren(stats,pending)
 function slot(label,value){
  const section=el('div','')
  section.append(el('span',label),el('b',value))
  return section
 }
 const speed=slot('Speed',''),progress=slot('Walk progress',''),route=slot('Route',''),primary=slot('Primary','')
 stats.append(speed,progress,route,primary)
 function showRoute(label,walk){
  route.firstChild.textContent=label
  route.lastChild.textContent=walk?routeSummary(walk):'Select ground'
  route.classList.toggle('forecast',label==='Preview')
 }
 let current
 function show(view){
  current=view
  clock.textContent=campaignTime(view.clock)
  clock.setAttribute('aria-label','Campaign time '+clock.textContent)
  speed.lastChild.textContent=feet(view.speed)+' / 6 s'
  primary.lastChild.textContent=view.available?'Ready':'Unavailable'
  const carry=view.progress
  progress.lastChild.textContent=carry
  const hint=carry==='0/1'?'No partial step saved':carry+' of the next six-second increment saved'
  progress.title=hint
  progress.lastChild.setAttribute('aria-label',hint)
  pending.replaceChildren()
  const paused=view.interruption
  if(paused){
   pending.append(el('div',(paused.reason==='blocked'?'Blocked · ':'Paused · ')+(paused.seconds==null?feet(paused.distance):routeSummary(paused))))
   for(const [label,fn] of [['Confirm walk',paused.confirm],['Cancel route',paused.cancel]]){
    if(!fn)continue
    const b=el('button',label)
    b.onclick=()=>{if(current===view)fn()}
    pending.append(b)
   }
  }
  restore()
 }
 function restore(){
  if(!current)return
  const p=current.interruption
  if(p){
   route.classList.remove('forecast')
   route.firstChild.textContent=p.confirm?'After walk':'Route'
   route.lastChild.textContent=p.confirm?p.after:'Blocked'
   return
  }
  showRoute(current.last?'Last walk':'Route',current.last)
 }
 // A preview only replaces the route slot. Matching and invalidation belong to the caller.
 return {show,preview:walk=>showRoute('Preview',walk),restore}
}
