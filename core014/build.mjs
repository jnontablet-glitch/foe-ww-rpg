import {build} from 'esbuild'
import {mkdirSync,writeFileSync as write,readFileSync as read} from 'node:fs'
import {compileRelease} from '../content/014/compile.mjs'
import {canon,digest} from '../core013/codec.mjs'
const out=process.argv[2]
mkdirSync(out)
const R=await compileRelease()
const config={bundle:true,format:'esm',target:'es2023',legalComments:'none'}
const data=canon(R)
const expected=await digest(data)
await build({...config,stdin:{contents:`import {install} from './core014/worker.mjs'
import {digest,canon,check} from './core013/codec.mjs'
const r=JSON.parse(${JSON.stringify(data)})
check(await digest(canon(r))==='${expected}')
install(r)`,resolveDir:process.cwd()},outfile:out+'/entry.mjs'})
await build({...config,entryPoints:['player014/transport.mjs'],outfile:out+'/transport.mjs'})
write(out+'/index.html','<!doctype html><meta charset="utf-8"><title>Private B1 worker test</title>')
console.log(R.id,expected,await digest(read(out+'/entry.mjs')))
