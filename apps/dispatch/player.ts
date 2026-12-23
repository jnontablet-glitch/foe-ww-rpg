import { command } from '../../packages/local/engine.ts'
import { request, response, id, type Action, type Intent, type View, type Request, type Response } from '../../packages/local/contracts.ts'
import standard from '../../content/modules/last-dispatch/standard.json?raw'
import exact from '../../content/modules/last-dispatch/exact.json?raw'
import { download } from '../shared.ts'

const el = (key:string) => document.getElementById(key)!
const btn = (key:string) => el(key) as HTMLButtonElement
const put = (key:string, value:string) => el(key).textContent = value
const drawer = el('drawer') as HTMLDialogElement
const archive = el('archive') as HTMLSelectElement
const key = el('key') as HTMLInputElement
const file = el('file') as HTMLInputElement
const worker = new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
let view: View | undefined, head: number | null = null
let recovered = false, busy = false, uncertain = false
let last: Intent | undefined, selected = 0, observed = ''
const dirty = () => !!view && (recovered || head !== view.revision || uncertain)
const allowSwitch = () => !dirty() || confirm('Discard unsaved progress and switch campaigns?')
const verbs = {accept:'Accept job',open:'Open door',take:'Take pouch',close:'Close retrieval',deliver:'Deliver pouch',walk:'Walk'}
const hot = {accept:'A',open:'O',take:'T',close:'C',deliver:'D',walk:'W'}
function message(text:string, error=false) {
  if(view && el('notice').textContent && !el('game').hidden){
    const row=document.createElement('div')
    row.textContent=el('notice').textContent
    el('log').append(row)
    if(el('log').childElementCount>40)el('log').firstChild?.remove()
    el('log').scrollTop=el('log').scrollHeight
  }
  put('notice',text)
  el('notice').classList.toggle('error',error)
  put('filemsg',drawer.open && error ? text : '')
}

// Only a local bookmark. The worker owns all snapshots and validates every load.
const bookmarks = 'dispatch.bookmark.'
function campaigns() {
  const list = new Set<string>()
  if (view) list.add(view.campaign)
  try {
    for (const name of Object.keys(localStorage)) {
      const value = name.slice(bookmarks.length)
      if (name.startsWith(bookmarks) && id.safeParse(value).success) list.add(value)
    }
  } catch { /* A campaign can also be opened by UUID. */ }
  return [...list]
}
function showFiles() {
  if (busy) return
  const ids = campaigns()
  archive.replaceChildren(...ids.map(x=>new Option(x,x)))
  key.value = archive.value
  put('current',view ? 'Active campaign · '+view.campaign : 'Choose a campaign or enter its ID.')
  put('filemsg','')
  btn('export').disabled = !view
  drawer.showModal()
}
function setup(active:boolean) {
  el('setup').hidden = !active
  el('game').hidden = el('quick').hidden = active
  el('cancel').hidden = !view
}

