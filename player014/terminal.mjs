import {connect,createAudio,applyPage,cellId} from './transport.mjs'
import {fieldInk,cue,display,el,box,tag,text,title,sub,row,meter,warning,detail,cap,val,amount,price,learning,learningBalance,budgets,inventory,sheet,rates} from './views.mjs'
globalThis.wwAudio??=createAudio()

const main=document.querySelector('main'),modal=document.querySelector('dialog')
const mode=document.querySelector('#mode'),signal=document.querySelector('#signal')
const stages=['Identity','Race','SPECIAL','Background','Traits','Skills','Spells','Acquire Gear','Inventory Management','Review']
const nodes=[['identity'],['species'],['allocation','evidence'],['background','training','kit'],['traits'],['skills'],['spellbook'],['cart','receipts'],['load'],['review','stats']]
const reviewStage=stages.length-1
const stageOf=item=>nodes.findIndex(group=>group.includes(item.placement??item.node))
const abilities=['STR','PER','END','CHA','INT','AGI','LCK']
const stamp=d=>({draft:d.draft,rev:d.rev})
const target=e=>({entry:e.entry,edition:e.edition})
const uid=()=>crypto.randomUUID().replaceAll('-','')
const sessionKey='ww15.presentation.5.current'
let client,busy=false,escape,libraryRev,unpublished=false,stage=0,draft,change,point,frame,session
let focusReturn,moveKey
const pane=()=>main.querySelector('.current')
function switchPane(n){
 main.querySelectorAll('.layout>*').forEach((x,i)=>x.classList.toggle('current',i===n))
 pane().focus()
}
function sheetDialog(d){
 const close=button('Close',()=>modal.close())
 focusReturn=document.activeElement
 modal.replaceChildren(bar(sub('Character sheet'),close),sheet(d.sheet),budgets(d),issuesList(d))
 modal.showModal()
}
function shell(label,content,side,actions=[],rail=null){
 musicContext(label==='Field terminal'?'title':'inactive')
 fieldObserver?.disconnect();fieldObserver=null
 escape=null;moveKey=null;mode.textContent=label
 const body=el('section','current',content),secondary=el('aside','',side)
 const layout=box('layout'+(rail?' editor':''),rail,body,!rail&&secondary)
 for(const [i,node] of [...layout.children].entries()){
  node.tabIndex=0
  node.setAttribute('aria-label',node===body?label:node===rail?'Stages':'Details')
 }
 const tabs=box('row',rail&&button('Steps',()=>switchPane(0),'compact'),button(label==='Field'?'Map':'Main',()=>switchPane(rail?1:0),'compact'),!rail&&button('Details',()=>switchPane(1),'compact'))
 main.replaceChildren(layout,el('footer','',tabs,...actions))
 body.focus({preventScroll:true})
}
function button(label,fn,cls='',off=false){
 const b=el('button',cls,label);b.type='button';b.disabled=off
 b.onclick=()=>run(fn)
 return b
}
const primary=(label,fn,off)=>button(label,fn,'primary',off)
const bar=(...items)=>box('row',...items)
function ask(name,body,confirm,fn){
 focusReturn=document.activeElement
 const h=sub(name);h.id='question'
 modal.replaceChildren(h,body,bar(button('Go back',()=>{cue('cancel');modal.close()}),primary(confirm,()=>{modal.close();return fn()})))
 modal.showModal()
}
modal.oncancel=()=>cue("cancel")
modal.onclose=()=>{if(focusReturn?.isConnected)focusReturn.focus();if(!modal.open)modal.replaceChildren()}
document.addEventListener('keydown',e=>{
 if(modal.open||busy)return
 if(e.key==='F6'&&main.querySelector('.layout')){
  e.preventDefault()
  const regions=[...main.querySelectorAll('.layout>*,footer')].filter(n=>n.clientWidth)
  const i=regions.findIndex(n=>n.contains(document.activeElement))
  const r=regions[(i+(e.shiftKey?-1:1)+regions.length)%regions.length]
  if(r.tagName==='FOOTER')r.querySelector('button:not(.compact):enabled')?.focus()
  else r.focus()
 }else if(e.key==='Escape'&&escape){e.preventDefault();run(escape)}
 else if(moveKey&&!e.altKey&&!e.ctrlKey&&!e.metaKey)moveKey(e)
})
window.addEventListener('beforeunload',e=>{if(unpublished||change||busy){e.preventDefault();e.returnValue=true}})
window.addEventListener('pagehide',()=>client?.close())
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
let finalizing=false
async function run(fn){
 if(busy)return
 busy=true;signal.removeAttribute('aria-label');signal.textContent='Working…';main.setAttribute('aria-busy','true')
 const active=document.activeElement
 if(active?.matches('button'))active.classList.add('pending')
 if(modal.open)modal.setAttribute('aria-busy','true')
 try{await fn();if(signal.textContent==='Working…')signal.textContent='●  Connected'}
 catch(err){
  modal.close()
  const message={invalid:'Check your entries. The worker declined this change.',stale:'This view is out of date. Refresh before trying again.',conflict:'This tab or revision is already in use.',capacity:'Storage capacity reached. Resume an existing record.',blockedStart:'This character cannot start here.',limit:'The request exceeds a supported limit.',version:'Incompatible version. Reopen the accepted build.',unavailable:'This selection or session is unavailable.'}[err?.code]||'Connection or storage interrupted. Retry recovery before continuing.'
  cue('notice')
  frame=null;change=null
  const retry=()=>client?recover():boot()
  shell('Interrupted',[title(finalizing?'Completion unconfirmed':'Action paused'),finalizing&&text('Check recovery before trying again. Your character may already be complete.'),warning(message),primary('Retry recovery',retry)],text('No automatic replacement, publication or campaign start.'),[button('Reload tab',()=>location.reload())])
  signal.textContent='Paused'
 }finally{modal.removeAttribute('aria-busy');active?.classList.remove('pending');finalizing=false;busy=false;main.removeAttribute('aria-busy')}
}
function unwrap(r){if(!r.ok)throw {code:r.error};return r.result}
async function call(op,args={},write=false,channel='creator'){
 const command={op,...args,...(write?{requestId:uid()}:{})}
 const r=await client.send(command,channel)
 const result=unwrap(r)
 if(['Complete','Start','DecideSave','Archive','Restore','Act'].includes(op))cue('confirm',undefined,command.requestId)
 if(['Reroll','Randomize'].includes(op))cue('select')
 return result
}
const write=(op,args)=>call(op,args,true)
async function boot(){client=await connect();await recover()}
async function recover(){
 const r=await client.recover()
 if(r){
  if(!r.ok&&r.error==='storage')throw {code:r.error}
  if(r.ok){
   if(r.op==='Complete')return promptSave(r.result)
   if(r.op==='DecideSave'&&!r.result.saved)return once(r.result.source)
   if(['Start','Recover'].includes(r.op))return enter(r.result.session)
   if(r.op==='Act'&&sessionStorage.getItem(sessionKey))return enter(sessionStorage.getItem(sessionKey))
   if(r.result.permitted)return edit(r.result,1)
  }
  if(!r.ok)return shell('Recovery',[title('Request unavailable'),warning('The previous request could not be restored.'),button('Check saved records',home)],text('Use only verified records.'))
 }
 unpublished=false
 return home()
}
async function catalog(){const c=await call('Catalog');libraryRev=c.libraryRev;return c}
async function home(){
 const c=await catalog()
 draft=change=frame=null
 const last=sessionStorage.getItem(sessionKey)
 shell('Field terminal',[tag('FIELD TERMINAL   /   LOCAL RECORDS'),title('Wasteland West'),
 box('stack',last&&primary('Continue campaign  →',()=>enter(last)),button('Create character  →',()=>identity(),last?'':'primary'),button('New campaign',()=>shelf()),button('Encyclopedia',()=>shelf(false)),button('Sound',soundSettings))],
 [tag('WORKSPACE'),sub('Drafts'),!c.drafts.length&&text('No unfinished characters. Create a character to begin.'),
 c.drafts.map((d,i)=>box('card',sub(d.name),text('Draft '+(i+1)+' · revision '+d.rev),button('Resume draft '+(i+1),async()=>edit(await call('Resume',{draft:d.draft}),0)))),
 c.pending.length>0&&warning('Some choices are awaiting review.'),detail('Keyboard controls',text('Tab moves between controls. Enter activates the focused button. F6 cycles panels. Escape backs out one layer.'))],
 [el('small','','Local to this browser')])
 pane().classList.add('hero')
}
function identity(restart=false){
 const prior=restart?draft?.choices:null
 const name=el('input'),age=el('input'),sex=el('select'),method=el('select')
 name.value=prior?.name??draft?.name??'';age.type='number';age.value=prior?.age??''
 sex.append(new Option('Choose…',''),new Option('Female','Female'),new Option('Male','Male'))
 sex.value=prior?.sex??''
 method.append(new Option('Point-buy','buy'),new Option('Random · roll now','roll'))
 method.value=draft?.scores?.method??'buy'
 const form=el('form','',tag(restart?'RESTART':'NEW CHARACTER'),title('Identity'),text('Enter your character’s details, then choose how to generate SPECIAL.'))
 const fields=identityFields(form,name,sex,age)
 form.append(el('label','','Generation method',method),primary(restart?'Review restart':'Begin character',()=>submit()))
 const back=()=>restart?edit(draft,0):home()
 function submit(){
  const identity=fields();if(!identity)return
  const start=async()=>{
   try{edit(await write(restart?'Restart':'Begin',{...(restart?stamp(draft):{}),method:method.value,identity}),1)}
   catch(e){if(e.code!=='invalid')throw e
    form.querySelector('[role=alert]').textContent='Check the name and age. The character was not created.'
    name.focus()}
  }
  return restart?ask('Restart this character?',text('This retires the whole draft, including all rolls and choices.'),'Restart draft',start):start()
 }
 shell('Identity',form,[tag('GENERATION'),sub('Point-buy'),text('Adjust scores after selecting a species. Refund points to spend them elsewhere.'),sub('Random'),text('Roll all abilities at creation. Rerolls are shared across the draft and replace the previous roll.'),warning('Completing a character will give you a separate choice about saving.')],[button('Back',back)])
 escape=back
}
function identityFields(form,name,sex,age){
 form.onsubmit=e=>e.preventDefault()
 const error=el('div');error.setAttribute('role','alert')
 form.append(el('label','','Name',name),bar(el('label','','Sex',sex),el('label','','Age · 18–60',age)),error)
 return ()=>{
  const problem=!name.value.trim()?[name,'Enter a name.']:!sex.value?[sex,'Choose a sex.']:!age.value||!age.checkValidity()?[age,'Enter a whole age.']:null
  if(problem){error.textContent=problem[1];problem[0].focus();return}
  return {name:name.value,sex:sex.value,age:age.valueAsNumber}
 }
}

