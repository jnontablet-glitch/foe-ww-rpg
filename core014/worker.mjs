import {project} from './atlas.mjs'
import {check,token,canon,parse,handle,digest,keys} from '../core013/codec.mjs'
import {version,decode} from './codec.mjs'
import {transact,fail,encode,hash} from './store.mjs'
import {start,restore,freeze,reserve,game} from './session.mjs'
import {draftView,inWorld,speciesName,speciesOptions,backgrounds} from '../packages/characters014/draft.mjs'
import {randomIndex,receipt} from '../packages/characters014/gear.mjs'
const triple=R=>Array.from({length:3},()=>1+randomIndex(R.policy.die))
const stamp=d=>({draft:d.draft,rev:d.rev})
const same=(a,b)=>a?.draft===b.draft&&a.rev===b.rev
const closed=d=>({...stamp(d),name:d.choices.name,status:'deadOnArrival',permitted:['Restart','Cancel']})
const valid=(v,e='stale')=>{if(!v)fail(e)}
const fresh=()=>({proposal:null,review:null,selection:null,cursors:{},frame:null})
// Keep at most 64 private completions. Start a five minute grace period on
// first observed lease loss. Never use elapsed time for game decisions.
async function retireCompletion(tx,key,list){
 const i=list.findIndex(r=>r.key===key)
 check(i>=0)
 const [row]=list.splice(i,1)
 for(const id of row.ids){
  const r=await tx.get('receipts',id)
  check(r.privateTab===row.tab)
  await tx.put('receipts',id,{...r,body:null})
 }
 await tx.put('completions',key,undefined)
 await tx.put('metadata','leases',list)
}
async function sweep(tab,release){
 const held=new Set((await navigator.locks.query()).held.map(x=>x.name))
 valid(held.has('ww15.tab.'+tab),'unavailable')
 await transact(async tx=>{
  const rows=await tx.get('metadata','leases')??[],now=Math.floor(Date.now()/1000)
  const profile=await tx.get('metadata','profile')
  valid(!profile||profile.release===release,'version')
  check(rows.length<=64)
  let removed=0,dirty=false
  for(const row of [...rows]){
   if(held.has('ww15.tab.'+row.tab)){
    if(row.until){row.until=0;dirty=true}
   }else if(!row.until){row.until=now+300;dirty=true}
   else if(row.until<=now&&removed<4){
    await retireCompletion(tx,row.key,rows)
    removed++
   }
  }
  if(dirty)await tx.put('metadata','leases',rows)
 },true)
}
// Views are advisory. Reuse only after the full durable draft and evidence have been checked.
const previews=new WeakMap()
async function respond(R,tx,c,tmp,tab,intent){
 const {op}=c
 const profile=await tx.get('metadata','profile')
 const meta=profile??{release:R.id,libraryRev:0,drafts:[],entries:[]}
 valid(meta.release===R.id,'version')
 const leases=await tx.get('metadata','leases')??[]
 const consume=key=>retireCompletion(tx,key,leases)
 if(profile){
  keys(meta,['release','libraryRev','drafts','entries','seal'])
  const {seal,...index}=meta
  check(seal===await hash(index)&&new Set(meta.entries).size===meta.entries.length)
 }
 const save=async()=>{
  const {seal,...index}=meta
  meta.seal=await hash(index)
  await tx.put('metadata','profile',meta)
 }
 const {libraryRev}=meta
 if('libraryRev'in c)valid(c.libraryRev===libraryRev)
 const writeDraft=async(d,book,cached=null)=>{
  const result=cached??await draftView(R,d,book,true)
  if(result.view.issues.some(i=>i.code==='budget'||i.code==='conflict')&&op==='Replace'&&!result.calc)fail('invalid')
  d.choices=result.view.choices
  d.dead=result.dead
  const stored={...d,bookHash:await hash(result.book)}
  previews.set(R,{draft:d.draft,rev:d.rev,key:await hash(stored),view:result.view})
  await tx.put('drafts',d.draft,stored)
  await tx.put('evidence',d.draft,result.book)
  const info=meta.drafts.find(m=>m.draft===d.draft)
  Object.assign(info,{...stamp(d),name:d.choices.name,hash:await hash(stored)})
  await save()
  tmp.proposal=tmp.review=null
  return d.dead?closed(d):result.view
 }
 const retire=async d=>{
  meta.drafts=meta.drafts.filter(z=>z.draft!==d.draft)
  await tx.put('drafts',d.draft,undefined)
  await tx.put('evidence',d.draft,undefined)
  for(const id of (await tx.get('reservations',d.draft)).ids??[]){
   const r=await tx.get('receipts',id)
   check(r.draft===d.draft)
   await tx.put('receipts',id,{...r,body:null})
  }
  await tx.put('reservations',d.draft,{kind:'retired'})
  await save()
  tmp.proposal=tmp.review=null
 }
 const listing=async(id,index)=>{
  const row=await tx.get('listings',id)
  valid(row&&index>=0,'unavailable')
  const seal=await tx.get('reservations',id)
  check(handle(id)&&seal?.kind==='entry'&&seal.listing===await hash(row))
  const stored=await tx.get('entries',id)
  check(seal.digest===await hash(stored)&&stored.proof.recipe.release===R.id)
  const {name,identity}=stored.definition,{archived}=row
  check(typeof archived==='boolean'&&identity.name===name)
  const {picks}=stored.proof.recipe.choices
  const species=speciesName(R,picks.find(p=>p.field==='species').option)
  const background=R.c.backgrounds[picks.find(p=>p.field==='background').option.slice(1)].name
  const entry={entry:id,edition:1,name,species,background,archived,displayCode:'#'+(index+1),
   actions:archived?['ReadStarter','Archive']:['ReadStarter','Select','Archive']}
  check(canon(entry)===canon(row))
  return {entry,stored}
 }
 const read=async target=>{
  const {entry,stored}=await listing(target.entry,meta.entries.indexOf(target.entry))
  valid(entry.edition===target.edition,'unavailable')
  const verified=await restore(R,tx,stored)
  check(entry.name===verified.view.sheet.name)
  return {entry,...verified}
 }
 const completion=async id=>{
  const o=await tx.get('completions',id)
  valid(o&&o.tab===tab,'unavailable')
  return o
 }
 const source=async ref=>{
  if(ref.kind==='saved'){
   const verified=await read(ref.target)
   valid(!verified.entry.archived,'blockedStart')
   return verified
  }
  const o=await completion(ref.completion)
  valid(o.status==='session')
  return restore(R,tx,o.stored)
 }
 if(op==='Catalog'){
  const drafts=[]
  for(const info of meta.drafts){
   const d=await tx.get('drafts',info.draft)
   check(d&&d.release===R.id&&same(d,info)&&d.choices.name===info.name&&info.hash===await hash(d))
   check((await tx.get('reservations',d.draft))?.kind==='draft'&&d.bookHash===await hash(await tx.get('evidence',d.draft)))
   drafts.push({...stamp(d),name:d.choices.name})
  }
  return {nodes:R.nodes,pending:[],transfer:false,libraryRev,drafts}
 }
 if(op==='List'){
  let index=0
  if(c.cursor){
   const row=tmp.cursors[c.cursor]
   valid(row&&row.libraryRev===libraryRev&&row.archived===c.archived)
   index=row.index
  }
  const entries=[]
  let next=null
  for(;index<meta.entries.length;index++){
   const {entry:row}=await listing(meta.entries[index],index)
   if(row.archived!==c.archived)continue
   if(entries.length===32){
    if(Object.keys(tmp.cursors).length>=64)delete tmp.cursors[Object.keys(tmp.cursors)[0]]
    next=token();tmp.cursors[next]={index,archived:c.archived,libraryRev};break}
   entries.push(row)
  }
  return {entries,libraryRev,next}
 }
 if(op==='ReadStarter'||op==='Archive'){
  const {entry,view}=await read(c)
  if(op==='ReadStarter')return {entry,sheet:view.sheet,libraryRev}
  if(c.archived!==entry.archived){
   entry.archived=c.archived;entry.actions=c.archived?['ReadStarter','Archive']:['ReadStarter','Select','Archive']
   const seal=await tx.get('reservations',entry.entry)
   await tx.put('reservations',entry.entry,{...seal,listing:await hash(entry)})
   await tx.put('listings',entry.entry,entry)
   meta.libraryRev++;await save()
   tmp.selection=null
  }
  return {entry,libraryRev:meta.libraryRev}
 }
 if(op==='Release'||op==='DecideSave'){
  const o=await completion(c.completion)
  if(op==='Release'){await consume(c.completion);tmp.selection=null;return {released:true}}
  valid(o.status==='pending','conflict')
  const {view}=await restore(R,tx,o.stored)
  if(!c.save){
   leases.find(r=>r.key===c.completion).ids.push(c.requestId)
   await tx.put('metadata','leases',leases)
   o.status='session';await tx.put('completions',c.completion,o)
   return {saved:false,source:{kind:'session',completion:c.completion}}
  }
  valid(meta.entries.length<256,'capacity')
  const id=await reserve(tx,'entry'),sheet=view.sheet
  const entry={entry:id,edition:1,name:sheet.name,species:sheet.species.value,background:sheet.background.value,displayCode:'#'+(meta.entries.length+1),actions:['ReadStarter','Select','Archive'],archived:false}
  await tx.put('reservations',id,{kind:'entry',digest:await hash(o.stored),listing:await hash(entry)})
  await tx.add('entries',id,o.stored);await tx.add('listings',id,entry)
  meta.entries.push(id);meta.libraryRev++;await save()
  await consume(c.completion)
  tmp.selection=null
  return {saved:true,entry,libraryRev:meta.libraryRev}
 }
 if(op==='Select'){
  tmp.selection=null
  const verified=await source(c.source)
  if(verified.calc.plan.hooks.chem)await inWorld(R,verified,true)
  const {view,stored}=verified
  const selection=token()
  tmp.selection={selection,source:c.source,libraryRev,ref:stored.ref,addiction:!!verified.calc.plan.hooks.chem}
  const site={label:R.site.name,yearAEW:R.site.clock.yearAEW,arrival:{state:'known',value:'Day 1, 08:00 · Route 70 check-in'}}
  return {source:c.source,site,sheet:view.sheet,selection,libraryRev,ready:true}
 }
 if(op==='Start'){
  const s=tmp.selection
  valid(s&&s.selection===c.selection&&s.libraryRev===libraryRev)
  await tx.add('reservations','used.'+s.selection,{kind:'used'})
  const verified=await source(s.source)
  valid(canon(s.ref)===canon(verified.stored.ref))
  const result=await start(R,tx,verified,intent)
  if(s.source.kind==='session')await consume(s.source.completion)
  tmp.selection=null
  return result
 }
 let d,book
 if(c.draft){
  d=await tx.get('drafts',c.draft)
  valid(d&&(op==='Resume'||same(d,c)))
  check(meta.drafts.find(z=>z.draft===c.draft)?.hash===await hash(d))
  book=await tx.get('evidence',c.draft)
  check(d.bookHash===await hash(book))
  valid(!d.dead||['Resume','Restart','Cancel'].includes(op),'unavailable')
 }
 if(op==='Restart'||op==='Begin'){
  if(d)await retire(d)
  valid(meta.drafts.length<16,'capacity')
  const draft=await reserve(tx,'draft')
  const evidence=c.method==='roll'?{method:c.method,initial:R.c.order.map(()=>triple(R)),replacements:[]}:{method:c.method,steps:[]}
  meta.drafts.push({draft})
  return writeDraft({schema:'ww15.draft.1',draft,rev:0,release:R.id,choices:{...c.identity,picks:[]}},
   {release:R.id,draft,evidence,draws:[]})
 }
 if(op==='Resume'){
  tmp.proposal=tmp.review=null
  return d.dead?closed(d):(await draftView(R,d,book)).view
 }
 if(op==='Cancel'){await retire(d);return {draft:d.draft,rev:d.rev+1}}
 if(op==='Preview'){
  tmp.proposal=null
  const {view,ready}=await draftView(R,d,book)
  const review=ready?token():null
  tmp.review=ready?{review,...stamp(d),hash:await hash(view)}:null
  return {...view,ready,review}
 }
 if(op==='Complete'){
  valid(same(tmp.review,d)&&tmp.review.review===c.review)
  const creation=await reserve(tx,'creation')
  const {stored,view}=await freeze(R,d,book,creation)
  valid(tmp.review.hash===await hash(view))
  await tx.put('reservations',creation,{kind:'creation',digest:await hash(stored),rev:d.rev})
  const id=await reserve(tx,'completion')
  valid(leases.length<64,'capacity')
  leases.push({key:id,tab,ids:[c.requestId],until:0})
  await tx.put('metadata','leases',leases)
  await tx.add('completions',id,{tab,status:'pending',stored})
  await retire(d)
  return {completion:id,sheet:view.sheet,savePrompt:true}
 }
 if(op==='Discard'){
  valid(tmp.proposal?.id===c.proposal||tmp.discarded===c.proposal)
  if(tmp.proposal?.id===c.proposal){tmp.proposal=null;tmp.discarded=c.proposal}
  return stamp(d)
 }
 if(op==='Propose'){
  const previous=previews.get(R),seal=meta.drafts.find(z=>z.draft===d.draft).hash
  const before=same(previous,d)&&previous.key===seal?previous.view:(await draftView(R,d,book)).view
  const next=structuredClone(d),evidence=structuredClone(book)
  if(c.edit.kind==='skill'){
   const {option,delta}=c.edit
   const list=next.choices.picks
   const item=list.find(z=>z.field==='investment'&&z.option===option)
   const quantity=(item?.quantity??0)+delta
   valid(quantity>=0&&before.skillPool,'invalid')
   if(item)list.splice(list.indexOf(item),1)
   if(quantity)list.push({field:'investment',slot:'skills',option,quantity})
  }else if(c.edit.kind==='choices')next.choices=c.edit.choices
  else{
   valid(book.evidence.method==='buy'&&before.sheet.species.state==='known','invalid')
   evidence.evidence.steps.push(c.edit.step)
  }
  next.rev++
  const evaluated=await draftView(R,next,evidence)
  const after=evaluated.view
  const unresolved=[...new Set(after.issues.map(i=>i.node))]
  const invented=after.removed.some(p=>!before.choices.picks.some(q=>canon(p)===canon(q)))
  if(invented)after.issues.push({node:'review',slot:null,code:'ineligible',decision:null,message:'Remove unsupported choices.'})
  if(invented&&!unresolved.includes('review'))unresolved.push('review')
  const canApply=!invented&&!after.issues.some(i=>i.node==='allocation'||i.code==='budget'||i.code==='conflict')
  const proposal=token()
  tmp.proposal={...stamp(d),id:proposal,next,evidence,canApply,seal,cached:after.issues.some(i=>i.code==='decision')?null:{view:after,dead:evaluated.dead,book:evaluated.book,calc:!!evaluated.calc}}
  tmp.review=null
  const changedSlots=[...before.slots,...after.slots].filter(s=>{
   const values=view=>view.choices.picks.filter(p=>p.slot===s.slot)
   return canon(values(before))!==canon(values(after))
  })
  const first=c.edit.kind==='skill'?'skills':c.edit.kind==='point'?'allocation':before.choices.name!==after.choices.name||before.choices.age!==after.choices.age||before.choices.sex!==after.choices.sex?'identity':R.nodes.find(n=>changedSlots.some(s=>s.node===n))
  const changed=first?R.nodes.slice(R.nodes.indexOf(first),R.nodes.indexOf('complete')):[]
  return {proposal,before,after,changed,unresolved,canApply}
 }
 if(op==='Replace'){
  const p=tmp.proposal
  valid(same(p,d)&&p.id===c.proposal&&p.canApply)
  valid(p.seal===meta.drafts.find(z=>z.draft===d.draft).hash)
  return writeDraft(p.next,p.evidence,p.cached)
 }
 if(op==='Reroll'){
  valid(book.evidence.method==='roll'&&book.evidence.replacements.length<R.policy.rerolls,'unavailable')
  book.evidence.replacements.push({ability:c.ability,faces:triple(R)})
 }else if(op==='Randomize'){
  const species=speciesName(R,d.choices.picks.find(p=>p.field==='species')?.option)
  valid(c.field==='species'||species,'invalid')
  const set=c.field==='species'?speciesOptions(R):backgrounds(R,species)
  const option=await receipt(R,book,'explicit.'+c.field+'.'+(d.rev+1),set,true)
  d.choices.picks=d.choices.picks.filter(p=>p.field!==c.field)
  d.choices.picks.push({field:c.field,slot:c.field,option,quantity:1})
 }else fail('invalid')
 d.rev++
 return writeDraft(d,book)
}
export function install(R){
 let tmp=fresh(),tab=null,atlas,source
 async function run(message){
  const {channel,raw}=message
  const play=channel==='play'
  check(play||channel==='creator')
  const c=play?parse(raw,192*1024):decode(R,raw)
  if(play)check(canon(c)===raw)
  await sweep(tab,R.id)
  const state=structuredClone(tmp),id=c.requestId
  const inputHash=await digest(channel+raw)
  // Allocate a start identity privately. Aborts retain the pending row. A replay must match the original source and intent.
  let intent=null
  if(!play&&c.op==='Start'){
   intent=await transact(async tx=>{
    if(await tx.get('receipts',id))return null
    const old=await tx.get('intents',id)
    if(old){
     valid(old.inputHash===inputHash&&old.tab===tab&&old.release===R.id,'conflict')
     return old
    }
    const s=tmp.selection
    valid(s&&s.selection===c.selection&&s.libraryRev===c.libraryRev)
    const profile=await tx.get('metadata','profile')
    valid(profile?.libraryRev===s.libraryRev)
    valid(!await tx.get('reservations','used.'+s.selection))
    if(s.source.kind==='session')valid((await tx.get('completions',s.source.completion))?.status==='session','unavailable')
    const record={inputHash,tab,release:R.id,selection:s,campaign:await reserve(tx,'pending'),session:await reserve(tx,'pending'),index:s.addiction?randomIndex(2):null}
    await tx.add('intents',id,record)
    return record
   })
   if(intent)state.selection=intent.selection
  }
  let projected,snapshot
  const response=await transact(async tx=>{
   if(id){
    check(handle(id))
    const old=await tx.get('receipts',id)
    if(old){
     valid(old.inputHash===inputHash,'conflict')
     valid(!old.privateTab||old.privateTab===tab,'unavailable')
     if(old.draft)valid((await tx.get('reservations',old.draft))?.kind==='draft','unavailable')
     if(old.draft&&(await tx.get('drafts',old.draft))?.dead)valid(old.body?.result.status==='deadOnArrival','unavailable')
     valid(old.body,'unavailable')
     valid(old.resultHash===await hash(old.body),'storage')
     return encode(old.body)
    }
   }
   if(id&&!intent)valid(!await tx.get('intents',id),'conflict')
   if(intent){
    valid(canon(await tx.get('intents',id))===canon(intent))
    await tx.put('intents',id,undefined)
   }
   const out=play?await game(R,tx,c,state.frame):{result:await respond(R,tx,c,state,tab,intent)}
   if(out.frame?.source){
    snapshot=out.frame.source
    delete out.frame.source
    projected=project(snapshot,...snapshot.center,c.base,atlas)
    out.result.page=projected.page
   }
   if(play)state.frame=out.frame??null
   const body={version:play?'ww15.play.1':version,op:c.op,ok:true,result:out.result}
   const result=encode(body)
   if(id){
    const draft=['Begin','Restart','Randomize','Reroll','Replace'].includes(c.op)?body.result.draft:null
    if(draft){
     const reservation=await tx.get('reservations',draft)
     await tx.put('reservations',draft,{...reservation,ids:[...(reservation.ids??[]),id]})
    }
    const privateTab=['Complete','DecideSave','Release','Start'].includes(c.op)?tab:null
    await tx.add('receipts',id,{inputHash,resultHash:await hash(body),privateTab,draft,body})
   }
   return result
  },['Cancel','Release'].includes(c.op))
  if(projected){atlas=projected;source=snapshot}
  else if(!play||c.op!=='Act'){atlas=null;source=null}
  tmp=state
  return response
 }
 let queue=Promise.resolve()
 self.onmessage=event=>{
  const [port]=event.ports
  if(!port||event.ports.length!==1)return
  queue=queue.then(async()=>{
   const m=event.data
   try{
    keys(m,['tab','channel','raw'])
    check(handle(m.tab))
    // Read only the last committed observation. No lock, simulation,
    // journal, visibility query, action handles or persistence on pan.
    if(m.channel==='terrain'){
     check(tab===m.tab&&source&&tmp.frame?.session===source.session&&tmp.frame.revision===source.revision)
     const q=parse(m.raw,512)
     keys(q,['x','y','base'])
     check(q.base===atlas.token)
     const next=project(source,q.x,q.y,q.base,atlas)
     const body=encode(next.page)
     atlas=next
     port.postMessage(body)
     return
    }
    if(tab===null)tab=m.tab
    valid(tab===m.tab,'unavailable')
    port.postMessage(await navigator.locks.request('ww15-creator-v5.commit',()=>run(m)))
   }catch(e){
    if(m?.channel==='play'&&e.message!=='storage')tmp.frame=null
    const error=['stale','conflict','limit','capacity','pending','unavailable','version','storage','blockedStart'].includes(e.message)?e.message:'invalid'
    port.postMessage(canon({version:m?.channel==='play'?'ww15.play.1':version,ok:false,error}))
   }finally{port.close()}
  })
 }
}
