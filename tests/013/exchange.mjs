import {client} from './rpc.mjs'
import {browser,server,assert as a,fs,out} from './harness.mjs'
import {token,canon,digest} from '../../core013/codec.mjs'
const backup={control:'export'},bad={error:'unavailable'}
const install=(bytes,expectedRevision=0)=>({control:'install',bytes,expectedRevision,requestId:token()})
const snapshot=c=>c.page.evaluate(async()=>{
 const db=await new Promise(ok=>{const r=indexedDB.open('ww13-characters-v1');r.onsuccess=()=>ok(r.result)})
 const tx=db.transaction(['records','registry'])
 const rows=await Promise.all(['records','registry'].flatMap(k=>['getAllKeys','getAll'].map(m=>new Promise(ok=>{const q=tx.objectStore(k)[m]();q.onsuccess=()=>ok(q.result)}))))
 db.close()
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows))))).join(',')
})
try{
 const c=await client(),{rpc,req,view,load,move}=c
 const {session}=await rpc({control:'create'}),f=await view(session)
 for(const actor of f.actors)a.deepEqual((await rpc(req(f,'Select',{target:actor.handle}))).result,actor)
 const click=move(f),first=(await rpc(click)).frame
 const original=await rpc(backup),p=JSON.parse(original)
 a.equal(p.entries.length,4);a.equal(JSON.parse(p.rows[0][2]).state.domain.actors.length,4)
 a.doesNotMatch(original,/Copper Gauge|qa\.rules|sample\.pc/)
 const roots=p.entries.map(e=>e.ref),exp={control:'exportDefinitions',roots}
 const definitions=await rpc(exp)
 for(const root of roots){
  const changed=structuredClone(root);changed[2]='0'.repeat(64)
  a.deepEqual(await rpc({...exp,roots:[changed]}),bad)
 }
 a.deepEqual(await rpc({...exp,roots:[roots[0],roots[0]]}),bad)
 const xs=[]
 for(const x of [5,7]){
  const id=(await rpc({control:'recover',session,through:1})).session
  const g=await view(id);a.notEqual(g.actor,first.actor)
  a.equal((await rpc(click)).outcome,'rejected')
  const step=req(g,'Walk',{path:[6,x].map(col=>g.terrain.find(t=>t.x===col&&t.y===16).handle)})
  a.equal((await rpc(JSON.stringify({...JSON.parse(step),requestId:JSON.parse(click).requestId}))).outcome,'rejected')
  a.equal((await rpc(step)).outcome,'committed')
  const bytes=await rpc(backup),obj=JSON.parse(bytes)
  a.equal(obj.revision,2);a.equal(obj.campaign,p.campaign);a.equal(obj.session,id)
  xs.push({bytes,obj,step,id})
 }
 a.equal((await rpc(xs[0].step)).outcome,'rejected')
 a.notEqual(xs[0].obj.headDigest,xs[1].obj.headDigest)
 await load(session);a.equal(await rpc(backup),original)
 for(const {bytes,id,step} of xs){
  const clean=await client(),request=install(bytes)
  const r=await clean.rpc(request)
  a.deepEqual(r,{receipt:{revision:1,digest:await digest(bytes)}})
  await clean.page.evaluate(()=>restart())
  a.deepEqual(await clean.rpc(request),r)
  a.deepEqual(await clean.rpc(install(bytes,1)),r)
  await clean.load(id);a.equal(await clean.rpc(backup),bytes)
  a.equal((await clean.rpc(step)).outcome,'retry')
  const prior=await snapshot(clean)
  for(const invalid of [install(original,1),install(xs.find(x=>x.id!==id).bytes,1),install(bytes),{...request,bytes:definitions}])a.deepEqual(await clean.rpc(invalid),bad)
  a.equal(await snapshot(clean),prior)
  await clean.context.close()
 }
 const victim=await client(),rev={control:'registryView'}
 a.deepEqual(await victim.rpc(rev),{revision:0})
 const before=await snapshot(victim),attacks=[]
 const edit=fn=>{const o=structuredClone(p);fn(o);attacks.push(canon(o))}
 for(const k of Object.keys(p.pins))edit(o=>o.pins[k]='0'.repeat(64))
 for(let i=0;i<4;i++){
  edit(o=>o.entries[i].ref[2]='0'.repeat(64))
  edit(o=>o.entries[i].definition.source.selector='unlisted')
  edit(o=>o.entries.splice(i,1))
  edit(o=>o.rows[i][2]+=' ')
 }
 edit(o=>o.rows.at(-1)[2]=xs[1].obj.rows.at(-1)[2])
 edit(o=>o.entries.push(o.entries[0]));edit(o=>o.entries[0].via=[{}])
 edit(o=>o.rows.reverse());edit(o=>o.campaign='qa.a');edit(o=>o.revision++)
 edit(o=>o.headDigest='0'.repeat(64));edit(o=>o.session=token())
 attacks.push(' '+original,'['.repeat(99999),'"'+'x'.repeat(8388608)+'"','{"key":1,"key":2}')
 for(const bytes of attacks)a.deepEqual(await victim.rpc(install(bytes)),bad)
 a.equal(await snapshot(victim),before)
 const abort=await client(false,victim.context,true)
 a.deepEqual(await abort.rpc(install(original)),bad)
 a.equal(await snapshot(victim),before)
 const tab=await client(false,victim.context)
 const races=await Promise.all([victim.rpc(install(definitions)),tab.rpc(install(definitions))])
 a.equal(races.filter(x=>x.receipt?.revision===1).length,1)
 a.deepEqual(await victim.rpc(rev),{revision:1})
 a.equal((await tab.rpc(install(original,1))).receipt.revision,2)
 await victim.load(session);a.equal(await victim.rpc(exp),definitions)
 const fresh=await tab.load(session)
 a.equal((await tab.rpc(tab.req(fresh,'Walk',{path:[6,5].map(col=>fresh.terrain.find(t=>t.x===col&&t.y===16).handle)}))).outcome,'committed')
 a.deepEqual(await victim.rpc(backup),bad)
 fs.writeFileSync(out+'/branches.json',JSON.stringify(xs.map(x=>[x.id,x.obj.revision,x.obj.headDigest])))
 console.log('PASS clean transfers, sibling scope, retry, stale export, abort, race and',attacks.length,'atomic refusals')
}finally{await browser.close();server.close()}
