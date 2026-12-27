import {browser,url,assert} from './harness.mjs'
import {build} from 'esbuild'
import {token,wire} from '../../core013/codec.mjs'
export async function client(privateProof=false,ctx,abort=false){
 const context=ctx??await browser.newContext(),page=await context.newPage()
 await page.goto(url)
 if(privateProof){
  const file=await build({entryPoints:['tests/013/fixture.mjs'],bundle:true,write:false,format:'esm'})
  await page.route('**/proof.mjs',r=>r.fulfill({contentType:'text/javascript',body:file.outputFiles[0].text}))
 }
 if(abort)await page.route('**/abort.mjs',r=>r.fulfill({contentType:'text/javascript',body:`import './entry.mjs'
 const add=IDBObjectStore.prototype.add
 IDBObjectStore.prototype.add=function(v,k){const q=add.call(this,v,k);if(k[0]==='install')q.onsuccess=()=>this.transaction.abort();return q}`}))
 await page.evaluate(file=>{
  window.restart=()=>{window.w?.terminate();window.w=new Worker('./'+file+'.mjs',{type:'module'})};restart()
  window.call=data=>new Promise((ok,no)=>{
   const {port1,port2}=new MessageChannel(),timeout=setTimeout(()=>no(Error('timeout')),30000)
   if(data.bytes)data.bytes=new TextEncoder().encode(data.bytes)
   port1.onmessage=({data:d})=>{clearTimeout(timeout);port1.close();ok(d.bytes?new TextDecoder().decode(d.bytes):d)}
   w.postMessage(data,[port2])
  })
 },privateProof?'proof':abort?'abort':'entry')
 const rpc=x=>page.evaluate(x=>call(x),x)
 const view=async session=>(await rpc(JSON.stringify({op:'View',version:wire,session}))).frame
 const load=async session=>{assert.equal((await rpc({control:'load',session})).session,session);return view(session)}
 const req=(f,op,data)=>JSON.stringify({version:wire,session:f.session,actor:f.actor,expectedRevision:f.revision,op,...(op==='Select'?{}:{requestId:token()}),...data})
 const move=(f,x=6)=>req(f,'Walk',{path:[5,x].map(col=>f.terrain.find(t=>t.x===col&&t.y===16).handle)})
 return {context,page,rpc,view,load,req,move}
}