let listState=new Map()
const current=()=>change?.after??draft
const labelOf=(v,p)=>v.slots.find(s=>s.slot===p.slot)?.options.find(o=>o.key===p.option)?.label
function edit(d,index=stage){
 if(draft?.draft!==d.draft)listState.clear()
 draft=d;change=point=null;stage=index
 if(d.status==='deadOnArrival'){
  shell('Draft closed',[title(d.name),warning('Dead on arrival. Restart with a fresh draft or discard this one.')],text('This draft cannot be completed.'),[bar(button('Discard draft',cancelDraft),primary('Restart',()=>identity(true)))])
  return
 }
 renderEditor()
}
function cancelDraft(){
 ask('Discard '+draft.name+'?',text('This permanently retires the selected draft.'),'Discard draft',async()=>{await write('Cancel',stamp(draft));return home()})
}
async function propose(intent,focus,event='select',category){
 const section=main.querySelector('section'),top=section.scrollTop
 const scrolls=['.packing','.contents'].map(selector=>[selector,section.querySelector(selector)?.scrollTop])
 const old=document.activeElement
 const key=old?.getAttribute('aria-label')
 const action=old?.closest('fieldset')?.id
 const offset=old?.closest('.options')?.scrollTop
 const proposal=await call('Propose',{...stamp(draft),edit:intent})
 draft=proposal.before
 change=proposal
 point=intent.kind==='point'
 if(!proposal.canApply){
  renderEditor()
  const issue=proposal.after.issues.find(i=>['budget','conflict','ineligible'].includes(i.code))
  if(issue)jump(issue)
  else if(focus)focusSlot(focus)
  cue('notice');return
 }
 // Exactly one approved revision. Only a returned replacement earns feedback.
 const omitted=(intent.choices||draft.choices).picks.filter(p=>!proposal.after.choices.picks.some(q=>q.slot===p.slot&&q.option===p.option))
 const removed=omitted.map(p=>labelOf(draft,p)).filter(Boolean).map(display)
 const requestId=uid()
 const d=await call('Replace',{...stamp(draft),proposal:proposal.proposal,requestId})
 edit(d)
 cue(event,category,requestId)
 const next=main.querySelector('section')
 if(removed.length)next.prepend(warning('Dependent choices cleared · '+removed.join(', ')))
 next.scrollTop=removed.length?0:top
 for(const [selector,y] of scrolls){
  const pane=next.querySelector(selector)
  if(pane&&y!=null)pane.scrollTop=y
 }
 if(action&&offset!=null){
  const list=document.getElementById(action)?.querySelector('.options')
  if(list)list.scrollTop=offset
 }
 const restore=key&&(Array.from(next.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===key&&!b.disabled)||next.querySelector('.spell-browser [aria-current=true]'))
 if(restore)restore.focus({preventScroll:true})
 else if(focus){
  const i=d.slots?.findIndex(s=>s.slot===focus)
  const f=document.getElementById('choice'+i)
  if(f){
   f.focus({preventScroll:true})
   if(f.closest('.packing'))f.scrollIntoView({block:'nearest'})
  }
 }
}
async function discard(){
 await call('Discard',{...stamp(draft),proposal:change.proposal})
 edit(draft);cue('cancel')
}
function focusSlot(slot){
 const i=current().slots.findIndex(s=>s.slot===slot)
 const field=document.getElementById('choice'+i)
 if(!field&&current().slots[i]?.field==='buy'){
  listState.set('source',slot);renderEditor();document.getElementById('choice'+i)?.focus()
 }
 if(field){field.focus();field.scrollIntoView({block:'nearest'})}
}
function jump(issue){
 stage=Math.max(0,stageOf(issue))
 renderEditor()
 if(!change&&parentSlots(current(),stage).some(s=>s.slot===issue.slot))return parentDialog(current(),stage,issue.slot)
 focusSlot(issue.slot)
}
async function go(n){
 if(n===reviewStage&&!change)draft=await call('Preview',stamp(draft))
 if(n!==stage)cue('page')
 stage=n;renderEditor()
}
function renderEditor(){
 const d=current()
 const rail=el('nav','',tag('Character'),stages.map((n,i)=>{
  const b=button(String(i+1).padStart(2,'0')+' '+n+(d.issues.some(x=>stageOf(x)===i)?' •':''),()=>go(i),stage===i?'active':'')
  if(i===stage)b.setAttribute('aria-current','step')
  return b
 }))
 const progress=tag(change?'Not saved':'Step '+(stage+1)+' / '+stages.length)
 progress.setAttribute('role','status')
 const panel=[box('stagehead',title(stages[stage]),progress)]
 // A point projection supersedes the older per-grant training slots.
 const slots=d.slots.filter(s=>stageOf(s)===stage&&!(stage===5&&d.skillPool&&s.node==='training'))
 const issues=d.issues.filter(i=>stageOf(i)===stage)
 const linked=parentSlots(d,stage)
 if(stage===3&&!linked.length&&d.fixedSkills?.length)panel.push(text(d.fixedSkills.join(' · ')))
 if(linked.length){
  const pending=issues.filter(i=>i.slot&&linked.some(s=>s.slot===i.slot))
  const open=button(stage===3?'Background choices':'Gear choices',()=>parentDialog(d,stage),'primary',!!change)
  open.classList.add('origin-open')
  panel[0].insertBefore(open,panel[0].lastChild)
  if(pending.length)panel.push(tag(pending.length+' choices pending'))
 }
 if(change){
  const losses=draft.choices.picks.filter(p=>!d.choices.picks.some(q=>q.slot===p.slot&&q.option===p.option)).map(p=>labelOf(draft,p)??'Unavailable choice')
  panel.push(warning(['Correct the highlighted choices or discard the change.',
   losses.length>0&&box('','Removed: '+losses.join(', ')),point&&text('Discard this step to continue.'),
   d.issues.filter(i=>i.code!=='required'&&stageOf(i)!==stage).map(i=>button(i.message,()=>jump(i))) ]))
 }
 panel.push(issues.filter(i=>!linked.some(s=>s.slot===i.slot)&&!slots.some(s=>s.slot===i.slot&&s.field!=='buy')).map(i=>warning(i.message)))
 if(stage===0){
  const form=el('form'),name=el('input'),sex=el('select'),age=el('input')
  name.value=d.choices.name;sex.append(new Option('Male','Male'),new Option('Female','Female'));sex.value=d.choices.sex;age.type='number';age.value=d.choices.age
  const fields=identityFields(form,name,sex,age)
  form.onchange=()=>run(async()=>{
   const info=fields()
   if(!info||point||Object.keys(info).every(k=>info[k]===d.choices[k]))return
   try{await propose({kind:'choices',choices:{...d.choices,...info}})}
   catch(e){
    if(e.code!=='invalid')throw e
    form.querySelector('[role=alert]').textContent='The worker declined these identity details.'
    name.focus();cue('notice')
   }
  })
  form.onsubmit=e=>{e.preventDefault();form.onchange()}
  panel.push(form)
 }
 if(stage===6)panel.push(issues.filter(i=>slots.some(s=>s.field==='spells'&&s.slot===i.slot)).map(i=>warning(i.message)),learningBalance(d),d.sheet.learningQuotes.length?detail('Learning costs',learning(d.sheet)):null)
 if(stage===5&&d.skillPool)panel.push(skillPanel(d))
 if(stage===2)panel.push(scores(d))
 if(stage===reviewStage)panel.push(detail('Costs and balances',budgets(d)))
 if(stage===reviewStage){
  panel.push(d.ready&&!change?tag('Ready for completion'):warning(change?'Resolve changes before final review.':'Review outstanding choices.'),issuesList(d),sheet(d.sheet))
 }else{
  if(!slots.length&&![0,2].includes(stage)&&!(stage===5&&d.skillPool))panel.push(text('No choices available here yet. Check the current sheet and outstanding steps.'))
  if(stage===5&&!d.skillPool&&slots.length){
   panel.push(tag('Training choices · legacy draft'),slots.map(s=>choices(d,s)))
  }else if(stage===4&&slots.some(s=>s.field==='traits')){
   const traits=slots.find(s=>s.field==='traits')
   panel.push(d.issues.filter(i=>i.slot===traits.slot).map(i=>warning(i.message)))
   panel.push(slots.filter(s=>s!==traits).map(s=>choices(d,s)),choices(d,traits))
  }else if(stage===7&&slots.some(s=>s.field==='buy')){
   panel.push(exchange(d,slots.filter(s=>s.field==='buy')))

  }else if(stage===8){
   const controls=slots.map(s=>choices(d,s))
   panel.push(box('management',
    box('packing',controls),
    box('contents',tag('Equipment & ammunition'),inventory(d.sheet))))
  }else panel.push(slots.filter(s=>!linked.includes(s)).map(s=>choices(d,s)))
  if(stage===6&&d.sheet.spells.length)panel.push(detail('Known spells',d.sheet.spells.map(r=>box('card',sub(display(r.label)),spellDetails(r)))))
 }
 const leave=()=>home()
 const tools=bar(button('Sheet',()=>sheetDialog(d)),button('Leave',leave))
 if(!change)rail.append(button('Restart',()=>identity(true)),button('Discard draft',cancelDraft))
 const next=()=>issues.length?jump(issues[0]):go(stage+1)
 const back=()=>stage?go(stage-1):leave()
 const status=stage===2?d.scores.remaining+(d.scores.method==='buy'?' points':' rerolls'):d.issues.length+' open'
 const address=d.budgets.filter(b=>stage!==7||b.unit==='caps').map(b=>b.label+' '+val(b.remaining,amount)+' '+b.unit+' left')
 if(address.length&&stage===7)panel.splice(1,0,box('balances',address.map(x=>el('span','',x))))
 const actions=change?bar(button('Discard',discard),button('Fix choice',()=>jump(d.issues[0]),'',!d.issues.length)):
 bar(button('Back',back),stage===reviewStage?primary('Complete',()=>ask('Complete '+d.sheet.name+'?',text('Forfeit '+(d.skillPool?.remaining??0)+' unspent skill points and proceed to the save decision.'),'Confirm completion',()=>finishDraft(d)),!d.ready):primary(issues.length?'Fix choice':'Next →',next))
 const previous=main.querySelector('.editor section.current')
 if(previous?.getAttribute('aria-label')===stages[stage]&&main.querySelector('nav').childElementCount===rail.childElementCount){
  // Keep navigation, focus context and the scroll host mounted during edits.
  const nav=main.querySelector('nav')
  for(let i=0;i<stages.length;i++){
   const label=rail.children[i+1].textContent
   if(nav.children[i+1].textContent!==label)nav.children[i+1].textContent=label
  }
  previous.replaceChildren(...panel.flat(Infinity).filter(Boolean))
  const footer=main.querySelector('footer')
  footer.lastChild.replaceWith(actions)
  footer.children[1].replaceWith(tools)
 }else shell(stages[stage],panel,null,[tools,actions],rail)
 rail.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
 escape=change?discard:back
 signal.textContent=(change?'Proposal · ':'')+status
 progress.setAttribute('aria-label',[progress.textContent,status,...address].join(', '))
}
function issuesList(d){
 return d.issues.length?box('stack',tag('Outstanding choices'),d.issues.map(i=>button(stages[stageOf(i)]+' · '+i.message,()=>jump(i)))):null
}
// Each preview replaces the worker's temporary proposal. Only Confirm writes.
function parentSlots(d,step){
 return d.slots.filter(s=>stageOf(s)===step&&
  (step===3?s.field!=='background':step===7&&s.field!=='buy'))
}
function parentDialog(initial,step,target){
 if(change||modal.open)return
 const heading=step===3?'Background choices':'Gear choices'
 const dismiss=modal.oncancel
 let view=initial,proposal
 focusReturn=document.activeElement
 const body=box('origin-body'),notice=box('origin-notice')
 notice.setAttribute('role','status')
 function close(){modal.oncancel=dismiss;modal.close()}
 async function cancel(){
  if(proposal)await call('Discard',{...stamp(draft),proposal:proposal.proposal})
  close();cue('cancel')
 }
 modal.oncancel=e=>{e.preventDefault();run(cancel)}
 modal.addEventListener('close',()=>{modal.oncancel=dismiss},{once:true})
 const ok=primary('Confirm',async()=>{
  if(!proposal)return close()
  const requestId=uid()
  const result=await call('Replace',{...stamp(draft),proposal:proposal.proposal,requestId})
  close();edit(result);cue('select',undefined,requestId)
 })
 async function update(slot,option,count){
  const scroll=body.scrollTop
  body.inert=true;notice.textContent='Checking…'
  const picks=view.choices.picks.filter(p=>p.slot!==slot.slot||(slot.max!==1&&p.option!==option))
  if(count)picks.push({field:slot.field,slot:slot.slot,option,quantity:count})
  proposal=await call('Propose',{...stamp(draft),edit:{kind:'choices',choices:{...view.choices,picks}}})
  view=proposal.after
  render()
  body.scrollTop=scroll
  body.inert=false
  const controls=body.querySelectorAll('input,select')
  const next=Array.from(controls).find(c=>c.name===slot.slot&&(c.tagName==='SELECT'||c.value===option||c.dataset.option===option))
  next?.focus({preventScroll:true})
  if(!proposal.canApply)cue('notice')
 }
 function field(s){
  const picks=view.choices.picks.filter(p=>p.slot===s.slot)
  const group=el('fieldset','',el('legend','',cap(s.title)))
  const problems=view.issues.filter(i=>i.slot===s.slot)
  if(s.max===1&&s.quantityMax===1){
   const select=el('select')
   select.name=s.slot;select.setAttribute('aria-label',s.title)
   select.append(new Option('Choose…',''))
   for(const o of s.options){
    const opt=new Option(display(o.label),o.key)
    opt.disabled=!o.enabled;select.append(opt)
   }
   select.value=picks[0]?.option||''
   select.onchange=()=>run(()=>update(s,select.value,select.value?s.quantityMin:0))
   group.append(select)
   const current=s.options.find(o=>o.key===select.value)
   if(current?.help)group.append(text(current.help))
  }else{
   for(const o of s.options){
    const pick=picks.find(p=>p.option===o.key)
    const input=el('input')
    input.name=s.slot;input.dataset.option=o.key
    if(s.quantityMax>1){
     input.type='number';input.min=0;input.max=o.maximum??s.quantityMax
     input.value=pick?.quantity??0
     input.required=true
     input.onchange=()=>{
      if(!input.reportValidity()){input.value=pick?.quantity??0;return}
      run(()=>update(s,o.key,input.valueAsNumber))
     }
    }else{
     input.type='checkbox';input.value=o.key;input.checked=!!pick
     input.onchange=()=>run(()=>update(s,o.key,input.checked?s.quantityMin:0))
    }
    input.disabled=!pick&&(!o.enabled||picks.length>=s.max)
    group.append(el('label','option-line',input,display(o.label)))
   }
  }
  for(const issue of problems)group.append(warning(issue.message))
  return group
 }
 function render(){
  const slots=parentSlots(view,step)
  const errors=view.issues.filter(i=>stageOf(i)===step&&i.code!=='decision')
  const budget=view.budgets.filter(b=>b.key==='debtor.goods').map(b=>b.label+' · '+val(b.remaining,amount)+' '+b.unit+' left')
  body.replaceChildren(...(step===3&&view.fixedSkills?.length?[box('card',tag('Granted training'),view.fixedSkills.map(text))]:[]),...slots.map(field))
  notice.textContent=[...budget,errors[0]?.message||'',
   proposal&&!proposal.canApply&&!errors.length?'Resolve conflicts before confirming.':''].filter(Boolean).join(' · ')
  ok.disabled=!!errors.length||!!(proposal&&!proposal.canApply)
 }
 render()
 modal.replaceChildren(sub(heading),body,notice,bar(button('Cancel',cancel),ok))
 modal.showModal()
 if(target)Array.from(body.querySelectorAll('select,input')).find(c=>c.name===target)?.focus()
}

