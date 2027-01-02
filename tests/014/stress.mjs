import {url,browser,server,assert} from '../013/harness.mjs'
try{
 const page=await browser.newPage()
 await page.goto(url)
 page.on('console',x=>console.log(x.text()))
 await page.route('**/entry.mjs',async r=>{
  const response=await r.fetch()
  const clock='const realNow=Date.now;let timeOffset=0;Date.now=()=>realNow()+timeOffset;self.addEventListener("message",e=>{timeOffset=e.data.offset;delete e.data.offset});'
  await r.fulfill({response,body:clock+'\n'+await response.text()})
 })
 const result=await page.evaluate(async()=>{
  let offset=0
  const post=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(data,...args){return post.call(this,{...data,offset},...args)}
  let client=await (await import('./transport.mjs')).connect()
  const id=()=>crypto.randomUUID().replaceAll('-',''),check=(ok,m)=>{if(!ok)throw Error(m)}
  const rpc=async(op,args={},err)=>{
   const r=await client.send({op,...args})
   check(err?r.error===err:r.ok,op+' '+JSON.stringify(r.error))
   return r.result
  }
  const identity={name:'Twin',sex:'Female',age:25},begin=err=>rpc('Begin',{identity,method:'buy',requestId:id()},err)
  const cancel=d=>rpc('Cancel',{draft:d.draft,rev:d.rev,requestId:id()})
  const drafts=[]
  for(let i=0;i<16;i++)drafts.push(await begin())
  await begin('capacity')
  check((await rpc('Catalog')).drafts.length===16,'16')
  for(const d of drafts)await cancel(d)
  const pick=(field,slot,option)=>({field,slot,option,quantity:1})
  const picks=[pick('species','species','s220'),pick('background','background','b296'),pick('free','b296.free0','str'),pick('free','b296.free1','cha'),...[0,1,2].map(i=>pick('branch','b296.branch'+i,'skill.leadership'))]
  const entries=[]
  let orphan
  for(let i=0;i<=256;i++){
   const {draft}=await begin()
   const {proposal}=await rpc('Propose',{draft,rev:0,edit:{kind:'choices',choices:{...identity,picks}}})
   await rpc('Replace',{draft,rev:0,proposal,requestId:id()})
   const {review}=await rpc('Preview',{draft,rev:1})
   const {completion}=await rpc('Complete',{draft,rev:1,review,requestId:id()})
   const saved=await rpc('DecideSave',{save:true,completion,libraryRev:i,requestId:id()},i===256?'capacity':null)
   if(saved)entries.push(saved.entry.entry)
   else orphan=completion
   if(i%32===0)console.log('shelf',i)
  }
  check(new Set(entries).size===256,'collision')
  const list=cursor=>rpc('List',{cursor,archived:false})
  let cursor=null,n=0
  do{
   const r=await list(cursor)
   check(r.entries.length===32,'page')
   for(const e of r.entries)check(e.entry===entries[n++]&&e.displayCode==='#'+n,'ordinal')
   cursor=r.next
  }while(cursor)
  check(n===256,'count')
  const target={entry:entries[0],edition:1}
  const {selection}=await rpc('Select',{source:{kind:'saved',target},libraryRev:256})
  const first=await list(null)
  await rpc('List',{archived:true,cursor:first.next},'stale')
  await rpc('Archive',{...target,archived:true,libraryRev:256,requestId:id()})
  await rpc('Archive',{...target,archived:false,libraryRev:256,requestId:id()},'stale')
  await rpc('Start',{selection,libraryRev:256,requestId:id()},'stale')
  await rpc('List',{archived:false,cursor:first.next},'stale')
  await rpc('DecideSave',{save:true,completion:orphan,libraryRev:257,requestId:id()},'capacity')
  const d=await begin()
  await rpc('DecideSave',{completion:orphan,save:false,requestId:id()})
  const get=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
  const db=await get(indexedDB.open('ww15-creator-v4'))
  const ledger=async()=>JSON.parse(await get(db.transaction('metadata').objectStore('metadata').get('bytes'))).total
  const base=await ledger(),max=64*1024*1024-4096
  const fill=async()=>{
   const tx=db.transaction(['receipts','metadata'],'readwrite'),s=tx.objectStore('receipts')
   let remaining=max-base,i=0
   while(remaining){
    const key='fill.'+i++,budget=Math.min(remaining,1000000)-JSON.stringify(key).length
    let left=budget-2,values=[]
    while(left>4100){values.push('x'.repeat(4000));left-=4003}
    values.push('x'.repeat(left-2))
    const raw=JSON.stringify(values)
    check(raw.length===budget,'padding')
    s.add(raw,key)
    remaining-=raw.length+JSON.stringify(key).length
   }
   tx.objectStore('metadata').put(JSON.stringify({total:max}),'bytes')
   await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=no})
  }
  await fill()
  await begin('capacity')
  check(await ledger()===max,'capacity mutation')
  await rpc('Resume',{draft:d.draft})
  check((await client.recover()).result.source.completion===orphan,'live under pressure')
  client.close()
  sessionStorage.clear()
  client=await (await import('./transport.mjs')).connect()
  await rpc('Catalog')
  offset=400000
  await rpc('Catalog')
  check(await get(db.transaction('completions').objectStore('completions').count())===0,'orphan cleanup')
  await cancel(d)
  const freed=max-await ledger()
  check(freed>0,'reserve')
  await cancel(await begin())
  db.close()
  return {base,max,freed,n}
 })
 assert.equal(result.n,256)
 console.log('PASS 16/17 drafts, 256/257 entries, eight pages, stale filter/archive/selection, actual IDB deterministic budget, cancel and expired orphan cleanup',result)
}finally{await browser.close();server.close()}
