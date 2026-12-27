// Local review site only. The frozen C worker supplies movement, storage and sight.
// This bridge adds the approved discriminator and maps version strings for UI testing.
// Never include this script, staging entry or review site in a production build.
import {build} from 'esbuild'
import {readFileSync,writeFileSync,cpSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const out=resolve(process.argv[2])
mkdirSync(out)
cpSync('player013',out,{recursive:true})
cpSync('sandbox012/frozen/ww12.locale.1.json',out+'/locale.json')
await build({entryPoints:['core012c/worker.mjs'],outfile:out+'/worker.mjs',bundle:true,format:'esm',target:'es2023'})
writeFileSync(out+'/entry.mjs',`import {start} from './worker.mjs'
start(${readFileSync('docs/012-c/pins.json','utf8')})
const dispatch=self.onmessage
self.onmessage=({data,ports})=>{
 if(typeof data!=='string')return dispatch({data,ports})
 const q=JSON.parse(data)
 if(q.version!=='ww13.wire.1')throw Error('wire')
 q.version='ww12.wire.2'
 const transfer=new MessageChannel()
 transfer.port1.onmessage=({data:r})=>{
  if(r.version==='ww12.wire.2')r.version='ww13.wire.1'
  for(const a of r.frame?.actors??[])a.inspection={audience:a.controlled?'self':'observed'}
  ports[0].postMessage(r)
  ports[0].close();transfer.port1.close()
 }
 return dispatch({data:JSON.stringify(q),ports:[transfer.port2]})
}`)
writeFileSync(out+'/TEST-ONLY','C worker + test projection. No 013 runtime.')
