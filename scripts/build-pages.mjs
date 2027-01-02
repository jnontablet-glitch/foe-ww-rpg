// Pages publishes one isolated player. The historical Vite entry and editor are separate.
import {execFileSync,spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,renameSync,rmSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const version='WWTRPG-015-B · v0.2'
const git=spawnSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'})
const head=git.status===0?git.stdout.trim():null
const commit=process.env.CF_PAGES_COMMIT_SHA || head
assert.match(commit??'',/^[0-9a-f]{40}$/,'Build from a Git checkout or supply the full CF_PAGES_COMMIT_SHA')
if(head)assert.equal(commit,head,'Cloudflare commit differs from the checkout')
const output='dist/browser'
mkdirSync('dist',{recursive:true})
const stage=mkdtempSync('dist/.pages-')
try{
 const site=join(stage,'player')
 const result=execFileSync(process.execPath,['core014/player.mjs',site],{encoding:'utf8'})
 const [release,data,worker]=result.trim().split(/\s+/)
 for(const value of [release,data,worker])assert.match(value,/^[0-9a-f]{64}$/)
 const files=readdirSync(site).sort()
 assert.deepEqual(files,['entry.mjs','index.html','range.svg','terminal.css','terminal.mjs','transport.mjs','views.mjs'])
 const digest=name=>createHash('sha256').update(readFileSync(join(site,name))).digest('hex')
 assert.equal(digest('entry.mjs'),worker)
 const index=join(site,'index.html')
 const html=readFileSync(index,'utf8')
 assert.ok(html.includes('src="./terminal.mjs"')&&html.includes('</strong>'))
 const label=version+' · '+commit.slice(0,12)
 const stamp='<small id="build-id">'+label+'</small>'
 const style='<style>#build-id{display:block;font:12px/1.4 monospace;letter-spacing:0;color:var(--muted);white-space:nowrap}@media(max-width:410px){header{flex-wrap:wrap;gap:.1rem}#signal{font-size:11px}}@media(max-height:390px){body:has(.hero){grid-template-rows:auto 1fr}body:has(.hero) header{display:flex;padding-block:2px}}</style>'
 writeFileSync(index,html.replace('</head>',style+'</head>').replace('</strong>',stamp+'</strong>'))
 const media=JSON.parse(readFileSync('content/media/manifest.json'))
 mkdirSync(join(site,'media'))
 for(const entry of [...Object.values(media.ui).flat(),...media.tracks]){
  const name='media/'+entry.path
  assert.match(entry.path,/^[a-f0-9]{64}\.(wav|ogg)$/)
  copyFileSync(join('content',name),join(site,name))
  assert.equal(digest(name),entry.hash)
  files.push(name)
 }
 copyFileSync('content/media/manifest.json',join(site,'media/manifest.json'))
 files.push('media/manifest.json')
 const assets=Object.fromEntries(files.map(name=>[name,digest(name)]))
 writeFileSync(join(site,'build.json'),JSON.stringify({version,commit,release,data,worker,assets},null,2)+'\n')
 // Stable module URLs must revalidate when switching checkpoint.
 writeFileSync(join(site,'_headers'),'/*\n  Cache-Control: no-cache, must-revalidate\n'+
  files.filter(name=>name.endsWith('.mjs')).map(name=>'/'+name+'\n  Content-Type: text/javascript; charset=utf-8\n').join(''))
 rmSync(output,{recursive:true,force:true})
 renameSync(site,output)
 console.log(label,commit,output)
}finally{rmSync(stage,{recursive:true,force:true})}
