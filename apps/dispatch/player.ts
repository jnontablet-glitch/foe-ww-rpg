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

function walk(v:View, x:number) {
  return v.actions.find(a=>a.verb==='walk' && a.path.at(-1)===x)
}
function choice(v:View) {
  if (selected !== v.x) return walk(v,selected)
  return v.actions.find(a=>a.verb!=='walk' && (a.verb!=='take' || a.target===observed))
}
function render(v:View) {
  if (selected!==v.x && !walk(v,selected)) selected=v.x
  if (!v.objects.some(o=>o.handle===observed)) observed=''
  put('head','R'+v.revision+' · '+(recovered?'Recovery pending':dirty()?'Unsaved':'Saved'))
  put('save',recovered?'Promote save':'Save [S]')
  btn('retry').disabled=!last
  put('leader',v.leader)
  put('round',String(v.roundOrdinal))
  put('primary',v.primaryRemaining?'1 / 1 free':'0 / 1 free')
  put('policy',v.policy==='dungeon'?'Annex · dungeon':'Unbound')
  put('clock',v.elapsedSeconds+' s')
  put('caps',v.caps+' caps')
  put('zone',(v.physicalZone==='yard'?'Relay yard':'Sorting annex')+' · X'+v.x)
  put('contract',v.contract)
  put('objective',v.objective)
  put('reward',v.reward+' caps')
  put('cargo',v.inventory.map(o=>o.name+' · '+o.mark).join(', ') || 'No parcel held')
  put('receipt',v.receipt ?? '')
  put('distance',v.distanceUsedFt+' ft this round')
  put('selected','X'+selected+' · '+selected*5+' ft east of counter')
  const map = el('map')
  for (let i=0;i<=12;i++) {
    const b=map.children[i] as HTMLButtonElement
    const here=i===v.x, reachable=!!walk(v,i)
    b.disabled=!here && !reachable
    b.className=here?'here':reachable?'reach':''
    b.setAttribute('aria-pressed',String(i===selected))
    b.setAttribute('aria-label','X'+i+' · '+(here?'Brass Key':reachable?'Reachable':'Unavailable'))
    b.firstElementChild!.textContent=here?'@':reachable?'·':'–'
  }
  const scene=el('scene')
  const focused=scene.contains(document.activeElement)
  scene.replaceChildren()
  if (v.contact) {
    const b=document.createElement('button')
    b.textContent='Inspect '+v.contact.name+' [P]'
    b.onclick=()=>message(v.contact!.name+' · '+(v.receipt ?? v.objective))
    scene.append(b)
  }
  if (v.door) scene.append('Annex door · '+(v.door.open?'Open':'Closed · cleared'))
  if (v.objects.length) {
    for (const [index,item] of v.objects.entries()) {
      const b=document.createElement('button')
      b.textContent=(index+1)+' · '+item.name+' / '+item.mark
      b.setAttribute('aria-pressed',String(observed===item.handle))
      b.onclick=()=>{
        selected=v.x
        observed=item.handle
        render(v)
        message(item.name+' · '+item.mark+(choice(v)?.verb==='take'?' · Available for pickup':' · No pickup available'))
      }
      scene.append(b)
    }
  }
  if (!scene.childNodes.length) scene.append('Route marker · '+v.x*5+' ft east of counter')
  if (focused) scene.querySelector<HTMLButtonElement>('[aria-pressed=true],button:only-child')?.focus()
  const a=choice(v)
  btn('act').disabled=!a || uncertain
  const name = a?.verb==='walk'?'Walk '+a.path.length*5+' ft':a?verbs[a.verb]:''
  put('act',a?name+' ['+hot[a.verb]+']':v.receipt?'Paid':'Select target')
  const hint = a?.verb==='walk'?'Move to X'+selected+' · '+(selected>v.x?'east':'west'):
    a?.verb==='accept' || a?.verb==='deliver'?'Settlement exchange · 1 primary':
    a?.verb==='close'?'At counter · Finish the annex round':
    a?.verb==='open'?'Open the cleared crossing to continue.':
    a?.verb==='take'?'Annex retrieval · 1 primary':
    v.receipt?'Delivery complete.':
    v.actions.some(a=>a.verb==='take')?'Inspect a pouch and match the mark.':
    v.inventory.length?'Select a reachable cell toward X0.':'Select a reachable cell to the east.'
  put('hint',uncertain?'Response missing. Retry the same command or inspect.':hint)
}

for(let i=0;i<=12;i++){
  const b=document.createElement('button')
  b.append(document.createElement('i'),String(i).padStart(2,'0'))
  b.onclick=()=>{if(view && !busy){selected=i;render(view)}}
  el('map').append(b)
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
  if (a.verb==='walk') selected=a.path.at(-1)!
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
document.addEventListener('keydown',e=>{
  if(e.ctrlKey || e.altKey || e.metaKey || drawer.open) return
  if (busy || e.repeat) {e.preventDefault(); return}
  const k=e.key.toUpperCase()
  if(k==='F') return showFiles()
  if(!view || el('game').hidden) return
  if(k==='S') return btn('save').click()
  if(k==='I') return btn('inspect').click()
  if(k==='P' || k==='1' || k==='2') {
    if((k==='P' && view.contact) || (k!=='P' && view.objects.length))
      el('scene').querySelectorAll('button')[k==='2'?1:0]?.click()
    return
  }
  if(k==='ARROWRIGHT'||k==='ARROWLEFT'){
    e.preventDefault()
    const x=selected+(k==='ARROWRIGHT'?1:-1)
    const b=el('map').children[x] as HTMLButtonElement|undefined
    if(b && !b.disabled){b.click();b.focus()}
    return
  }
  if(k==='ENTER' && (el('map').contains(e.target as Node) || e.target===document.body)){
    e.preventDefault()
    btn('act').click()
    return
  }
  const a=choice(view)
  if(a && k===hot[a.verb]) play(a)
})