type Kind='floor'|'self'|'door'|'clerk'|'shelf'
const viewport=el('viewport'), menu=el('menu'), general=el('commands') as HTMLDialogElement
const cells:HTMLButtonElement[]=[]
const seen=new Set<number>()
let kind:Kind='self', anchor:HTMLButtonElement|undefined, camera:number|undefined
function walk(v:View,x:number){
  return v.actions.find(a=>a.verb==='walk' && a.path.at(-1)===x)
}
function choice(v:View){
  if (kind==='floor') return walk(v,selected)
  return v.actions.find(a=>{
    if(kind==='door')return a.verb==='open' && a.target===v.door?.handle
    if(kind==='clerk' && v.contact)return (a.verb==='accept'||a.verb==='deliver') ?
      a.target===v.contact.handle : a.verb==='close' && v.closeEligible
    return kind==='shelf' && a.verb==='take' && a.target===observed
  })
}
function title(v:View,k:Kind,x:number){
  switch(k){
    case 'self':return '@ '+v.leader+' · X'+v.x
    case 'floor':return 'X'+x+' · '+x*5+' ft east of counter'
    case 'clerk':return 'C '+v.contact?.name+' · Counter X0'
    case 'shelf':return '% Shelf · X12'+(observed?' / '+v.objects.find(o=>o.handle===observed)?.mark:'')
    case 'door':return (v.door?.open?'/ Open':'+ Closed')+' door · X6 / X7'
  }
}
function clearTarget(){
  menu.hidden=true
  anchor=undefined
  observed=''
  kind='self'
  selected=view?.x??0
}
function pick(k:Kind,x:number,keyboard=false){
  if(!view || busy)return
  if(k!=='shelf')observed=''
  selected=x
  kind=k
  menu.hidden=false
  paint(view)
  if(keyboard)anchor?.focus({preventScroll:true})
}
function dismiss(focus=false){
  // The map can repaint between opening and dismissal. Resolve the live target.
  const target=kind, x=selected
  clearTarget()
  if(!view)return
  paint(view)
  if(focus){
    const current=target==='floor'?cells[x]:target==='self'?cells[view.x]:
      el('features').querySelector<HTMLButtonElement>('#'+target)
    const button=current?.isConnected && !current.disabled?current:cells[view.x]
    button?.focus({preventScroll:true})
  }
}
function glyph(b:HTMLButtonElement,k:Kind,x:number,sign:string,name:string,caption=''){
  b.replaceChildren(sign)
  if(caption){
    const t=document.createElement('span')
    t.className='caption'
    t.textContent=caption
    b.append(t)
  }
  b.setAttribute('aria-label',name)
  const active=!menu.hidden && k===kind && (k!=='floor'||x===selected)
  b.setAttribute('aria-pressed',String(active))
  if(active)anchor=b
  b.onclick=()=>pick(k,x)
  const show=()=>put('cursor',name)
  const reset=()=>put('cursor','')
  b.onpointerenter=show
  b.onfocus=show
  b.onpointerleave=reset
  b.onblur=reset
}
for(let i=0;i<13;i++){
  const b=document.createElement('button')
  el('map').append(b)
  cells.push(b)
}
function place(){
  if(!view || el('game').hidden)return
  const w=viewport.clientWidth, h=viewport.clientHeight
  const pitch=Math.min(80,w/15)
  viewport.style.setProperty('--pitch',pitch+'px')
  const left=Math.min(...seen),right=Math.max(...seen)
  const center=camera??(left+right)/2
  const pan=Math.max(right-6.4,Math.min(left+6.4,center))
  const px=(x:number)=>w/2+(x-pan)*pitch
  cells.forEach((b,i)=>b.style.left=px(i)+'px')
  for(const b of el('features').children)
    (b as HTMLElement).style.left=px(b.id==='door'?6.5:view.x)+'px'
  if(!anchor||menu.hidden)return
  const box=anchor.getBoundingClientRect(), field=viewport.getBoundingClientRect()
  const mx=box.left-field.left+box.width/2, my=box.top-field.top+box.height/2
  const gap=box.width/2+12
  const room=Math.max(mx,w-mx)-gap-8
  menu.style.width=Math.min(286,Math.max(200,room))+'px'
  const mw=menu.offsetWidth,mh=menu.offsetHeight
  const side=mx<w/2?mx+gap:mx-gap-mw
  // A crossing is narrower than it is tall. Reserve its caption and focus ring.
  const lane=kind==='floor'||kind==='door'
  const caption=anchor.querySelector('.caption')?.getBoundingClientRect()
  const above=Math.min(box.top,caption?.top??box.top)-field.top-12-mh
  const below=box.bottom-field.top+12
  const vertical=lane ? (above>=4?above:below+mh<=h-7?below:null) : null
  const y=vertical??my-mh/2
  const x=vertical===null?side:mx-mw/2
  menu.style.left=Math.max(5,Math.min(w-mw-6,x))+'px'
  menu.style.top=Math.max(4,Math.min(h-mh-7,y))+'px'
}
new ResizeObserver(place).observe(viewport)
function option(parent:string,name:string,fn:()=>void){
  const b=document.createElement('button')
  b.textContent=name
  b.onclick=fn
  el(parent).append(b)
  return b
}
function paint(v:View){
  const a=choice(v)
  const path=a?.verb==='walk'?a.path:[]
  anchor=undefined
  put('cursor','')
  cells.forEach((b,i)=>{
    const here=i===v.x, available=!!walk(v,i), known=seen.has(i)
    const mark=here?'@':!known?'?':path.includes(i)?(selected>v.x?'>':'<'):'.'
    b.disabled=!here&&!available
    b.className=here?'here':!known?'void':path.includes(i)?'path':''
    glyph(b,here?'self':'floor',i,mark,here?title(v,'self',i):!known?'Unknown':
      title(v,'floor',i)+(available?' · Walk':' · No move'),here?'YOU':available && (i===0||i===6||i===12)?'X'+i:'')
  })
  const features=el('features')
  // Keep an observed feature in the tab order across inspect and selection paints.
  for(const node of features.querySelectorAll('button')){
    if(!(node.id==='clerk'&&v.contact || node.id==='door'&&v.door ||
         node.id==='shelf'&&v.objects.length))node.remove()
  }
  function add(k:Kind,sign:string,label:string){
    const b=features.querySelector<HTMLButtonElement>('#'+k)??document.createElement('button')
    b.id=k
    b.className=v.x===0?'west':v.x===12?'east':''
    glyph(b,k,v.x,sign,title(v,k,v.x),label)
    if(!b.isConnected)features.append(b)
  }
  if(v.contact)add('clerk','C',v.contact.name)
  if(v.door)add('door',v.door.open?'/':'+',v.door.open?'OPEN':'DOOR')
  if(v.objects.length)add('shelf','%',v.objects.length+' POUCH'+(v.objects.length===1?'':'ES'))
  const current=title(v,kind,selected)
  put('selected',menu.hidden?'@ '+v.leader+' · X'+v.x+' · '+v.x*5+' ft east of counter':current)
  const clue=v.receipt?'Payment received. Open Files to export your campaign.':
    v.closeEligible?'Select C at the counter to close the annex retrieval.':
    v.actions.some(x=>x.verb==='deliver')?'Select C to hand over the pouch.':
    v.contract==='offered'?'Select C to speak to Carbon Copy.':
    v.actions.some(x=>x.verb==='open')?'Select + to open the cleared door.':
    v.actions.some(x=>x.verb==='take')?'Select % to compare the two pouches.':
    v.inventory.length?'Choose a floor dot west toward the counter at X0.':'Choose a floor dot east to walk toward the annex.'
  const help=a?.verb==='walk'?'Preview · '+path.length*5+' ft on the marked route. Confirm Walk to move.':
    a?.verb==='open'?'Open the door to reach the sorting annex.':
    a?.verb==='take'?'Selected the dispatch pouch with the red wax seal.':clue
  put('hint',uncertain?'Reply missing. Retry the same command or inspect.':help)
  if(menu.hidden){el('scene').replaceChildren();place();return}
  put('target',current)
  el('scene').replaceChildren()
  if(kind==='clerk' && v.contact)option('scene','Inspect clerk [P]',()=>{
    message(v.contact!.name+' · '+(v.receipt??'Request shown in Notebook.'))
    el('objective').closest('details')!.open=true
  })
  if(kind==='shelf')v.objects.forEach((o,i)=>{
    const b=option('scene',(observed===o.handle?'[x] ':'[ ] ')+(i+1)+'  ! '+o.mark,()=>{
      observed=o.handle
      paint(v)
      el('scene').querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
      message(o.name+' · '+(choice(v)?'Pickup available.':'No pickup available.'))
    })
    b.setAttribute('aria-pressed',String(observed===o.handle))
  })
  if(kind==='self')option('scene','Inspect player [I]',()=>btn('inspect').click())
  const note=!a?(kind==='shelf'?observed?'No pickup offered for this mark.':'Inspect a mark to choose a pouch.':
    kind==='door'?'The door is open.':kind==='clerk'?'No exchange available.':'You are here.'):
    a.verb==='walk'?path.length+' cells · '+(selected>v.x?'east':'west')+' · no round close':
    a.verb==='open'?'Cleared crossing · no round close':
    a.verb==='take'?'1 primary · annex round stays open':
    a.verb==='close'?'Finish annex round · 600 s':'Settlement · 1 primary · 600 s'
  put('cost',note)
  btn('act').disabled=!a||uncertain
  btn('act').hidden=!a
  put('act',a?(a.verb==='walk'?'Walk '+path.length*5+' ft':verbs[a.verb])+' ['+hot[a.verb]+']':'')
  place()
}
function render(v:View){
  seen.add(v.x)
  for(const a of v.actions)if(a.verb==='walk')a.path.forEach(x=>seen.add(x))
  if(kind==='floor'&&!walk(v,selected)||kind==='clerk'&&!v.contact||kind==='door'&&!v.door||
    kind==='shelf'&&(!v.objects.length||observed&&!v.objects.some(o=>o.handle===observed)))clearTarget()
  put('head','R'+v.revision+' · '+(recovered?'Recovery pending':dirty()?'Unsaved':'Saved'))
  put('save',recovered?'Promote save':'Save [S]')
  btn('retry').disabled=!last
  put('leader',v.leader)
  put('round',String(v.roundOrdinal))
  put('primary',v.primaryRemaining+' / 1 free')
  put('policy',v.policy==='dungeon'?'Annex · dungeon':'Unbound')
  put('clock',v.elapsedSeconds+' s')
  put('caps',v.caps+' caps')
  put('zone',(v.physicalZone==='yard'?'Relay yard':'Sorting annex')+' · X'+v.x)
  put('contract',v.contract)
  put('objective',v.objective)
  put('reward',v.reward+' caps')
  put('cargo',v.inventory.map(o=>'! '+o.name+' · '+o.mark).join(', ')||'No parcel held')
  put('receipt',v.receipt??'')
  put('distance',v.distanceUsedFt+' ft this round')
  paint(v)
}
function outcome(a:Action,old:View,v:View){
  const delta=v.elapsedSeconds-old.elapsedSeconds
  const what=a.verb==='walk'?'Walked X'+old.x+' to X'+v.x+' · '+Math.abs(old.x-v.x)*5+' ft':
    a.verb==='open'&&v.door?.open?'The annex door opens.':
    a.verb==='take'?'Holding '+v.inventory.map(o=>o.mark.toLowerCase()+' pouch').join(', ')+'.':
    a.verb==='close'?'Retrieval closed at the counter.':
    a.verb==='deliver'?v.receipt:'Accepted the dispatch from Carbon Copy.'
  return what+(delta?'  +'+delta+' s':'')
}

