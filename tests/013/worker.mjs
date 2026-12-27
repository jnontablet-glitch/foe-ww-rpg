import {fs,assert,site,out,server,url,browser,eq,assertions} from "./harness.mjs"
const p=await browser.newPage()
const world=JSON.parse(fs.readFileSync('tests/012-c/WWTRPG-012-C-WORLD-Vectors-v0.2.json'))
const inputs=JSON.parse(fs.readFileSync('docs/012-c/ui-excerpts.json'))
const rules=JSON.parse(fs.readFileSync('tests/012-c/WWTRPG-012-C-RULES-Vectors-v0.2.json'))
const locale=JSON.parse(fs.readFileSync(site+'/locale.json'))
const wire='ww13.wire.1',token=()=>crypto.randomUUID().replaceAll('-','')
const rpc=(data,i=0)=>p.evaluate(([data,i])=>new Promise((resolve,reject)=>{
 const {port1,port2}=new MessageChannel()
 const timer=setTimeout(()=>reject(Error('No worker response')),30000)
 port1.onmessage=e=>{clearTimeout(timer);port1.close();resolve(e.data.bytes?{records:JSON.parse(new TextDecoder().decode(e.data.bytes)).rows}:e.data)}
 workers[i].postMessage(data,[port2])
}),[data,i])
let f
const view=(session,i=0)=>rpc(JSON.stringify({session,version:wire,op:'View'}),i)
async function start(control='create',opts={},i=0){
 const {session}=await rpc({control,...opts},i);assert(session)
 return (await view(session,i)).frame
}
const req=(op,data={},frame=f)=>JSON.stringify({version:wire,session:frame.session,actor:frame.actor,expectedRevision:frame.revision,op,...(['Preview','Select','Read','Inspect'].includes(op)?{}:{requestId:token()}),...data})
async function write(raw){
 const r=await rpc(raw);eq(r.outcome,'committed',raw.slice(0,100));eq(r.revision,f.revision+1)
 eq(r.deltaSeconds,r.frame.clock.elapsedSeconds-f.clock.elapsedSeconds);f=r.frame
 return r
}
const at=(x,y=16,frame=f)=>frame.terrain.find(t=>t.x===x&&t.y===y).handle
const loop=(n,frame=f)=>Array.from({length:n+1},(_,i)=>at(5+i%2,16,frame))
const hero=()=>f.terrain.find(t=>t.handle===f.actors[0].cell)
const key=([x,y],dir)=>[2*x+({N:0,E:1,S:0,W:-1})[dir],2*y+({N:-1,E:0,S:1,W:0})[dir]].join()
const fraction=()=>f.travel.carry.p==='0'?'0':f.travel.carry.p+'/'+f.travel.carry.q
try{
 await p.goto(url)
 await p.evaluate(()=>window.workers=[0,1].map(()=>new Worker('./entry.mjs',{type:'module'})))
 for(const trace of world.traces){
  f=await start()
  const frames=[]
  for(const row of trace.rows){
   const cmd=trace.commands[row.revision-1]
   if(typeof cmd==='string'){
    const edge=f.edges.find(e=>e.label===locale.doors.find(d=>d.id===cmd).label)
    await write(req('Open',{edge:edge.handle}))
   }else if(cmd){
    const prev=await rpc(req('Preview',{destination:at(...cmd)}))
    await write(req('Walk',{path:prev.result.path}))
   }
   const gold=inputs.find(t=>t.trace===trace.name&&t.frameFields.revision===row.revision)
   for(const [k,v] of Object.entries(gold.frameFields))eq(f[k],v,trace.name+' '+row.revision+' '+k)
   eq([hero().x,hero().y],row.at)
   eq(f.actors.slice(1).map(x=>x.name),row.visiblePeople)
   eq(f.objects.map(x=>x.label),row.visibleObjects)
   eq(f.remembered.length,row.B2RememberedTerrain)
   for(const t of row.terrainChecks){
    const here=c=>c.x===t.x&&c.y===t.y
    const a=f.terrain.find(here),b=f.remembered.find(here)
    eq([a?'live':b?'remembered':'unknown',(a||b)?.surface],[t.access,t.surface])
   }
   const focus=trace.focus[0].map((v,i)=>v+trace.focus[1][i]).join()
   const active=f.edges.map(e=>{const t=f.terrain.find(c=>c.handle===e.near);return key([t.x,t.y],e.direction)})
   const history=f.rememberedEdges.map(e=>key(e.near,e.direction))
   eq(new Set([...active,...history]).size,active.length+history.length)
   eq(f.rememberedEdges.filter((e,i)=>history[i]===focus),gold.rememberedEdgesAtFocus)
   for(const e of f.rememberedEdges)assert.deepEqual(Object.keys(e).sort(),e.kind==='door'?['direction','kind','near','state']:['direction','kind','near'])
   for(const c of f.remembered)assert.deepEqual(Object.keys(c).sort(),['surface','x','y'])
   for(const actor of f.actors)eq((await rpc(req('Select',{target:actor.handle}))).result,actor)
   frames.push(f)
  }
  fs.writeFileSync(out+'/'+trace.name+'.json',JSON.stringify(frames))
  for(const old of frames.slice(1)){
   const fork=await start('recover',{session:f.session,through:old.revision})
   assert.notEqual(fork.session,f.session)
   for(const k of ['rememberedEdges','remembered','travel','clock','revision'])eq(fork[k],old[k])
   eq(fork.edges.map(e=>e.state),old.edges.map(e=>e.state))
  }
  console.log('PASS',trace.name,frames.length)
 }
 for(const t of rules.traces.slice(0,12)){
  f=await start()
  for(const s of t.steps){
   const n=Number(s.op.slice(1))/5
   const path=loop(n)
   if(hero().x===6)path.reverse()
   const preview=await rpc(req('Preview',{path}))
   eq(preview.result.deltaSeconds,s.seconds-f.clock.elapsedSeconds)
   const raw=req('Walk',{path});await write(raw)
   eq([f.clock.elapsedSeconds,fraction(),f.revision,f.pending],[s.seconds,s.carry,s.writes,undefined])
   eq((await rpc(raw)).outcome,'retry')
   const rows=(await rpc({control:'export'})).records
   eq(rows.filter(a=>a[0]==='journal').flatMap(a=>JSON.parse(a[2]).due).map(d=>d.k),Array.from({length:s.due},(_,i)=>i+1))
  }
  console.log('PASS',t.name)
 }
 f=await start()
 for(const path of [loop(4097),[...loop(500),at(5)],[at(5),at(9)],[at(5),token()],[5,6,7,8,9].map(x=>at(x))]){
  eq((await rpc(req('Walk',{path}))).outcome,'rejected')
 }
 eq((await rpc(req('CloseRound'))).outcome,'rejected')
 eq((await view(f.session)).frame,f)
 await write(req('Walk',{path:[5,6,7,8].map(x=>at(x))}))
 const a=f.actors[1],talk=req('Talk',{target:a.handle,topic:a.topics[0].handle})
 const stale=req('Talk',{target:a.handle,topic:a.topics[0].handle})
 await write(talk);eq(f.clock.time,'08:10:00');eq(fraction(),'3/5')
 const answered=f
 await write(req('Walk',{path:[8,7,6].map(x=>at(x))}))
 eq(f.clock.time,'08:10:06')
 f=await start('load',{session:f.session})
 const retry=await rpc(talk)
 eq(retry.receipt,{revision:2,outcome:'committed',deltaSeconds:600});eq(retry.frame,f);eq(retry.facts,[])
 eq((await rpc(stale)).outcome,'rejected')
 eq((await rpc(JSON.stringify({...JSON.parse(talk),topic:token()}))).outcome,'rejected')
 const prefix=await start('recover',{session:f.session,through:1})
 eq(prefix.notebook,[]);eq(prefix.travel.carry,{p:'3',q:'5'})
 eq((await rpc(talk)).outcome,'rejected')
 fs.writeFileSync(out+'/exchange.json',JSON.stringify({answered,retry,prefix}))
 f=await start()
 const second=await start('load',{session:f.session},1)
 const winners=await Promise.all([rpc(req('Walk',{path:loop(4)})),rpc(req('Walk',{path:loop(4,second)},second),1)])
 eq(winners.map(x=>x.outcome).sort(),['committed','rejected'])
 f=await start('load',{session:f.session})
 eq(fraction(),'4/5');eq(f.revision,1)
 const last=loop(1)
 eq((await rpc(req('Preview',{path:last}))).result.deltaSeconds,6)
 await write(req('Walk',{path:last}));eq(f.clock.time,'08:00:06')
 console.log('PASS retry, recovery, invalid tails, concurrent heads, carry. Assertions',assertions)
}finally{await browser.close();server.close()}
