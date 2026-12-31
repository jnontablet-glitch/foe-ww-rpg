// Build the private worker first; publish only the five reviewed player assets with it.
import {execFileSync} from 'node:child_process'
import {copyFileSync} from 'node:fs'
import {join} from 'node:path'
const out=process.argv[2]
execFileSync(process.execPath,['core014/build.mjs',out],{stdio:'inherit'})
for(const file of ['index.html','terminal.css','terminal.mjs','views.mjs','range.svg'])
 copyFileSync(join('player014',file),join(out,file))
