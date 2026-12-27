import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import {resolve} from 'node:path'
import {check,canon,digest} from './codec.mjs'
const out=resolve(process.argv[2])
run('python3',['content/013/compile.py','--check'])
run('sha256sum',['--quiet','-c','core013/ui.sha256'])
run('python3',['core012c/package.py',out+'-legacy'])
check(await digest(read(out+'-legacy/player.zip'))==='e14026141d545b121354634e2abfd1843dd7f1317fa97adb87d91295dfb6558a')
mkdirSync(out)
cpSync(out+'-legacy/extracted',out+'/c',{recursive:true})
cpSync(out+'/c/locale.json',out+'/locale.json')
for(const f of ['player.mjs','terminal.css','index.html','settlement.mjs','settlement.css'])cpSync('player013/'+f,out+'/'+f)
await build({entryPoints:['core013/worker.mjs'],outfile:out+'/worker.mjs',bundle:true,format:'esm',target:'es2023',legalComments:'none'})
write(out+'/entry.mjs',"import {start} from './worker.mjs'\nstart("+canon(JSON.parse(read('content/013/map.json')))+")\n")
