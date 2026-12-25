import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {resolve} from 'node:path'
import {check,canon,digest} from './codec.mjs'
import pins from '../docs/012-c/pins.json' with {type:'json'}
const out=resolve(process.argv[2])
process.chdir(resolve(import.meta.dirname,'..'))
const verify=(cwd,file)=>run('sha256sum',['--quiet','-c',resolve(file)],{cwd})
verify('.','core012c/ui.sha256')
for(const [key,path] of Object.entries({profile:'docs/012-c/profile.json',contract:'docs/012-c/WWTRPG-012-C-TECH-Contract-v0.1.md',rng:'sandbox012/rng.json',locale:'sandbox012/frozen/ww12.locale.1.json'}))check(await digest(read(path))===pins[key])
check(await digest(read('docs/012-c/pins.json'))==='7aa272c77b6607183a22dee4b5d69251bcc99525ec27dbeae3512cd6bacf4791')
run('node',['sandbox012/build.mjs'])
run('node',['apps/dispatch/build.mjs'])
verify('sandbox012/dist','integration012/worker.sha256')
verify('dist/dispatch','integration012/legacy.sha256')
mkdirSync(out)
for(const line of read('core012c/ui.sha256','utf8').trim().split('\n')){
 const f=line.split('  ')[1]
 cpSync(f,out+'/'+f.split('/').pop())
}
for(const f of ['entry.mjs','worker.mjs','locale.json','player.mjs','terminal.css','index.html']){
 cpSync((['player.mjs','terminal.css','index.html'].includes(f)?'player012/':'sandbox012/dist/')+f,out+'/b2/'+f)
}
for(const base of [out,out+'/b2'])cpSync('dist/dispatch',base+'/last-dispatch',{recursive:true})
verify(out+'/b2','core012c/b2.sha256')
verify(out+'/last-dispatch','integration012/legacy.sha256')
cpSync(out+'/b2/locale.json',out+'/locale.json')
await build({entryPoints:['core012c/worker.mjs'],outfile:out+'/worker.mjs',bundle:true,format:'esm',target:'es2023',legalComments:'none'})
write(out+'/entry.mjs',"import {start} from './worker.mjs'\nstart("+canon(pins)+")\n")