function scores(d){
 const sc=d.scores,roll=sc.method==='roll'
 const at=(v,i)=>val(v,a=>a[i])
 const copy=box('trait-copy');copy.tabIndex=0
 const list=box('trait-list')
 const remaining=tag(sc.remaining+(roll?' shared rerolls remaining':' points remaining'))
 const wrap=box('trait-browser',box('trait-index',remaining,list),box('trait-panel',copy))
 wrap.classList.add('scores')
 const inspect=i=>{
  const a=abilities[i],s=d.sheet.scores.find(r=>r.ability===a)
  listState.set('ability',i)
  for(const [n,card] of Array.from(list.children).entries())card.classList.toggle('inspected',n===i)
  copy.replaceChildren(sub(a),roll?row('Current roll',sc.base[i]):row('Initial pool',sc.initialPool),row('After allocation',at(d.afterAllocation,i)),
   row('After background',at(d.afterBackground,i)),row('Final score',s?val(s.raw):'Pending'),
   row('Total modifier',s?val(s.effectiveMod):'Pending'),
   text(roll?'Rerolling replaces the score, even if lower.':'Changes save immediately.'))
  if(roll)copy.append(row('Initial roll',sc.initial[i].join(' + ')),
   ...sc.replacements.filter(r=>r.ability===a).map(r=>row('Replacement',r.faces.join(' + '))))
 }
 for(const [i,a] of abilities.entries()){
  const step=delta=>{
   const b=button(delta>0?'Add':'Refund',()=>propose({kind:'point',step:{ability:a,delta}}),'',!!change||d.afterAllocation.state!=='known'||!(delta>0?sc.canAdd:sc.canRefund).includes(a))
   b.setAttribute('aria-label',b.textContent+' '+a)
   return b
  }
  const reroll=()=>ask('Replace '+a+'?',text('The new result is automatic. You cannot keep the previous roll.'),'Reroll now',async()=>edit(await write('Reroll',{...stamp(draft),ability:a})))
  const card=box('card',bar(sub(a),el('b','',at(d.afterAllocation,i)),roll?button('Reroll '+a,reroll,'',!!change||!d.permitted.includes('Reroll')):bar(step(-1),step(1))))
  card.tabIndex=0
  card.onfocusin=card.onclick=()=>inspect(i)
  card.onpointerenter=e=>{if(e.pointerType==='mouse')inspect(i)}
  list.append(card)
 }
 inspect(listState.get('ability')??0)
 return wrap
}

