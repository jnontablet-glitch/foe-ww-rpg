// Exercise the same static directory Pages serves. No development server or source fallback.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {preview} from 'vite'
import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'

const root='dist/browser'
const build=JSON.parse(readFileSync(root+'/build.json'))
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(build.commit,sha)
assert.deepEqual(readdirSync(root).sort(),['_headers','build.json','entry.mjs','index.html','range.svg','terminal.css','terminal.mjs','transport.mjs','views.mjs'])
// 02 v0.3 worker and 04 v0.3 UI. Only the HTML shell gets a build stamp.
const pins=readFileSync('tests/player014/pages.sha256','utf8').trim().split('\n')
for(const line of pins){
 const [expected,name]=line.split('  ')
 const file=name==='index.html'?'player014/index.html':root+'/'+name
 assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),expected,name)
}
assert.equal(build.worker,build.assets['entry.mjs'])
const server=await preview({configFile:false,build:{outDir:root},preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+server.httpServer.address().port+'/'
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||await chrome.executablePath(),args:['--disable-dev-shm-usage']})
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(!r.ok())errors.push(r.url())})
 for(const [name,digest] of Object.entries(build.assets)){
  const response=await fetch(url+(name==='index.html'?'':name))
  assert.ok(response.ok,name)
  if(name.endsWith('.mjs'))assert.match(response.headers.get('content-type'),/javascript/)
  assert.equal(createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex'),digest,name)
 }
 await page.goto(url)
 const create=page.getByRole('button',{name:/Create character/})
 await create.waitFor({timeout:10000})
 assert.equal(page.url(),url)
 assert.equal(await page.locator('#build-id').textContent(),build.version+' · '+sha.slice(0,12))
 for(const [width,height] of [[1366,768],[320,568],[683,384]]){
  await page.setViewportSize({width,height})
  const box=await page.locator('#build-id').boundingBox()
  assert.ok(box&&box.x>=0&&box.x+box.width<=width&&box.y+box.height<=height,'visible build at '+width)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if(process.env.EVIDENCE_DIR)await page.screenshot({path:process.env.EVIDENCE_DIR+'/root-'+width+'.png'})
 }
 await create.click()
 await page.getByRole('button',{name:'Begin character'}).waitFor({timeout:5000})
 assert.ok(page.workers().some(w=>w.url()===url+'entry.mjs'))
 assert.deepEqual(errors,[])
 console.log('PASS root, approved asset pins, module MIME, build stamp, worker and creation',sha)
}finally{
 await browser?.close()
 await server.close()
}
