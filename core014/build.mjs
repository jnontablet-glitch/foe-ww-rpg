import {build} from 'esbuild'
import {mkdirSync,writeFileSync as write,readFileSync as read} from 'node:fs'
import {compileRelease} from '../content/014/compile.mjs'
import {canon,digest} from '../core013/codec.mjs'
import {staticOptions} from '../packages/characters014/draft.mjs'
const out=process.argv[2]
mkdirSync(out)
const rules=await compileRelease()
const roster=JSON.parse(read('content/015/mountainhoof-test.json'))
if(await digest(canon(roster.actors))!==roster.edition||roster.release!==rules.id||roster.actors.length!==8||new Set(roster.actors.map(a=>a.cell)).size!==8||new Set(roster.actors.map(a=>a.slot)).size!==8)throw Error('Invalid test roster')
for(const npc of roster.actors){
 if(npc.name!==npc.sheet.name||!npc.ref||npc.guard!==(npc.cell===rules.site.resident.cell))throw Error('Roster mismatch')
}
const R={...rules,site:{...rules.site,name:'Mountainhoof · Test area',edition:roster.edition,testActors:roster.actors}}
const config={bundle:true,format:'esm',target:'es2023',legalComments:'none'}
const data=canon(R)
const expected=await digest(data)
await build({...config,stdin:{contents:`import {install} from './core014/worker.mjs'
import {digest,canon,check} from './core013/codec.mjs'
const r=JSON.parse(${JSON.stringify(data)})
check(await digest(canon(r))==='${expected}')
install(r)`,resolveDir:process.cwd()},outfile:out+'/entry.mjs'})
await build({...config,banner:{js:'const mediaBank='+read('content/media/manifest.json','utf8')+';const releaseTable='+JSON.stringify(staticOptions(R))+';'},entryPoints:['player014/transport.mjs'],outfile:out+'/transport.mjs'})
write(out+'/index.html','<!doctype html><meta charset="utf-8"><title>Private B1 worker test</title>')
console.log(R.id,expected,await digest(read(out+'/entry.mjs')))