function choiceBrowser(d,s,picks,set,id,random){
 const label={species:'race',background:'background',traits:'trait'}[s.field]
 const state=listState.get(s.slot)||{search:'',scroll:0}
 listState.set(s.slot,state)
 const selected=new Set(picks.map(p=>p.option))
 const search=el('input')
 search.type='search';search.placeholder='Find '+label;search.value=state.search
 search.setAttribute('aria-label',search.placeholder)
 const list=box('trait-list'),copy=box('trait-copy'),feedback=box('choice-status')
 feedback.setAttribute('role','status')
 const panel=box('trait-panel',copy,feedback)
 copy.tabIndex=0
 const wrap=box('trait-browser',box('trait-index',
  random||tag(picks.length+' selected · '+s.min+'–'+s.max),search,list),panel)
 wrap.id=id;wrap.tabIndex=-1
 const rows=[]
 function inspect(entry){
  if(!entry)return
  const {o,b}=entry,has=selected.has(o.key)
  if(b.getAttribute('aria-current')==='true')return
  for(const r of rows)r.b.removeAttribute('aria-current')
  b.setAttribute('aria-current','true')
  state.key=o.key
  const locked=s.max!==1&&!has&&selected.size>=s.max
  const reason=o.reason||(locked?'Remove a selected trait to make room.':'')
  copy.replaceChildren(tag(has?'Selected':'Preview'),sub(display(o.label)),
   ...[o.help||o.detail||'No description available.'].flatMap(t=>t.split('\n').filter(Boolean).map(text)))
  copy.scrollTop=0
  feedback.textContent=reason
 }
 for(const o of s.options){
  const has=selected.has(o.key)
  const b=button(display(o.label),async()=>{
   inspect(entry)
   if(point||!has&&(!o.enabled||s.max!==1&&selected.size>=s.max)){
    feedback.textContent=o.reason||'Remove a selected trait to make room.'
    cue('notice');return
   }
   if(has&&s.max===1)return
   await set(o,has?0:s.quantityMin)
   const active=main.querySelector('.trait-list [aria-current=true]')
   active?.focus({preventScroll:true})
  })
  b.setAttribute('aria-pressed',String(has))
  b.setAttribute('aria-label',display(o.label))
  const entry={o,b};rows.push(entry)
  b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!e.buttons)inspect(entry)}
  b.onfocus=()=>inspect(entry)
  b.onkeydown=e=>{
   if(e.key==='ArrowRight'){
    e.preventDefault();copy.focus();return
   }
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const visible=rows.filter(r=>!r.b.hidden)
   visible[visible.indexOf(entry)+(e.key==='ArrowDown'?1:-1)]?.b.focus()
  }
  list.append(b)
 }
 const empty=text('No matches.');list.append(empty)
 function filter(){
  state.search=search.value
  const query=search.value.trim().toLowerCase()
  for(const {o,b} of rows)b.hidden=!display(o.label).toLowerCase().includes(query)
  const first=rows.find(r=>!r.b.hidden)
  panel.hidden=!first;empty.hidden=!!first
  inspect(rows.find(r=>!r.b.hidden&&r.o.key===state.key)||rows.find(r=>!r.b.hidden&&selected.has(r.o.key))||first)
 }
 search.oninput=filter;filter()
 list.onscroll=()=>{state.scroll=list.scrollTop}
 requestAnimationFrame(()=>{list.scrollTop=state.scroll})
 return wrap
}

// A permitted direction supplies an edit from the worker. No rank math here.
function skillPanel(d){
 const pool=d.skillPool
 const score=n=>n?.state?val(n):String(n??'Pending')
 const list=box('skill-list')
 list.onscroll=()=>listState.set('skills-scroll',list.scrollTop)
 for(const r of pool.rows){
  const step=(sign,edit)=>{
   const b=button(sign,()=>propose(edit),'',!!point||!edit)
   b.setAttribute('aria-label',(sign==='+'?'Increase ':'Decrease ')+display(r.label))
   return b
  }
  list.append(box('skill-row',box('',el('b','',display(r.label)),el('small','',[r.rank,r.progression].filter(Boolean).join(' · ')),
   r.constraint&&el('small','limit',r.constraint)),step('−',r.decrease),el('strong','',score(r.points)),step('+',r.increase)))
 }
 requestAnimationFrame(()=>{if(list.isConnected)list.scrollTop=listState.get('skills-scroll')||0})
 return box('skill-panel',box('skill-total',...['available','spent','remaining'].map(k=>row(cap(k),score(pool[k])))),
  pool.reason&&warning(pool.reason),list)
}
function spellDetails(o){
 const i=o.info??{}
 return box('spell-copy',...['category','skill','action','cost','frequency','range','effects'].filter(k=>i[k]!=null&&i[k]!=='')
  .map(k=>row(k==='category'?'School':cap(k),Array.isArray(i[k])?i[k].join(' · '):String(i[k]))),
  i.requirements&&detail('Duration and casting rules',text(i.requirements)),
  i.effects?detail('Full spell text',text(i.description)):text(i.description||o.detail||o.help||'Description unavailable.'))
}
function spellPanel(d,s,id,picks,set){
 const state=listState.get(s.slot)??{query:'',group:'',scroll:0}
 listState.set(s.slot,state)
 const search=el('input'),group=el('select'),list=box('trait-list'),copy=box('trait-copy'),actions=box('trait-decision')
 copy.tabIndex=0
 search.type='search';search.placeholder='Find spell';search.value=state.query
 search.setAttribute('aria-label','Filter '+s.title)
 group.setAttribute('aria-label','Group '+s.title)
 const schools=new Map()
 for(const o of s.options){
  const name=o.school||o.info?.category||o.category||'Other'
  if(!schools.has(name))schools.set(name,[])
  schools.get(name).push(o)
 }
 group.append(new Option('All schools',''))
 for(const name of schools.keys())group.append(new Option(name,name))
 group.value=schools.has(state.group)?state.group:''
 const wrap=box('trait-browser spell-browser',box('trait-index',bar(group,search),list),box('trait-panel',copy,actions))
 wrap.id=id;wrap.tabIndex=-1
 let active
 function inspect(b,o){
  if(active===b)return
  active?.removeAttribute('aria-current');active=b;b.setAttribute('aria-current','true')
  state.focus=o.key
  const picked=picks.some(p=>p.option===o.key)
  const blocked=point||!picked&&(!o.enabled||s.max!==1&&picks.length>=s.max)
  copy.replaceChildren(sub(display(o.label)),spellDetails(o))
  copy.scrollTop=0
  const choose=primary(picked?'Remove spell':'Learn spell',()=>set(o,picked?0:s.quantityMin),!!blocked)
  choose.setAttribute('aria-label',(picked?'Remove ':'Learn ')+display(o.label))
  actions.replaceChildren(...(blocked?[text(o.reason||'Review your current selections.')]:[]),choose)
 }
 function filter(){
  state.query=search.value;state.group=group.value
  list.replaceChildren();active=null
  const visible=[]
  for(const [name,options] of schools){
   if(group.value&&group.value!==name)continue
   const hits=options.filter(o=>display(o.label).toLowerCase().includes(search.value.trim().toLowerCase()))
   if(!hits.length)continue
   list.append(tag(name))
   for(const o of hits){
    const b=button(display(o.label),()=>inspect(b,o))
    b.setAttribute('aria-pressed',String(picks.some(p=>p.option===o.key)))
    b.setAttribute('aria-label',display(o.label))
    b.onfocus=()=>inspect(b,o)
    b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!e.buttons&&!actions.contains(document.activeElement))inspect(b,o)}
    b.onkeydown=e=>{
     if(e.key==='ArrowRight'){e.preventDefault();copy.focus()}
     if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();visible[visible.findIndex(x=>x.b===b)+(e.key==='ArrowDown'?1:-1)]?.b.focus()
     }
    }
    visible.push({b,o});list.append(b)
   }
  }
  const first=visible.find(x=>x.o.key===state.focus)||visible[0]
  if(first)inspect(first.b,first.o)
  else{copy.replaceChildren(text('No matching spells.'));actions.replaceChildren()}
 }
 search.oninput=group.onchange=()=>{state.focus=null;list.scrollTop=0;filter()}
 list.onscroll=()=>{state.scroll=list.scrollTop}
 filter()
 requestAnimationFrame(()=>{if(list.isConnected)list.scrollTop=state.scroll})
 return wrap
}

