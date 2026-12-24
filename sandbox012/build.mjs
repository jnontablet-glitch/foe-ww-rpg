import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {check,canon,digest} from './codec.mjs'
import {loadLocale} from './world.mjs'
process.chdir(import.meta.dirname)
execFileSync('sha256sum',['--quiet','-c','SOURCES.sha256'],{cwd:'frozen'})
const template=read('frozen/ww12.save.1.pins.json')
check(await digest(template)==='e980d09ed49bbc3f82296dce1378e5e17c88b5d123571547b05a281baa9ae66f')
const pins=JSON.parse(template)
check(await digest(read('frozen/BINDING.md'))===pins.bindingSpec)
const locale=read('frozen/ww12.locale.1.json')
await loadLocale(locale)
mkdirSync('dist',{recursive:true})
write('dist/locale.json',locale)
for(const name of ['worker','reducer','engine']){
 await build({absWorkingDir:import.meta.dirname,entryPoints:[name+'.mjs'],outfile:'dist/'+name+'.mjs',bundle:true,format:'esm',target:'es2023',legalComments:'none'})
}
const sha=f=>digest(read(f))
pins.loadable=true
delete pins.requiredAtRelease
pins.engineDigest=await sha('dist/worker.mjs')
pins.reducerDigest=await sha('dist/reducer.mjs')
pins.rngFormatDigest=await sha('rng.json')
write('dist/pins.json',canon(pins))
write('dist/entry.mjs',"import {start} from './worker.mjs'\nstart("+canon(pins)+")\n")
for(const f of ['rng.json','index.html','client.mjs'])copyFileSync(f,'dist/'+f)
console.log(canon(pins))
