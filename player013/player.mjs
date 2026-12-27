import {settlementHUD,activityLabel,campaignTime,previewCopy,receiptCopy,routeSummary} from './settlement.mjs'
// WW13 player. The worker owns character state and disclosure.
const $=id=>document.getElementById(id)
const map=$('map'), layer=$('layer'), menu=$('menu'), panel=$('panel'), body=$('body')
const main=document.querySelector('main')
const reader=createInspection({map})
const version='ww13.wire.1', shelf='ww13.player.campaigns.1'
const worker=new Worker('./entry.mjs',{type:'module'})
const pace=settlementHUD(document)
let display,last
const fraction=c=>c.p+'/'+c.q
function valid(f){
 return validActors(f)&&f.context==='settlement'&&f.travel?.incrementSeconds===6&&Number.isInteger(f.travel.speedFeet)&&f.travel.speedFeet>0&&
  typeof f.travel.carry?.p==='string'&&typeof f.travel.carry.q==='string'&&
  f.talkSeconds===600&&Array.isArray(f.rememberedEdges)&&[0,1].includes(f.primary)&&
  /^\d\d:\d\d:\d\d$/.test(f.clock?.time)&&!['remainingFeet','usedFeet','canClose'].some(k=>k in f)
}
function project(f){
 const p=f.pending
 const act=op=>()=>{if(frame===f)write(op,{pending:p.handle})}
 return {clock:f.clock,speed:f.travel.speedFeet,progress:fraction(f.travel.carry),available:f.primary===1,
  talkSeconds:f.talkSeconds,last,history:f.rememberedEdges,
  interruption:p&&{distance:p.feetRequested,reason:p.reason,after:p.carryAfter&&fraction(p.carryAfter),seconds:p.deltaSeconds,
   confirm:p.canConfirm&&p.path&&p.carryAfter&&Number.isInteger(p.deltaSeconds)&&act('ConfirmRemaining'),
   cancel:p.canCancel&&act('CancelRemaining')}}
}
let session,epoch=0,generation=0,frame,cells,hero,origin,focus,selection,preview
let opener
let zoom=36,cam={x:0,y:0},busy=false,unresolved,drag
const node=(tag,text,style)=>{
 const e=document.createElement(tag)
 e.textContent=text
 if(style)e.className=style
 return e
}
function button(label,fn,style){
 const b=node('button',label,style)
 b.onclick=fn
 return b
}
const pos=c=>c.x+', '+c.y
const distance=n=>n.toLocaleString('en-US')+' ft'
const time=f=>campaignTime(f.clock)
function log(text){
 $('log').prepend(node('div',text))
 $('log').scrollTop=0
 if($('log').childElementCount>80)$('log').lastChild.remove()
}
function modal(title,...content){
 $('title').textContent=title
 body.replaceChildren(...content.map(x=>typeof x==='string'?node('p',x):x))
 if(frame&&!busy)body.append(button('Return to map',()=>panel.close()))
 if(!panel.open)panel.showModal()
 body.querySelector('button,select')?.focus()
}
panel.oncancel=e=>{if(!frame||busy)e.preventDefault()}
panel.onclose=()=>{if(frame&&!panel.open&&menu.hidden)map.focus({preventScroll:true})}
function list(){
 try{return JSON.parse(localStorage.getItem(shelf)||'[]').filter(a=>/^[0-9a-f]{32}$/.test(a.id))}catch{return []}
}
function remember(){
 const row={id:session,stamp:time(frame),revision:frame.revision}
 try{localStorage.setItem(shelf,JSON.stringify([row,...list().filter(a=>a.id!==session)]))}
 catch{log('Local resume list unavailable. Copy your campaign key under Campaign → Local key & recovery.')}
}
function campaign(message=''){
 if(busy)return
 dismiss()
 const rows=list(), pick=node('select','')
 pick.setAttribute('aria-label','Local campaign')
 for(const r of rows)pick.add(new Option(r.stamp+' · '+r.id.slice(0,6),r.id))
 const key=node('input','')
 key.placeholder='Local campaign key'
 key.setAttribute('aria-label',key.placeholder)
 key.value=session||pick.value
 pick.onchange=()=>key.value=pick.value
 const through=node('input','')
 through.type='number';through.min=0;through.max=4096
 through.placeholder='Verified saves through change number'
 through.setAttribute('aria-label',through.placeholder)
 const details=node('details','')
 details.append(node('summary','Local key & recovery'),key,button('Resume by key',()=>start('load',key.value.trim())),
 node('p','Copy a verified sequence of changes into a new campaign. Enter 0 for the start. The original stays intact.'),through,
 button('Recover a separate copy',()=>{if(through.value&&through.checkValidity())start('recover',key.value.trim(),Number(through.value))}))
 const previous=node('a','Paperweight C ↗  ·  prior saves');previous.href='./c/index.html'
 const legacy=node('a','Last Dispatch ↗  ·  separate manual saves')
 legacy.href='./c/last-dispatch/index.html'
 const prior=node('a','Paperweight B2 ↗  ·  earlier saves')
 prior.href='./c/b2/index.html'
 modal('Paperweight  /  Freight Office',...(message?[message]:[]),
 'Explore the yard and speak with its workers. Select ground to plan a walk. Actions save automatically in this browser.',
 ...(rows.length?[pick,button('Resume campaign',()=>start('load',pick.value),'primary')]:[]),
 button('New campaign',()=>start('create'),rows.length?'':'primary'),
 ...(frame?[button('Export verified records',download)]:[]),details,previous,prior,legacy,
 node('small','Campaigns stay separate. Export is a private archive. Import and migration are unavailable.'))
}
function call(data){
 const channel=new MessageChannel()
 return new Promise(resolve=>{
  function done(v){clearTimeout(timer);channel.port1.close();resolve(v)}
  const timer=setTimeout(()=>done(null),12000)
  channel.port1.onmessage=e=>done(e.data)
  channel.port1.onmessageerror=()=>done(null)
  worker.postMessage(data,[channel.port2])
 })
}
async function download(){
 const id=session,load=epoch
 const r=await call({control:'export'})
 if(id!==session||load!==epoch)return
 if(!(r?.bytes instanceof Uint8Array)){campaign('Export could not be verified. Original records kept.');return}
 const a=node('a','')
 a.href=URL.createObjectURL(new Blob([r.bytes],{type:'application/json'}))
 a.download='Paperweight-'+id+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function start(control,id,through){
 if(busy)return
 reader.clear()
 ++epoch;++generation
 busy=true;frame=null;session=null;unresolved=null;main.hidden=true;last=null
 $('clock').textContent='';$('log').replaceChildren()
 modal('Paperweight','Checking campaign records…')
 const r=await call(control==='create'?{control}:control==='load'?{control,session:id}:{control,session:id,through})
 if(!r?.session){busy=false;campaign('Unable to open. Check the local key, browser storage or recover a separate copy.');return}
 session=r.session
 await refresh(0,'Campaign ready. Select ground or a person.')
}
function reset(){
 if(display)pace.restore()
 opener=null
 selection=preview=null
 menu.hidden=true;menu.replaceChildren()
}
function dismiss(){
 if(busy)return
 const trigger=opener
 generation++;reset()
 if(!frame)return
 // The map has one keyboard cursor. Rail buttons keep their exact DOM identity.
 const live=trigger?.isConnected&&!trigger.disabled&&trigger.getClientRects().length
 if(trigger&&!live)focus=origin
 paint()
 if(live)trigger.focus()
 else map.focus({preventScroll:true})
}
function adopt(f){
 reader.bind(f)
 frame=f;cells=new Map(f.terrain.map(c=>[c.handle,c]))
 hero=f.actors.find(a=>a.handle===f.actor)
 origin=cells.get(hero.cell);focus=origin;cam={x:origin.x,y:origin.y}
 busy=false;unresolved=null;reset()
 $('retry').hidden=true
 if(panel.open)panel.close()
 main.hidden=false
 display=project(f);remember()
 render();map.focus({preventScroll:true})
}
async function refresh(minimum,message){
 reader.clear()
 const g=++generation,id=session,load=epoch
 const r=await call(JSON.stringify({version,session:id,op:'View'}))
 if(g!==generation||id!==session||load!==epoch)return
 if(r?.version!==version||r.outcome!=='query'||!valid(r.frame)||r.frame.session!==session||r.frame.revision<minimum||r.revision!==r.frame.revision){
  busy=false;frame=null;main.hidden=true
  campaign('Could not verify current state. Resume the campaign or recover a verified copy.');return
 }
 last=null;adopt(r.frame);log(r.frame.pending?'Interrupted walk. Review the route controls.':message)
}
const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
function request(op,args={},write=false){
 return JSON.stringify({version,session,actor:frame.actor,expectedRevision:frame.revision,op,...args,...(write?{requestId:ticket()}:{})})
}
function retryable(raw,text){
 busy=false;unresolved=raw;log(text)
 $('retry').hidden=false
 $('retry').onclick=()=>send(raw)
 $('retry').focus()
}
async function send(raw,accept){
 if(busy||!frame)return
 const q=JSON.parse(raw),write=!!q.requestId
 if(q.session!==session)return
 if(unresolved&&unresolved!==raw){$('retry').focus();return}
 const g=++generation,load=epoch,base=frame.revision
 if(write){busy=true;reset();paint();$('retry').hidden=true;$('caption').textContent='Saving action…'}
 const r=await call(raw)
 if(load!==epoch||session!==q.session||g!==generation)return
 if(!r||r.requestId!==q.requestId||r.version!==version||!Number.isInteger(r.revision)||r.revision<base){
  if(write)retryable(raw,'No matching confirmation. Retry this exact action to check its result.')
  else log('No current response. Try again.')
  return
 }
 if(r.outcome==='storageFailure'){
  if(r.reason==='quarantine')reader.clear()
  const message=r.reason==='capacity'?'Campaign capacity reached. Export verified records.':
   r.reason==='quarantine'?'Storage verification failed. Use Campaign to recover a separate copy.':'Save failed. Free browser space and retry.'
  busy=false;unresolved=null;paint()
  if(write&&r.reason==='storage')retryable(raw,message)
  else log(message)
  return
 }
 if(r.outcome==='rejected'||(!write&&r.revision!==base)){
  busy=true;reset();paint()
  await refresh(Math.max(base,r.revision),q.op==='Preview'?'Route unavailable. Select another destination.':'Unavailable. Select again.')
  return
 }
 if(!write){if(r.result)accept(r.result);return}
 if(!r.frame||r.frame.session!==session||r.frame.revision!==r.revision){
  retryable(raw,'Action unconfirmed. Retry to check the saved result.');return
 }
 if(!valid(r.frame)||!['committed','paused','retry'].includes(r.outcome)){
  reader.clear()
  retryable(raw,'Unable to verify this reply. Retry the original action.');return
 }
 const moved=r.facts.find(f=>f.kind==='Moved')
 if(r.outcome==='retry')last=null
 else if(moved)last={distance:moved.feet,seconds:r.deltaSeconds}
 adopt(r.frame)
 if(r.outcome==='retry'){log('Already saved. Current campaign restored.');return}
 for(const fact of r.facts){
  if(fact.kind==='Moved')log(receiptCopy(last))
  if(fact.kind==='Paused')log('Route paused. Review the remaining walk.')
  if(fact.kind==='PendingCancelled')log('Remaining walk cancelled.')
  if(fact.kind==='DoorOpened')log(frame.edges.find(e=>e.handle===fact.edge).label+' opened. You stayed in place.')
  if(fact.kind==='Answered'){
   const n=frame.notebook.find(a=>a.handle===fact.fact)
   log(n.speaker+' · Answer saved to notebook.')
   modal(n.speaker,n.text,receiptCopy({activity:true,seconds:r.deltaSeconds})+' · '+time(frame),button('Leave',()=>panel.close(),'primary'))
  }
 }
}
function write(op,args){
 if(busy||unresolved)return
 if(panel.open)panel.close()
 send(request(op,args,true))
}
function query(op,args,fn){
 return send(request(op,args),fn)
}
const delta={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]}
function anchor(t){
 if(!t.near)return cells.get(t.cell)||t
 const c=cells.get(t.near),[dx,dy]=delta[t.direction]
 return {x:c.x+dx/2,y:c.y+dy/2}
}
const screen=c=>[map.clientWidth/2+(c.x-cam.x)*zoom,map.clientHeight/2+(c.y-cam.y)*zoom]
const targets=()=>[...frame.actors.filter(a=>!a.controlled),...frame.objects,...frame.edges.filter(e=>e.kind==='door')]
const name=t=>t.name||t.label||t.surface||t.kind
const glyph=t=>t.controlled?'@':t.name?t.name[0]:t.near?(t.passable?'/':'+'):'!'
function describe(t){
 if(t.controlled)return 'You'
 if(t.name)return t.inReach?'In reach':'Out of reach'
 if(t.near)return t.direction+' · '+(t.state||t.kind)
 if(t.cell)return t.actions.includes('Inspect')?'In reach':'Visible'
 return t.surface+(t.occupied?' · occupied':t.walkable?'':' · blocked')
}
function render(){
 $('clock').textContent=time(frame)
 $('character').textContent='@  '+hero.name
 pace.show(display)
 $('targets').replaceChildren(...targets().map(t=>{
  const b=button(glyph(t)+'  '+name(t),event=>choose(t,event.currentTarget))
  b.title=describe(t)
  b.append(node('span',' · '+describe(t)))
  return b
 }))
 if(!$('targets').childElementCount)$('targets').textContent='No targets in sight'
 $('notes').textContent='Notebook '+frame.notebook.length
 paint()
}
function paint(){
 if(!frame)return
 const s=selection||focus, path=preview?.path||frame.pending?.path||[]
 const occupants=new Map([...frame.objects,...frame.actors].map(a=>[a.cell,a]))
 const fragment=document.createDocumentFragment()
 layer.style.setProperty('--s',zoom+'px')
 function mark(c,txt,style,t,label){
  const [x,y]=screen(c)
  const b=node(t?'button':'span',txt,style)
  b.style.left=x+'px';b.style.top=y+'px'
  if(t){
   b.tabIndex=-1;b.title=label;b.setAttribute('aria-label',label)
   b.onclick=()=>choose(t)
   if(selection?.handle===t.handle||selection?.handle===c.handle)b.classList.add('selected')
   if(!selection&&focus.handle===c.handle)b.classList.add('cursor')
  }else if(style.includes('memory')){
   b.setAttribute('role','img')
   b.setAttribute('aria-label',label)
  }else b.setAttribute('aria-hidden','true')
  fragment.append(b)
 }
 // Memory is projected afresh. No local history or hidden handles.
 const terrainGlyph=c=>c.surface==='gravel'?'.':c.surface==='brick'?':':'#'
 for(const c of frame.remembered)mark(c,terrainGlyph(c),'tile memory',null,'Remembered '+c.surface+' at '+pos(c))
 for(const c of frame.terrain){
  const t=occupants.get(c.handle),i=path.indexOf(c.handle,1)
  let style='tile '+(c.walkable?c.surface:'solid')
  let txt=terrainGlyph(c)
  if(t){style+=' '+(t.controlled?'me':t.name?'person':'item');txt=glyph(t)}
  if(i>0&&!t){
   style+=preview?' route':' later'
   const next=cells.get(path[i+1])
   txt=!next?'*':next.x>c.x?'>':next.x<c.x?'<':next.y>c.y?'v':'^'
  }
  mark(c,txt,style,t||c,(t?name(t):c.surface)+' at '+pos(c))
 }
 // Use only the last observed side and state supplied for presentation.
 const boundary=(x,y,d)=>{const [a,b]=delta[d];return [2*x+a,2*y+b].join(',')}
 const occupied=new Set(frame.edges.map(e=>{const c=cells.get(e.near);return c&&boundary(c.x,c.y,e.direction)}))
 for(const e of display.history){
  const key=boundary(...e.near,e.direction)
  if(occupied.has(key))continue
  occupied.add(key)
  const door=e.kind==='door'
  if(!['door','wall','counter'].includes(e.kind)||!Object.hasOwn(delta,e.direction))continue
  if(door&&!['open','closed'].includes(e.state))continue
  const [x,y]=e.near,[dx,dy]=delta[e.direction]
  const point={x:x+dx/2,y:y+dy/2}
  const label='Remembered '+(door?e.state+' ':'')+e.kind+' · '+e.direction+' of '+x+', '+y
  mark(point,door?(e.state==='open'?'/':'+'):'','edge memory '+(dx?'vertical ':'')+(door?'door':''),null,label)
 }
 for(const e of frame.edges){
  if(!['door','wall','counter'].includes(e.kind))continue
  const door=e.kind==='door'
  mark(anchor(e),door?glyph(e):'','edge '+('EW'.includes(e.direction)?'vertical ':'')+(door?'door':''),door?e:null,name(e)+' · '+e.state)
 }
 layer.replaceChildren(fragment)
 const c=s.near?cells.get(s.near):anchor(s)
 const subject=s.cell||s.near?s:occupants.get(c.handle)||s
 const barriers=frame.edges.filter(e=>!e.passable&&(e.near===c.handle||e.far===c.handle)&&e.kind!=='solid')
 const side=barriers.filter(e=>e.handle!==s.handle).map(e=>(e.near===c.handle?e.direction:({N:'S',E:'W',S:'N',W:'E'})[e.direction])+' '+name(e)).join(' · ')
 $('caption').textContent=preview?'Route · '+routeSummary(preview)+' · to '+pos(selection):
  pos(c)+' / '+(subject.cell||subject.near?name(subject)+' · ':'')+describe(subject)+(side?' · '+side:'')
 if(!menu.hidden)positionMenu()
}
function positionMenu(){
 const [x,y]=screen(anchor(selection)),[hx,hy]=screen(origin),w=map.clientWidth,h=map.clientHeight
 menu.classList.remove('tight')
 menu.style.maxWidth=''
 menu.style.maxHeight=(h-12)+'px'
 const a=menu.offsetWidth,b=menu.offsetHeight,r=zoom/2+8
 const clamp=(n,m)=>Math.max(5,Math.min(m-5,n))
 const choices=[[x+r,y-b/2],[x-a-r,y-b/2],[x-a/2,y+r],[x-a/2,y-b-r],[6,6],[w-a-6,h-b-6]]
 const scored=choices.map(([l,t],i)=>{
  l=clamp(l,w-a);t=clamp(t,h-b)
  function covers(u,v){return u>l-r&&u<l+a+r&&v>t-r&&v<t+b+r}
  return [Number(covers(x,y)||covers(hx,hy)),20*frame.actors.slice(1).filter(a=>covers(...screen(anchor(a)))).length+i+(preview?.path||[]).reduce((s,k)=>s+8*Number(covers(...screen(cells.get(k)))),0),l,t]
 }).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 let [blocked,,l,t]=scored[0]
 if(blocked){
  // Dock within a clear strip instead of clamping a full-size menu across a glyph.
  const left=Math.min(x,hx)-r-6,right=w-Math.max(x,hx)-r-6
  const top=Math.min(y,hy)-r-6,bottom=h-Math.max(y,hy)-r-6
  if(Math.max(left,right)>=175){
   menu.style.maxWidth=Math.floor(Math.max(left,right))+'px'
   l=left>=right?6:w-menu.offsetWidth-6
   t=clamp(y-menu.offsetHeight/2,h-menu.offsetHeight)
  }else{
   menu.style.maxHeight=Math.floor(Math.max(top,bottom))+'px'
   l=clamp(x-a/2,w-a)
   t=top>=bottom?6:h-menu.offsetHeight-6
  }
 }
 // Keep choices visible on short screens. Full character detail remains available.
 if(menu.scrollHeight>menu.clientHeight+1&&menu.querySelector(".look")){
  menu.classList.add('tight')
  t=clamp(t,h-menu.offsetHeight)
 }
 menu.style.left=l+'px';menu.style.top=t+'px'
}
function popup(title,description,actions){
 const h=node('h2','')
 const exit=button('×',dismiss);exit.setAttribute('aria-label','Dismiss')
 h.append(node('span',title),exit)
 const detail=node('p',description)
 const actor=frame.actors.includes(selection)&&!selection.controlled?selection:null
 let look
 if(actor){
  look=button('i',event=>reader.open(actor,event.currentTarget),'look')
  look.title='Inspect '+actor.name
  look.setAttribute('aria-label',look.title)
  look.setAttribute('aria-haspopup','dialog')
  h.insertBefore(look,exit)
 }
 if(actor?.topics?.length&&actor.actions.includes('Talk')&&frame.primary&&!frame.pending){
  h.firstChild.append(node('small',' · '+activityLabel(display.talkSeconds),'cost'))
 }
 menu.replaceChildren(h,detail,...actions)
 menu.hidden=false
 paint();(actions[0]||look||exit).focus({preventScroll:true})
}
function plan(args){
 query('Preview',args,r=>{
  preview={path:r.path,distance:r.totalFeet,seconds:r.deltaSeconds}
  selection=cells.get(r.path.at(-1))
  pace.preview(preview)
  const copy=previewCopy(preview)
  popup(copy.title,'Progress after walk · '+fraction(r.carryAfter),r.path.length>1?[button(copy.action,()=>write('Walk',{path:r.path}),'primary')]:[])
 })
}
function choose(t,trigger=null){
 if(t?.name&&!frame?.actors.includes(t))return
 if(busy||unresolved||!frame)return
 ++generation;reset();selection=t;opener=trigger
 focus=cells.get(t.near||t.cell)||t
 const [sx,sy]=screen(anchor(t))
 if(trigger||sx<zoom||sy<zoom||sx>map.clientWidth-zoom||sy>map.clientHeight-zoom)cam={...focus}
 paint()
 const actions=[]
 const add=(label,fn)=>actions.push(button(label,fn,actions.length?'':'primary'))
 const walkable=!frame.pending
 if(t.controlled){
  const object=frame.objects.find(o=>o.cell===t.cell)
  if(object)add(object.label,()=>choose(object))
  add('Status',statusPanel)
  return popup(hero.name,'You are here.',actions)
 }
 if(t.name){
  let desc=t.description+' '
  if(!t.inReach){
   const counter=frame.edges.some(e=>e.kind==='counter'&&[e.near,e.far].includes(t.cell)&&[e.near,e.far].includes(hero.cell))
   desc+=counter?'Counter blocks conversation.':'Out of reach.'
   if(walkable)add('Preview approach',()=>plan({approach:t.handle}))
  }else if(t.topics?.length&&t.actions.includes('Talk')&&frame.primary&&!frame.pending){
   desc+=activityLabel(frame.talkSeconds)
   for(const q of t.topics)add(q.question,()=>write('Talk',{target:t.handle,topic:q.handle}))
  }else desc+=frame.pending?'Resolve the interrupted route.':'No questions available.'
  return popup(t.name,desc,actions)
 }
 if(t.near){
  if(!frame.pending&&t.actions.includes('Open'))add('Open door',()=>write('Open',{edge:t.handle}))
  return popup(t.label,t.passable?'Open. Choose a destination to cross.':actions.length?'Closed. Opening leaves you here.':'Closed. Open unavailable here.',actions)
 }
 if(t.cell){
  add('Read',()=>read(t))
  if(t.actions.includes('Inspect'))add('Inspect',()=>query('Inspect',{target:t.handle},r=>{dismiss();modal(t.label,r.text)}))
  if(cells.get(t.cell).enterable&&walkable)add('Preview walk here',()=>plan({destination:t.cell}))
  return popup(t.label,describe(t),actions)
 }
 if(!t.enterable||!walkable)return popup(t.surface,t.enterable?'Resolve the interrupted route.':'Blocked.',[])
 plan({destination:t.handle})
}
function read(t){query('Read',{fact:t.handle},r=>{dismiss();modal(t.speaker||t.label,r.text)})}
function statusPanel(event){
 if(frame&&!busy&&!unresolved)reader.open(hero,event.currentTarget,last)
}
$('status').setAttribute('aria-haspopup','dialog')
$('status').onclick=statusPanel
$('files').onclick=()=>campaign()
$('notes').onclick=()=>{
 dismiss()
 modal('Notebook',...(frame.notebook.length?frame.notebook.map((n,i)=>button((i+1)+' · '+n.speaker+' — '+n.text.slice(0,34)+'…',()=>read(n))):['No replies recorded.']))
}
$('help').onclick=()=>{
 dismiss()
 modal('Field keys','Click the map or a name in view. Arrows move focus, Enter selects, Escape dismisses. Tab reaches doors and campaign controls. R centers. Use + / − or wheel to zoom. Drag to pan.',
 '@ you   ! object   # solid   . gravel   : brick\n+ closed door   / open door\nBars mark walls or counters. Dashed cells show remembered ground. Blank is unknown.\nArrows trace a preview. * marks its end. Dashed bars and doors show their last observed state.')
}
function center(){
 if(busy)return
 cam={...origin};focus=origin;dismiss()
}
$('center').onclick=center
function scale(step,x=map.clientWidth/2,y=map.clientHeight/2){
 if(busy)return
 const next=Math.max(24,Math.min(56,zoom+step))
 cam.x+=(x-map.clientWidth/2)*(1/zoom-1/next)
 cam.y+=(y-map.clientHeight/2)*(1/zoom-1/next)
 zoom=next;paint()
}
$('plus').onclick=()=>scale(4)
$('minus').onclick=()=>scale(-4)
map.onwheel=e=>{
 if(menu.contains(e.target)||e.ctrlKey)return
 e.preventDefault()
 const r=map.getBoundingClientRect()
 scale(-Math.sign(e.deltaY)*4,(e.clientX-r.left)*map.clientWidth/r.width,(e.clientY-r.top)*map.clientHeight/r.height)
}
map.onpointerdown=e=>{
 if(menu.contains(e.target)||busy||e.button)return
 drag={x:e.clientX,y:e.clientY,start:{...cam}}
}
map.onpointermove=e=>{
 if(!drag||!e.buttons||busy)return
 const dx=drag.x-e.clientX,dy=drag.y-e.clientY
 if(!drag.moved&&Math.hypot(dx,dy)<6)return
 if(!drag.moved){
  drag.moved=true;generation++;reset();map.setPointerCapture(e.pointerId)
 }
 const bounds=map.getBoundingClientRect()
 cam={x:drag.start.x+dx*map.clientWidth/bounds.width/zoom,y:drag.start.y+dy*map.clientHeight/bounds.height/zoom};paint()
}
map.onpointercancel=()=>drag=null
map.onpointerup=()=>{if(drag?.moved)map.focus();drag=null}
document.addEventListener('click',e=>{
 if(panel.open||reader.active)return
 if(unresolved&&e.target!==$('retry')&&e.target!==$('files')){e.preventDefault();e.stopPropagation();$('retry').focus();return}
 if(busy){e.stopPropagation();e.preventDefault();return}
 if(!menu.hidden&&!menu.contains(e.target)){
  e.stopPropagation();e.preventDefault();dismiss()
 }
},true)
document.addEventListener('keydown',e=>{
 if(reader.active)return
 if(e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();return}
 if(!frame||busy||panel.open||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.key==='Escape'){dismiss();return}
 if(!menu.hidden){
  if(['Tab','ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault()
   const b=[...menu.querySelectorAll('button')].filter(e=>e.getClientRects().length)
   b[(b.indexOf(document.activeElement)+(e.shiftKey||e.key==='ArrowUp'?-1:1)+b.length)%b.length].focus()
  }
  return
 }
 if(e.key.toLowerCase()==='r')return center()
 if(['+','=','-'].includes(e.key))return scale(e.key==='-'?-4:4)
 if(e.target!==map)return
 if(e.key==='Enter'||e.key===' '){
  e.preventDefault();choose([...frame.actors,...frame.objects].find(a=>a.cell===focus.handle)||focus);return
 }
 const dir={ArrowUp:'N',ArrowRight:'E',ArrowDown:'S',ArrowLeft:'W'}[e.key]
 if(!dir)return
 e.preventDefault()
 const [dx,dy]=delta[dir]
 const c=frame.terrain.find(t=>t.x===focus.x+dx&&t.y===focus.y+dy)
 if(!c)return
 generation++;reset();focus=c
 const [x,y]=screen(c)
 if(x<zoom||x>map.clientWidth-zoom||y<zoom||y>map.clientHeight-zoom)cam={...c}
 paint()
})
new ResizeObserver(()=>paint()).observe(map)
campaign()

// TECH v0.3, T06-browser only. No connection, lookup, storage or private projector.
function validActors(f){
 if(!f || !Array.isArray(f.actors) || !Array.isArray(f.terrain) ||
    !f.actor || !f.session || !Number.isSafeInteger(f.revision))return false
 const selfKeys=new Set(['name','controlled','handle','cell','actions','inspection'])
 const residentKeys=new Set([...selfKeys,'inReach','description','topics'])
 const live=new Set(f.terrain.map(t=>t?.handle))
 const seen=new Set(), occupied=new Set()
 for(const a of f.actors){
  if(typeof a?.handle!=='string' || !a.handle || seen.has(a.handle) || !a.cell || !live.has(a.cell) || occupied.has(a.cell))return false
  const self=a.handle===f.actor, info=a.inspection
  const allowed=self?selfKeys:residentKeys
  if(Object.keys(a).some(k=>!allowed.has(k))||!Array.isArray(a.actions))return false
  if(a.controlled!==self || typeof a.name!=='string' || !a.name ||
     !info || Array.isArray(info) || Object.keys(info).length!==1 ||
     !Object.hasOwn(info,'audience') || info.audience!==(self?'self':'observed'))return false
  if(!self && (typeof a.description!=='string'||typeof a.inReach!=='boolean'))return false
  seen.add(a.handle);occupied.add(a.cell)
 }
 return seen.has(f.actor)
}

function createInspection({map}){
 const dialog=document.createElement('dialog')
 dialog.id='inspection'
 dialog.setAttribute('aria-labelledby','inspection-name')
 map.ownerDocument.body.append(dialog)
 let frame,origin,revision,session
 function add(container,tag,text,cls){
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text!==null)n.textContent=text
  container.append(n)
  return n
 }
 // Scrub text nodes as well as releasing the old tree, even for held DOM references.
 function erase(){
  const nodes=document.createTreeWalker(dialog,NodeFilter.SHOW_TEXT)
  while(nodes.nextNode())nodes.currentNode.data=''
  dialog.replaceChildren()
 }
 function dismiss(restore=true){
  const back=origin
  origin=null
  if(dialog.open)dialog.close()
  erase()
  if(restore)(back?.isConnected&&back.getClientRects().length?back:map).focus({preventScroll:true})
 }
 function clear(){
  frame=session=revision=null
  dismiss(false)
 }
 function bind(next){
  clear()
  if(!validActors(next))return false
  frame=next;session=next.session;revision=next.revision
  return true
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
 dialog.addEventListener('close',()=>{if(!dialog.open&&origin)dismiss()})
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom){
   e.preventDefault();e.stopPropagation();dismiss()
  }
 })
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss()}
  if(e.key==='Tab'){
   e.preventDefault()
   const close=dialog.querySelector('button'),body=dialog.querySelector('section')
   const next=document.activeElement===close?body:close
   next.focus({preventScroll:true})
  }
 })
 function open(actor,button,last){
  if(dialog.open||!frame||!button?.isConnected||!button.getClientRects().length||
     frame.session!==session||frame.revision!==revision||!frame.actors.includes(actor)||!validActors(frame))return false
  origin=button
  const self=actor.controlled
  const head=add(dialog,'header',null)
  const title=add(head,'div',null)
  add(title,'small',self?'STATUS  /  YOU':'IN VIEW  /  CHARACTER')
  add(title,'h2',actor.name).id='inspection-name'
  const close=add(head,'button','Close')
  close.type='button'
  close.onclick=()=>dismiss()
  const body=add(dialog,'section',null)
  body.tabIndex=0
  body.setAttribute('aria-label',self?'Travel status':'Visible details')
  if(self){
   const {travel:t,clock:c,pending:p}=frame
   const list=add(body,'dl',null)
   function row(label,value){
    const group=add(list,'div',null)
    add(group,'dt',label);add(group,'dd',value)
   }
   row('Campaign time',campaignTime(c))
   row('Ground speed',t.speedFeet+' ft / '+t.incrementSeconds+' s')
   row('Walk progress',t.carry.p+'/'+t.carry.q+' toward the next '+t.incrementSeconds+' s')
   row('Primary action',frame.primary?'Ready':'Unavailable')
   if(p)row(p.reason==='blocked'?'Blocked route':'Paused route',p.feetRequested+' ft'+(Number.isInteger(p.deltaSeconds)?' · +'+p.deltaSeconds+' s':''))
   if(last)row('Last walk',last.distance+' ft · +'+last.seconds+' s')
  }else{
   add(body,'strong',actor.inReach?'In reach':'Out of reach')
   add(body,'p',actor.description)
  }
  dialog.showModal()
  close.focus({preventScroll:true})
  return true
 }
 return {open,bind,clear,get active(){return dialog.open}}
}