function choices(d,s){
 const picks=d.choices.picks.filter(p=>p.slot===s.slot)
 const id='choice'+d.slots.indexOf(s)
 const field=el('fieldset','',el('legend','',s.title),el('small','',picks.length+' selected · '+(s.min===s.max?'Choose '+s.max:s.min+'–'+s.max)))
 field.id=id;field.tabIndex=-1
 for(const error of d.issues.filter(i=>i.slot===s.slot)){
  const alert=warning(error.message);alert.id=id+'error'+field.childElementCount
  field.append(alert);field.setAttribute('aria-describedby',alert.id)
 }
 if(['species','background'].includes(s.field)&&d.permitted.includes('Randomize')){
  field.append(button('Random '+(s.field==='species'?'race':s.title),()=>ask('Draw a random '+s.title+'?',text('This changes the draft immediately. Dependent choices may be removed.'),'Draw now',async()=>edit(await write('Randomize',{...stamp(draft),field:s.field}))),'',!!change))
 }
 const items=box(s.options.length>12?'options':'grid')
 function set(o,q){
  const next=d.choices.picks.filter(p=>p.slot!==s.slot||(s.max!==1&&p.option!==o.key))
  if(q)next.push({field:s.field,slot:s.slot,option:o.key,quantity:q})
  return propose({kind:'choices',choices:{...d.choices,picks:next}},s.slot)
 }
 if(['species','background','traits'].includes(s.field))return choiceBrowser(d,s,picks,set,id,field.querySelector('button'))
 if(s.field==='spells')return spellPanel(d,s,id,picks,set)
 const list=s.options.map(o=>{
  const p=picks.find(x=>x.option===o.key)
  const disabled=!!point||(!p&&(!o.enabled||(s.max!==1&&picks.length>=s.max)))
  const label=display(o.label)
  function adjust(){
   const amount=el('input')
   amount.type='number';amount.min=s.quantityMin;amount.max=o.maximum??s.quantityMax
   amount.required=true;amount.value=p?.quantity??s.quantityMin
   const update=n=>{
    if(!modal.open||current()!==d||!main.contains(field))return
    modal.close()
    if(n!==p?.quantity)return set(o,n)
   }
   focusReturn=document.activeElement
   modal.replaceChildren(sub(s.title),text(label),el('label','','Quantity',amount),
    bar(primary('Confirm quantity',()=>{if(amount.reportValidity())return update(amount.valueAsNumber)}),
     p&&button('Remove',()=>update(0)),button('Cancel',()=>{modal.close();cue('cancel')})))
   modal.showModal();amount.select()
  }
  const toggle=button((p?'✓ ':'')+label+(p&&s.quantityMax>1?' ×'+p.quantity:''),s.quantityMax>1?adjust:()=>set(o,p?0:s.quantityMin),'',disabled)
  toggle.setAttribute('aria-pressed',String(!!p))
  const item=box('',toggle)
  if(o.reason){toggle.setAttribute('aria-describedby',id+'reason'+s.options.indexOf(o))}
  if(o.school){
   if(o.school||o.category)item.append(el('small','',o.school||o.category))
   if(o.detail)item.append(text(o.detail))
  }
  if(o.help)item.append(text(o.help))
  if(o.reason){const why=warning(o.reason);why.id=toggle.getAttribute('aria-describedby');item.append(why)}
  return {item,label,p,group:o.school||o.category||o.group||''}
 })
 if(list.length>12){
  const search=el('input');search.type='search';search.placeholder='Filter '+s.title;search.setAttribute('aria-label',search.placeholder)
  const groups=el('select')
  groups.setAttribute('aria-label','Group '+s.title)
  groups.append(new Option('All groups',''))
  for(const g of new Set(list.map(x=>x.group).filter(Boolean)))groups.append(new Option(g,g))
  search.oninput=groups.onchange=()=>list.forEach(x=>x.item.hidden=(groups.value&&groups.value!==x.group)||!x.label.toLowerCase().includes(search.value.toLowerCase()))
  if(groups.options.length>1)field.append(groups)
  field.append(search)
 }
 if(!list.length)field.append(text('No available options.'))
 list.sort((a,b)=>Number(!!b.p)-Number(!!a.p)||a.group.localeCompare(b.group))
 items.append(...list.map(x=>x.item))
 field.append(items)
 return field
}

// Optional, independent presentation services. A rejected audio operation
// never enters campaign recovery. The service owns scheduling and media.
function quiet(fn,failed=()=>{}){
 try{Promise.resolve(fn()).catch(failed)}catch{failed()}
}
let musicMode=''
function musicContext(mode){
 if(mode===musicMode)return
 musicMode=mode
 quiet(()=>globalThis.wwMusic?.context(mode))
}
for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{
 if(e.isTrusted)quiet(()=>globalThis.wwMusic?.unlock())
},{capture:true})
function soundSettings(){
 const audio=globalThis.wwAudio,music=globalThis.wwMusic
 const message=text('Loading audio…'),now=text(''),panel=box('soundroom')
 message.setAttribute('role','status');now.setAttribute('role','status')
 const fail=()=>{(testing?now:message).textContent='Audio unavailable. You can continue playing.'}
 let testing=false,closed=false,unsubscribe,tracksLoaded=false
 const controls=['ui','gameplay','music'].map(bus=>{
  const name={ui:'Interface',gameplay:'Gameplay',music:'Music'}[bus]
  const service=bus==='music'?music:audio
  const volume=el('input'),mute=el('input'),level=el('output')
  volume.type='range';volume.min=0;volume.max=100
  volume.setAttribute('aria-label',name+' volume')
  mute.type='checkbox';mute.setAttribute('aria-label','Mute '+name)
  function sync(){
   const prefs=service?.settings?.(bus)
   volume.disabled=mute.disabled=!prefs||!service?.set
   volume.value=prefs?.volume??0;mute.checked=prefs?.muted??true
   level.value=prefs?volume.value+'%':'—'
  }
  volume.disabled=mute.disabled=true
  quiet(sync,fail)
  quiet(async()=>{await service?.ready;sync()},fail)
  mute.onchange=volume.oninput=()=>{
   level.value=volume.value+'%'
   quiet(()=>service.set(bus,{volume:volume.valueAsNumber,muted:mute.checked}),fail)
  }
  return box('card',el('label','',name,volume,level),el('label','mute',mute,'Mute'))
 })
 function restore(){
  if(!testing)return
  testing=false
  quiet(()=>music.restore(),fail)
 }
 function close(){
  if(closed)return
  closed=true;restore();quiet(()=>unsubscribe?.())
 }
 function refresh(){
  if(closed)return
  const status=audio?.status?.()
  message.textContent=status&&status!=='No local pack'?status:'Interface sounds unavailable'
  now.textContent=music?.status?.()||'Music unavailable'
  if(testing&&!tracksLoaded&&music?.tracks?.().length)show()
 }
 function show(){
  testing=true
  const play=(action,id)=>()=>quiet(async()=>{await music.test(action,id);refresh()},fail)
  const tracks=music?.tracks?.()??[]
  tracksLoaded=!!tracks.length
  panel.replaceChildren(tag('Developer Soundroom'),now,
   ...tracks.map(t=>bar(box('',el('b','',t.title),el('small','',t.id+' · '+t.list)),
    button('Play '+t.id,play('play',t.id),'',!music?.test))),
   ...(tracks.length?[]:[text('Track list unavailable.')]),
   box('sound-modes',...['Title','Neutral','Combat','Alternate neutral','Stop'].map((n,i)=>
    button(n,play(['title','neutral','combat','alternate','stop'][i]),'',!music?.test))),
   controls[2],bar(button('Back to sound',()=>{restore();settings()}),primary('Done',done)))
 }
 function done(){close();modal.close()}
 function settings(){
  panel.replaceChildren(sub('Sound'),message,now,...controls,
   bar(button('Test sound',()=>cue('confirm'),'',!audio?.play),button('Soundroom',()=>quiet(show,fail)),primary('Done',done)))
 }
 focusReturn=document.activeElement
 settings();modal.replaceChildren(panel);modal.showModal()
 modal.addEventListener('close',close,{once:true})
 quiet(()=>{unsubscribe=music?.subscribe?.(()=>quiet(refresh,fail))},fail)
 quiet(async()=>{await audio?.ready;refresh()},fail)
 quiet(async()=>{await music?.ready;refresh()},fail)
}
function exchange(d,sources){
 const selected=sources.find(s=>s.slot===listState.get('source'))||sources[0]
 const s=selected
 const state=listState.get(s.slot)||{search:'',group:'',scroll:0}
 listState.set(s.slot,state)
 const held=d.choices.picks.filter(p=>p.slot===s.slot)
 const labels=new Map(s.options.map(o=>[o.key,o]))
 const search=el('input');search.type='search';search.placeholder='Find stock';search.value=state.search;search.setAttribute('aria-label','Find stock')
 const groups=el('select');groups.setAttribute('aria-label','Item category')
 groups.append(new Option('All stock',''))
 for(const g of new Set(s.options.map(o=>o.category||o.group).filter(Boolean)))groups.append(new Option(g,g))
 if(state.group)groups.value=state.group
 if(groups.selectedIndex<0)groups.selectedIndex=0
 const info=box('item-info'),stock=box('lots'),owned=box('lots')
 info.tabIndex=0
 info.setAttribute('role','region')
 info.setAttribute('aria-label','Item details')
 const head=sources.length>1&&box('source-bar',sources.map(src=>button(cap(src.title),()=>{
  listState.set('source',src.slot);renderEditor();cue('page')
 },src===s?'active':'')))
 function inspect(o,count,origin){
  const bill=s.slot==='purchase'&&d.cartQuotes.find(x=>x.option===o.key)
  const unit=o.info?.lot?o.info.lot+' '+o.info.unit:o.unit
  const cost=o.unitPrice?.state==='known'?price(o.unitPrice.value):o.priceLabel
  const detail=[origin,o.category,unit,cost,o.help,o.detail,o.reason].filter(Boolean)
  if(origin&&o.bulk)detail.push('Bulk '+val(o.bulk),'Rarity '+val(o.rarity),'Condition '+meter(o.condition))
  info.scrollTop=0
  info.replaceChildren(el('b','',display(o.label)),box('specs',detail.map(text)),
   ...(count!=null?[row('Quantity',count)]:[]),
   ...(bill?[row('Line total',val(bill.quote,v=>price(v.total)))]:[]))
 }
 function choose(o,p){
  if(!o.enabled&&!p)return
  const amount=el('input')
  amount.type='number';amount.inputMode='numeric';amount.min=s.quantityMin;amount.max=s.quantityMax
  amount.value=p?.quantity??s.quantityMin;amount.required=true
  const update=q=>{
   if(!modal.open||current()!==d||!main.contains(stock))return
   const picks=d.choices.picks.filter(x=>x.slot!==s.slot||x.option!==o.key)
   if(q)picks.push({field:s.field,slot:s.slot,option:o.key,quantity:q})
   modal.close()
   if(q===p?.quantity)return
   return propose({kind:'choices',choices:{...d.choices,picks}},s.slot,
    !p?'item.acquire':q<p.quantity?'item.remove':'item.acquire',o.soundCategory)
  }
  const accept=primary('Confirm quantity',()=>{if(amount.reportValidity())return update(amount.valueAsNumber)})
  const form=el('form','',sub(display(o.label)),text(cap(s.title)),
   el('label','','Quantity',amount),bar(accept,p&&button('Remove',()=>update(0)),button('Cancel',()=>{modal.close();cue('cancel')})))
  form.onsubmit=e=>{e.preventDefault();accept.click()}
  focusReturn=document.activeElement;modal.replaceChildren(form);modal.showModal();amount.focus();amount.select()
 }
 function entry(o,p,origin){
  const b=button([el('span','',display(o.label)),p&&el('b','','×'+p.quantity)],()=>{
   inspect(o,p?.quantity,origin)
   if(!origin)choose(o,p||held.find(x=>x.option===o.key))
  },'lot')
  if(origin)b.append(el('small','',origin))
  if(!origin&&!o.enabled&&!p&&!held.some(x=>x.option===o.key))b.setAttribute('aria-disabled','true')
  b.onfocus=b.onpointerenter=()=>inspect(o,p?.quantity,origin)
  return b
 }
 // Keep editable picks distinct from issued lots. Never pair them by a display name.
 for(const p of held){const o=labels.get(p.option);if(o)owned.append(entry(o,p))}
 const lots=d.sheet.items.filter(i=>i.origin!==(s.slot==='purchase'?'purchase':'grant'))
 for(const i of lots)owned.append(entry(i,i,i.origin))
 if(!owned.childElementCount)owned.append(text('No items yet.'))
 function filter(){
  state.search=search.value;state.group=groups.value
  const rows=s.options.filter(o=>(!state.group||(o.category||o.group)===state.group)&&display(o.label).toLowerCase().includes(state.search.trim().toLowerCase()))
  stock.replaceChildren(...rows.map(o=>entry(o,null)))
  if(!rows.length){stock.append(text('No matches.'));info.replaceChildren()}
  else inspect(rows[0])
 }
 search.oninput=groups.onchange=filter
 stock.onscroll=()=>{state.scroll=stock.scrollTop}
 filter()
 requestAnimationFrame(()=>{stock.scrollTop=state.scroll})
 const area=box('exchange',head,box('stock-search',search,groups.options.length>1&&groups),
  box('trays',box('',tag('Player inventory'),owned),box('',tag(s.title),stock)),info)
 area.tabIndex=-1;area.id='choice'+d.slots.indexOf(s)
 return area
}