// One request outstanding. Drop late or unrelated replies, never repeat changed input.
function call(body:Request['body']) {
  const packet=request.parse({format:'local-request-1',id:crypto.randomUUID(),body})
  return new Promise<Response>((resolve,reject)=>{
    const timer=setTimeout(reject,10000)
    worker.onerror=()=>reject()
    worker.onmessageerror=()=>reject()
    worker.onmessage=e=>{
      if (e.data?.id!==packet.id) return
      clearTimeout(timer)
      const r=response.safeParse(e.data)
      if(r.success) resolve(r.data)
      else reject()
    }
    worker.postMessage(packet)
  })
}

async function run(body:Request['body']) {
  if (busy) return
  const op=body.op
  if ((op==='start'||op==='import'||op==='load') && !allowSwitch()) return
  if (op==='save' && recovered && !confirm('Replace the newer save with this recovery? The discarded save cannot be restored.')) return
  busy=true
  el('game').setAttribute('aria-busy','true')
  try {
    const r=await call(body)
    if (r.status!=='ok') {
      const problem=r.status==='conflict'?(op==='import'?'Campaign already exists here.':'Save conflict. Export live progress or load current.'):
        r.status==='storage'?'Storage unavailable. Retry or export live progress.':
        op==='load' && body.previous?'Previous save unavailable or invalid. Current session unchanged.':
        'Request rejected. Check the campaign ID or file.'
      const guidance = r.status==='invalid' && (op==='load'||op==='import')
        ? ' Check the save version. For B1 test saves use the original B1 reader or start a new campaign.'
        : ''
      message(problem+guidance,true)
      return
    }
    if (op==='export' && r.data) {
      download('Last-Dispatch-'+body.campaign+'.json',JSON.stringify(r.data))
      drawer.close()
      message('Live campaign exported.')
      return
    }
    const result=r.result
    const next=result?.view ?? r.view
    if (!next || (op==='act' && !result)) throw Error()
    let note='', error=false
    if (body.op==='act' && result) {
      if (result.status==='ok' || result.status==='retry') {
        last=body.intent
        note=(result.status==='retry'?'Already applied':'Confirmed · '+verbs[body.intent.action.verb])+
          ' at R'+result.committedRevision+' · Current R'+next.revision
        if(result.status==='ok'&&view)note=outcome(body.intent.action,view,next)
        camera=undefined
        clearTarget()
      } else {
        error=true
        last=undefined
        note=({stale:'Stale revision',conflict:'Command conflict',invalid:'Action unavailable'})[result.status]+
          ' · Refreshed at R'+next.revision+'.'
      }
    } else if (op==='save') {
      recovered=false
      note='Saved at R'+next.revision+'.'
    } else if (op==='inspect') {
      note='Inspected R'+next.revision+' · '+next.leader+' at X'+next.x+' · '+next.elapsedSeconds+' s'
    } else {
      clearTarget()
      seen.clear()
      camera=undefined
      el('log').replaceChildren()
      put('notice','')
      selected=next.x
      observed=''
      last=undefined
      recovered=body.op==='load' && !!body.previous
      setup(false)
      note=recovered?'Previous save opened. Review it before promotion.':'Campaign ready · '+next.leader
      try {localStorage.setItem(bookmarks+next.campaign,'1')}
      catch {note+=' · Bookmark unavailable. Copy the ID from Campaign files.'}
    }
    uncertain=false
    head=r.head
    view=next
    if (drawer.open) drawer.close()
    render(next)
    message(note,error)
  } catch {
    if (body.op==='act' && view) {
      uncertain=true
      last=body.intent
      render(view)
    }
    message(op==='import'?'Invalid save file.':'Response unavailable. Inspect before continuing.',true)
  } finally {
    busy=false
    el('game').removeAttribute('aria-busy')
  }
}