function abandon(completion){
 ask('Abandon this character?',text('You will lose the unsaved copy.'),'Abandon copy',async()=>{
  await write('Release',{completion});unpublished=false;return home()
 })
}
async function finishDraft(d){
 finalizing=true
 const status=box('standby',tag('Please stand by'),title('Finalizing character…'),text('Checking your choices. Keep this tab open.'))
 status.setAttribute('role','status')
 shell('Finalizing',[status],text('Waiting for confirmation.'),[button('Finalizing…',()=>{},'',true)])
 await promptSave(await write('Complete',{...stamp(draft),review:d.review}))
}
async function promptSave(result){
 unpublished=true;change=draft=null
 await catalog()
 async function decision(save){
  const reply=await write('DecideSave',{completion:result.completion,save,...(save?{libraryRev}:{})})
  if(!reply.saved)return once(reply.source)
  unpublished=false;libraryRev=reply.libraryRev
  return inspect(reply.entry,false)
 }
 shell('Save decision',[tag('CHARACTER COMPLETE'),title(result.sheet.name),sub('Save for reuse?'),text('Save an immutable starting edition to this browser, or use this character once without a shelf entry.'),
 warning('Closing this tab can lose the unsaved copy. Keep this tab open until the decision is complete.'),
 box('stack',primary('Save to encyclopedia',()=>decision(true)),button('Continue without saving',()=>decision(false)))],
 sheet(result.sheet),[button('Abandon copy',()=>abandon(result.completion))])
}
async function once(source){
 unpublished=true;await catalog()
 shell('One-time character',[tag('NEW CAMPAIGN'),title('One-time character'),text('Select this character to review the starting sheet and location. Starting a campaign keeps the character in that world.'),
 warning('This copy is available in this tab only. Closing the tab can lose it.'),primary('Select as main',()=>select(source,()=>once(source)))],
 text('No encyclopedia edition was created.'),[button('Abandon copy',()=>abandon(source.completion))])
}
const edition=e=>e.displayCode+' · Edition '+e.edition
async function shelf(archived=false,cursor=null,prior=[]){
 const reply=await call('List',{archived,cursor})
 if(cursor&&reply.libraryRev!==libraryRev)return shelf(archived)
 libraryRev=reply.libraryRev
 const entries=[...prior,...reply.entries]
 const search=el('input');search.type='search';search.placeholder='Search loaded characters';search.setAttribute('aria-label',search.placeholder)
 const list=box('')
 function filter(){
  const matches=entries.filter(e=>[e.name,e.species,e.background,e.displayCode].join(' ').toLowerCase().includes(search.value.toLowerCase()))
  list.replaceChildren(...matches.map(e=>box('card',tag(edition(e)),sub(e.name),text(e.species+' · '+e.background),bar(
   e.actions.includes('ReadStarter')&&button('Inspect '+e.displayCode,()=>inspect(e,archived)),
   entryButtons(e,archived)))))
  if(!matches.length)list.append(text('No matching characters here.'))
 }
 search.oninput=filter;filter()
 shell('Encyclopedia',[tag('LOCAL RECORDS'),title(archived?'Archive':'Encyclopedia'),el('label','','Find a character',search),list,reply.next&&button('Load more',()=>shelf(archived,reply.next,entries))],
 [sub('Starting editions'),text('Choose one main character. Each campaign starts with its own copy. Archiving a record leaves its existing campaigns intact.'),button(archived?'Active entries':'Archived entries',()=>shelf(!archived))],
 [bar(button('Home',home),primary('Create character',()=>identity()))])
 escape=home
}
function entryButtons(e,archived){
 const back=()=>shelf(archived)
 return [e.actions.includes('Select')&&primary('Select as main',()=>select({kind:'saved',target:target(e)},back,e)),
 e.actions.includes('Archive')&&button(archived?'Restore':'Archive',()=>ask((archived?'Restore ':'Archive ')+e.name+'?',text(edition(e)),archived?'Restore entry':'Archive entry',async()=>{
  await write('Archive',{...target(e),archived:!archived,libraryRev});return back()
 }))]
}
async function inspect(e,archived){
 const r=await call('ReadStarter',target(e));libraryRev=r.libraryRev
 const back=()=>shelf(archived)
 shell('Starting edition',[tag(edition(r.entry)),sheet(r.sheet)],[sub('Saved character'),text('Select to review the campaign start.'),box('stack',entryButtons(r.entry,archived))],[bar(button('Encyclopedia',back),button('Home',home))])
 escape=back
}
async function select(source,back,e){
 const r=await call('Select',{source,libraryRev})
 const begin=async()=>{
  const started=await write('Start',{selection:r.selection,libraryRev:r.libraryRev})
  unpublished=false;return enter(started.session)
 }
 shell('Confirm start',[tag('NEW CAMPAIGN   /   '+(e?edition(e):'ONE TIME')),title(r.sheet.name),text('Main character'),box('card',sub(r.site.label),row('Year',r.site.yearAEW+' AEW'),text(val(r.site.arrival))),!e&&warning('This consumes the one-time copy. Keep this tab open.'),
 text('Starting creates a separate world and switches this tab to it.')],sheet(r.sheet),[bar(primary('Confirm start',begin,!r.ready),button('Back',back))])
 escape=back
}
const clock=c=>c.elapsedSeconds+' s · carry '+c.carry.join('/')+' round · interval '+c.lastDue
async function enter(id){
 session=id;sessionStorage.setItem(sessionKey,id)
 return refresh()
}
async function refresh(){
 // Keep the committed field mounted until the next authoritative view arrives.
 const old=frame?.atlas
 const next=await call('View',{session,base:old?.token??null},false,'play')
 next.atlas=applyPage(old,next.page)
 frame=next
 field()
}
async function act(choice){
 const command={session,revision:frame.revision,handle:choice.handle}
 moveKey=null
 try{await call('Act',command,true,'play');announceAnswer=choice.kind==='Talk'}
 catch(e){if(!['stale','conflict','unavailable'].includes(e.code))throw e}
 return refresh()
}
// Camera and cursor are local. Terrain, routes, costs and interactions come from View.
let fieldObserver,fieldZoom=36,announceAnswer=false
const xy=cell=>cell.slice(1).split('.').map(Number)
const direction=(a,b)=>{
 const [x,y]=xy(a),[u,w]=xy(b)
 return x<u?'→':x>u?'←':y<w?'↓':'↑'
}
// Only the worker's in-range test interaction exposes these read-only answers.
function npcDialog(npc,show){
 const answer=box('npc-answer')
 answer.setAttribute('role','status')
 const respond=(...parts)=>{answer.replaceChildren(...parts);answer.scrollTop=0}
 const list=values=>el('ul','',values.map(v=>el('li','',display(v))))
 const menu=()=>show('NPC test',sub(display(npc.name)),box('questions',
  button('What is your race?',()=>respond(text(display(npc.race)))),
  button('What is your name?',()=>respond(text(display(npc.name)))),
  button("What's in your pockets?",()=>respond(npc.inventory.length?list(npc.inventory):text('Empty'))),
  button('Know any spells?',()=>respond(npc.spells.length?list(npc.spells):text('No spells'))),
  button('Full sheet',()=>show('NPC test',button('Back to questions',menu),sheet(npc.sheet)))),answer)
 menu()
}
function field(){
 musicContext('area')
 const v=frame,self=v.actors.find(a=>a.inspection.audience==='self')
 const routes=new Map(v.choices.filter(c=>c.path).map(c=>[c.label,c]))
 const open=v.choices.find(c=>c.kind==='Open')
 const occupants=new Map(v.actors.map(a=>[a.cell,a]))
 const origin=xy(self.cell),map=box('map'),layer=el('canvas','terrain'),popup=box('field-menu')
 const caption=el('div','readout'),route=el('b','','Select ground')
 const distance=c=>'Walk '+c.feet+' ft'
 const hero=self.inspection.sheet
 let cursor=self.cell,cam=origin,zoom=fieldZoom,drag,preview,overlay,anchor
 map.tabIndex=0
 map.setAttribute('role','group')
 map.setAttribute('aria-label','Settlement map. Arrows target, Enter selects, R centers.')
 caption.setAttribute('role','status')
 popup.hidden=true
 popup.setAttribute('role','dialog')
 map.append(layer,popup)
 const commit=c=>{if(frame===v&&map.isConnected&&v.choices.includes(c))return act(c)}
 const control=(label,name,fn)=>{
  const b=button(label,fn);b.title=name;b.setAttribute('aria-label',name);return b
 }
 function describe(cell){
  const t=v.atlas.get(...xy(cell))??{visible:false,glyph:""}
  const a=occupants.get(cell),c=routes.get(cell)
  return (a?a.name:!t.visible?'Remembered '+t.glyph:c?distance(c)+' · +'+c.seconds+' s':'Visible '+t.glyph)+' at '+xy(cell).join(', ')
 }
 function screen([x,y]){
  return [map.clientWidth/2+(x-cam[0])*zoom,map.clientHeight/2+(y-cam[1])*zoom]
 }
 function placeMenu(){
  const [x,y]=screen(anchor),[hx,hy]=screen(origin),w=map.clientWidth,h=map.clientHeight
  popup.style.maxHeight=Math.max(40,h-10)+'px'
  const a=popup.offsetWidth,b=popup.offsetHeight,r=zoom/2+5
  // Prefer clear space beside the target. Protect both endpoints on compact screens.
  const candidates=[[x+r,y-b/2],[x-a-r,y-b/2],[x-a/2,y+r],[x-a/2,y-b-r],[x-a/2,h-b-5],[x-a/2,5],[5,5],[w-a-5,h-b-5],[5,h-b-5],[w-a-5,5]]
  let best=Infinity
  for(let [l,t] of candidates){
   l=Math.max(5,Math.min(w-a-5,l));t=Math.max(5,Math.min(h-b-5,t))
   const covers=([u,z])=>u>l-r+2&&u<l+a+r-2&&z>t-r+2&&z<t+b+r-2
   const score=100*Number(covers([x,y]))+80*Number(covers([hx,hy]))+
    (preview?.path??[]).filter(k=>covers(screen(xy(k)))).length+
    v.actors.filter(a=>covers(screen(xy(a.cell)))).length
   if(score<best){best=score;popup.style.left=l+'px';popup.style.top=t+'px'}
  }
 }
 const ctx=layer.getContext('2d'),path=new Map()
 let pending=false,failed=false
 function requestWindow(dx,dy){
  if(pending||failed||!v.atlas.needs(...cam,dx,dy))return
  pending=true
  const base=v.atlas.token
  client.terrain(Math.floor(cam[0]),Math.floor(cam[1]),base).then(page=>{
   if(frame===v&&map.isConnected&&v.atlas.token===base){
    v.atlas=applyPage(v.atlas,page)
    paint()
   }
  }).catch(()=>{
   failed=true
   if(frame===v&&map.isConnected)caption.textContent='Map update interrupted. Refresh from Campaign.'
  }).finally(()=>{pending=false})
 }
 // Cache the ground/fog layer separately from actors, routes and highlights.
 // Tiny views draw directly. Larger pages reuse only viewport-adjacent chunks.
 const sprites=new Map()
 let scaleKey=''
 function ground(ink,w,h,dx,dy,dpr){
  if(v.atlas.chunks.size<=2){
   for(let y=Math.ceil(cam[1]-dy);y<=cam[1]+dy;y++)for(let x=Math.ceil(cam[0]-dx);x<=cam[0]+dx;x++){
    const t=v.atlas.get(x,y)
    if(t)ink.ground(w/2+(x-cam[0])*zoom,h/2+(y-cam[1])*zoom,t,false)
   }
   return
  }
  const unit=zoom*16,budget=12*1024*1024/4
  const capacity=(Math.ceil(w/unit)+2)*(Math.ceil(h/unit)+2)
  const pixels=16*Math.max(1,Math.floor(Math.min(unit*dpr,Math.sqrt(budget/capacity))/16))
  const limit=Math.max(1,Math.floor(budget/(pixels*pixels)))
  if(scaleKey!==pixels){sprites.clear();scaleKey=pixels}
  for(const part of v.atlas.chunks.values()){
   const x=part.i*16,y=part.j*16
   if(x>cam[0]+dx||x+16<cam[0]-dx||y>cam[1]+dy||y+16<cam[1]-dy)continue
   let sprite=sprites.get(part)
   if(sprite){sprites.delete(part);sprites.set(part,sprite)}
   else{
    sprite=document.createElement('canvas')
    sprite.width=sprite.height=pixels
    const c=sprite.getContext('2d'),brush=fieldInk(c,zoom)
    c.scale(pixels/unit,pixels/unit)
    for(let n=0;n<256;n++)if(part.fog[n]!=='0'){
     brush.ground((n%16+.5)*zoom,((n>>4)+.5)*zoom,{glyph:part.glyphs[n],visible:part.fog[n]==='2'},false)
    }
    if(sprites.size>=limit)sprites.delete(sprites.keys().next().value)
    sprites.set(part,sprite)
   }
   ctx.drawImage(sprite,Math.round(w/2+(x-cam[0]-.5)*zoom),Math.round(h/2+(y-cam[1]-.5)*zoom),unit,unit)
  }
 }
 const door=v.door
 const edgePos=door&&xy(door.near).map((n,i)=>n+(i?door.dy:door.dx)/2)
 let hover=null,request=0
 function paint(){
  if(request)return
  request=requestAnimationFrame(draw)
 }
 function draw(){
  request=0
  if(!map.isConnected)return
  const w=map.clientWidth,h=map.clientHeight,dpr=Math.min(devicePixelRatio,2)
  const width=Math.round(w*dpr),height=Math.round(h*dpr)
  if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
  const ink=fieldInk(ctx,zoom)
  const dx=w/(2*zoom)+.5,dy=h/(2*zoom)+.5
  requestWindow(dx,dy)
  ground(ink,w,h,dx,dy,dpr)
  for(const [cell,mark] of path)ink.route(...screen(xy(cell)),mark)
  for(const a of occupants.values())ink.actor(...screen(xy(a.cell)),a===self?'@':a.name[0],a===self)
  if(door)ink.door(...screen(edgePos),door)
  ink.cursor(...screen(xy(cursor)))
  if(hover)ink.hover(...screen(hover===door?edgePos:xy(hover)))
  if(!popup.hidden)placeMenu()
 }
 function point(cell,reveal=false){
  cursor=cell;hover=null
  caption.textContent=describe(cell)
  const [x,y]=screen(xy(cell))
  if(reveal||x<zoom||y<zoom||x>map.clientWidth-zoom||y>map.clientHeight-zoom)cam=xy(cell)
  paint()
 }
 function reset(){
  overlay?.remove();overlay=null
  popup.hidden=true;popup.replaceChildren();popup.removeAttribute('aria-label')
  path.clear();hover=null;paint()
  preview=null;route.textContent='Select ground'
  caption.textContent=describe(cursor)
 }
 function dismiss(){
  if(!popup.hidden||overlay)cue('cancel')
  reset();map.focus({preventScroll:true})
 }
 function panel(label,...nodes){
  reset()
  const close=button('Back to map',dismiss,'primary')
  overlay=el('aside','field-panel',bar(close,tag(label)),nodes)
  overlay.setAttribute('aria-label',label)
  host.append(overlay);close.focus({preventScroll:true})
 }
 function showSheet(){panel('Current character',sheet(hero))}
 function showMenu(pos,title,info,...actions){
  anchor=pos
  const close=control('×','Dismiss',dismiss)
  popup.setAttribute('aria-label',title)
  popup.replaceChildren(box('between',el('b','',title),preview?actions[1]:close),text(info),...(preview?[actions[0]]:actions.filter(Boolean)))
  popup.hidden=false;popup.scrollTop=0;paint();cue('navigate')
  ;(actions.find(Boolean)||close).focus({preventScroll:true})
 }
 function plan(c){
  reset();point(c.label)
  preview=c
  c.path.forEach((key,i)=>{
   if(i)path.set(key,i===c.path.length-1?'*':direction(key,c.path[i+1]))
  })
  route.textContent=c.feet+' ft · +'+c.seconds+' s'
  caption.textContent='Route to '+xy(c.label).join(', ')+' · '+route.textContent
  showMenu(xy(c.label),'Walk preview','+'+c.seconds+' s · After walk · '+c.forecast.carry.join('/')+' round carried',
   button(distance(c),()=>commit(c),'primary confirm-walk'),button('Cancel',dismiss))
 }
 function choose(cell,center=false){
  reset();point(cell,center)
  const a=occupants.get(cell),c=routes.get(cell),pos=xy(cell)
  if(a===self)return showMenu(pos,self.name,'You are here.',primary('Status',showSheet))
  if(a){
   const approach=routes.get(a.approach)
   const npc=a.inReach&&a.testDialogue
   const talk=v.choices.find(c=>c.kind==='Talk'&&(c.cell===a.cell||c.cell==null&&v.actors.length===2))
   const info=a.description+' '+(!a.inReach?'Out of reach.':npc?'Test questions available.':talk?'Talk · +'+v.talkSeconds+' s. After action · '+clock(talk.forecast):'No questions available.')
   return showMenu(pos,a.name,info,approach&&primary('Preview approach',()=>plan(approach)),
    npc?primary('Talk',()=>npcDialog(npc,panel)):a.inReach&&talk&&primary(talk.label,()=>commit(talk)))
  }
  if(c)return plan(c)
  showMenu(pos,'Ground',describe(cell)+' · No route available.')
 }
 function doorMenu(){
  reset();point(v.door.near)
  showMenu(edgePos,'Threshold',v.door.open?'Open. Select ground beyond the door.':open?'Closed. Opening leaves you here.':'Closed. Open unavailable here.',
   open&&primary('Open door',()=>commit(open)))
 }
 function scale(step,x=map.clientWidth/2,y=map.clientHeight/2){
  const next=Math.max(24,Math.min(56,zoom+step))
  cam=[cam[0]+(x-map.clientWidth/2)*(1/zoom-1/next),cam[1]+(y-map.clientHeight/2)*(1/zoom-1/next)]
  fieldZoom=zoom=next;paint()
 }
 function center(){dismiss();point(self.cell,true)}
 map.onwheel=e=>{
  if(busy||drag||e.ctrlKey||popup.contains(e.target))return
  e.preventDefault()
  const r=map.getBoundingClientRect()
  scale(-Math.sign(e.deltaY)*4,e.clientX-r.left,e.clientY-r.top)
 }
 function hit(e){
  const r=map.getBoundingClientRect()
  const x=cam[0]+(e.clientX-r.left-r.width/2)/zoom
  const y=cam[1]+(e.clientY-r.top-r.height/2)/zoom
  if(door?.visible&&Math.abs(x-edgePos[0])<(door.dx ? .30 : .5)&&Math.abs(y-edgePos[1])<(door.dy ? .30 : .5))return door
  const u=Math.round(x),z=Math.round(y)
  return v.atlas.get(u,z)?.visible?cellId(u,z):null
 }
 map.onpointerdown=e=>{
  if(busy||e.button||popup.contains(e.target))return
  if(!e.isPrimary){if(drag)drag.cancel=true;return}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:cam,target:hit(e)}
  map.setPointerCapture(e.pointerId)
 }
 function pan(e){
  const dx=drag.x-e.clientX,dy=drag.y-e.clientY
  if(!drag.moved&&Math.hypot(dx,dy)<6)return
  if(!drag.moved){drag.moved=true;reset();map.focus({preventScroll:true})}
  cam=[drag.start[0]+dx/zoom,drag.start[1]+dy/zoom]
  paint()
 }
 map.onpointermove=e=>{
  if(busy)return
  if(drag){
   if(!drag.cancel&&drag.id===e.pointerId&&e.buttons)pan(e)
   return
  }
  const next=e.pointerType==='mouse'&&popup.hidden&&!e.buttons?hit(e):null
  if(next!==hover){hover=next;paint()}
 }
 map.onpointerleave=()=>{if(hover){hover=null;paint()}}
 map.onlostpointercapture=map.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
 map.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  const tap=drag
  if(!busy&&!tap.cancel)pan(e)
  drag=null
  if(busy||tap.cancel||tap.moved||tap.target!==hit(e))return
  map.focus({preventScroll:true})
  run(()=>tap.target===null?dismiss():tap.target===door?doorMenu():choose(tap.target))
 }
 const recover=detail('Recover a branch',text('Create a separate campaign at a previous action count. This tab switches to the new branch.'),
 button('Choose action count',()=>{
  const count=el('input');count.type='number';count.min=0;count.max=v.revision;count.value=v.revision;count.required=true
  ask('Branch this campaign?',el('label','','Through action · 0 to '+v.revision,count),'Create branch',async()=>{
   if(!count.value||!count.checkValidity())return
   const r=await call('Recover',{session,through:count.valueAsNumber,requestId:uid()},false,'play')
   return enter(r.session)
  })
 }))
 const targets=()=>panel('In view',...v.actors.map(a=>button(a.name,()=>choose(a.cell,true))),
  v.door?.visible&&button('Threshold',doorMenu))
 const keys=()=>panel('Field keys',text('Tap a tile or choose a target. Arrows move the cursor. Enter or Space selects. Escape dismisses. Shift + arrows pan. Targets lists actors and visible doors. R centers. Drag to pan. Use + / − or the wheel to zoom.'),
  text('@ You · # Solid · + Closed door · / Open door · * Destination. Dim glyphs are remembered. Aqua corners show hover. Lime corners mark the cursor. Blank space is unknown.'))
 const notebook=()=>panel('Notebook',sub(v.place),text(v.answer||'No replies recorded.'))
 const campaign=()=>panel('Campaign',sub(self.name),text(v.place),text(rates(hero)+' · '+clock(v.clock)),text('Action '+v.revision),recover,button('Refresh',refresh),button('Sound',soundSettings))
 const toolbar=box('instruments',control('−','Zoom out',()=>scale(-4)),control('+','Zoom in',()=>scale(4)),button('Center',center),button('Targets',targets),button('Keys',keys))
 const time=v.clock.yearAEW+' AEW · Day '+v.day+' · '+v.time
 let host=el('section','field current',map,toolbar,caption)
 host.setAttribute('aria-label',v.place)
 const footer=el('footer','field-tools',el('time','',time),button('Sheet',showSheet),button('Notebook '+Number(!!v.answer),notebook),button('Campaign',campaign),button('Home',home))
 fieldObserver?.disconnect()
 mode.textContent='Field'
 const mounted=main.querySelector('.field.current')
 if(mounted){
  mounted.replaceChildren(...host.childNodes)
  main.lastElementChild.replaceWith(footer)
  host=mounted
 }else main.replaceChildren(host,footer)
 if(v.answer&&announceAnswer){
  const reply=box('reply',text(v.answer),button('Close',()=>reply.remove()))
  reply.setAttribute('role','status');host.append(reply)
 }
 announceAnswer=false
 fieldObserver=new ResizeObserver(paint);fieldObserver.observe(map)
 point(cursor);cancelAnimationFrame(request);draw();map.focus({preventScroll:true})
 escape=dismiss
 moveKey=e=>{
  if(overlay||e.defaultPrevented)return
  if(!popup.hidden){
   if(e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();return}
   if(['Tab','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    const buttons=[...popup.querySelectorAll('button')]
    buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey||e.key==='ArrowUp'?-1:1)+buttons.length)%buttons.length].focus()
   }
   return
  }
  if(e.key.toLowerCase()==='r')return center()
  if(['+','=','-'].includes(e.key)){e.preventDefault();return scale(e.key==='-'?-4:4)}
  if(e.target!==map)return
  if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)run(()=>choose(cursor));return}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key]
  if(!d)return
  e.preventDefault()
  if(e.shiftKey){
   cam=[cam[0]+d[0],cam[1]+d[1]]
   hover=null;paint();return
  }
  if(!v.atlas.get(...xy(cursor))){point(cursor,true);return}
  const next=xy(cursor).map((n,i)=>n+d[i])
  if(v.atlas.get(...next))point(cellId(...next))
 }
}
run(boot)