function play(a?:Action) {
  if (!view || !a || busy || uncertain) return
  if(a!==choice(view))return
  void run({op:'act',intent:command(view,a)})
}
btn('act').onclick=()=>{if(view)play(choice(view))}
btn('retry').onclick=()=>{if(last)void run({op:'act',intent:last})}
btn('new').onclick=()=>{if(!busy)setup(true)}
btn('cancel').onclick=()=>setup(false)
btn('start').onclick=()=>void run({op:'start',bytes:(el('variant') as HTMLSelectElement).value==='exact'?exact:standard})
btn('files').onclick=showFiles
btn('back').onclick=()=>drawer.close()
archive.onchange=()=>key.value=archive.value
for(const op of ['inspect','save','export'] as const)
  btn(op).onclick=()=>{if(view)void run({op,campaign:view.campaign})}
for(const op of ['reload','previous'])
  btn(op).onclick=()=>{
    if(!id.safeParse(key.value.trim()).success) return message('Check the campaign ID.',true)
    void run({op:'load',campaign:key.value.trim(),previous:op==='previous'})
  }
btn('import').onclick=()=>file.click()
file.onchange=async()=>{
  const f=file.files?.[0]
  file.value=''
  if(!f)return
  try {
    if(f.size>1000000) throw Error()
    await run({op:'import',data:JSON.parse(await f.text())})
  } catch {message('Invalid save file.',true)}
}

window.addEventListener('beforeunload',e=>{if(dirty() || busy)e.preventDefault()})
document.addEventListener('click',e=>{
  if (busy || e.detail>1) {e.preventDefault(); e.stopImmediatePropagation()}
},true)
btn('dismiss').onclick=()=>dismiss(true)
btn('center').onclick=()=>{if(view){camera=view.x;place();message('Camera centered on '+view.leader+'.')}}
btn('general').onclick=()=>{
  if(!view)return
  const v=view
  el('options').replaceChildren()
  const offer=(name:string,k:Kind,x=v.x)=>option('options',name,()=>{general.close();pick(k,x,true)})
  offer('@ '+v.leader,'self')
  if(v.contact)offer('C '+v.contact.name+' [P]','clerk')
  if(v.door)offer('Annex door [O]','door')
  if(v.objects.length)offer('% Shelf [B]','shelf')
  const stops=v.actions.flatMap(a=>a.verb==='walk'?[a.path.at(-1)!]:[])
  if(stops.length)offer('Preview route to X'+stops.at(-1),'floor',stops.at(-1))
  general.showModal()
}
btn('done').onclick=()=>general.close()
document.addEventListener('click',e=>{
  if(menu.hidden || !(e.target instanceof Element))return
  if(!e.composedPath().some(x=>x instanceof Element&&x.matches('#menu,#features,#map button,nav,dialog')))dismiss()
})
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||drawer.open||general.open)return
  if(busy||e.repeat){e.preventDefault();return}
  const k=e.key.toUpperCase()
  if(k==='F')return showFiles()
  if(!view||el('game').hidden)return
  if(k==='ESCAPE')return dismiss(true)
  const cmd=({G:'general',S:'save',I:'inspect',R:'center'} as Record<string,string>)[k]
  if(cmd)return btn(cmd).click()
  if(k==='ARROWRIGHT'||k==='ARROWLEFT'){
    e.preventDefault()
    const x=(kind==='floor'?selected:view.x)+(k==='ARROWRIGHT'?1:-1)
    if(walk(view,x)||x===view.x)pick(x===view.x?'self':'floor',x,true)
    return
  }
  if(k==='ENTER'&&!menu.hidden&&choice(view)&&
    (e.target===anchor||e.target===document.body)){
    e.preventDefault()
    btn('act').click()
    return
  }
  if(k==='P'&&view.contact){pick('clerk',view.x,true);el('scene').querySelector('button')?.click();return}
  if((k==='B'||k==='1'||k==='2')&&view.objects.length){
    pick('shelf',view.x,true)
    if(k!=='B')el('scene').querySelectorAll('button')[Number(k)-1]?.click()
    return
  }
  const a=choice(view)
  if(!menu.hidden&&a&&hot[a.verb]===k){play(a);return}
  if(k==='O'&&view.door)pick('door',view.x,true)
  if(['A','C','D'].includes(k)&&view.contact)pick('clerk',view.x,true)
})
