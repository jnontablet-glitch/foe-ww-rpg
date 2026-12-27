// Supplemental test only. Run from the clean clone after copying to integration012.
// Intercept only the worker bootstrap in this Chromium test context.
import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=process.argv[2]
const server=createServer((req,res)=>{
 const name=req.url.slice(1)||'index.html'
 if(!['index.html','player.mjs','terminal.css','settlement.mjs','settlement.css','locale.json','entry.mjs','worker.mjs'].includes(name))return res.writeHead(404).end()
 res.writeHead(200,{'content-type':name.endsWith('mjs')?'text/javascript':name.endsWith('html')?'text/html':name.endsWith('css')?'text/css':'application/json'})
 res.end(readFileSync(root+'/'+name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(8000)
 await p.route('**/entry.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
 const put=IDBObjectStore.prototype.put
 let armed=true
 IDBObjectStore.prototype.put=function(v,k){
   const r=put.call(this,v,k)
   if(armed&&k[1]==='head'&&JSON.parse(v).generation===1){armed=false;this.transaction.abort()}
   return r
 }
 ${readFileSync(root+'/entry.mjs','utf8')}`}))
 await p.goto('http://127.0.0.1:'+server.address().port+'/')
 await p.getByRole('button',{name:'New campaign'}).click()
 await p.click('.person')
 await p.getByRole('button',{name:'Preview approach'}).click()
 await p.getByRole('button',{name:/Walk 15/}).click()
 await p.locator('#retry').waitFor()
 assert.match(await p.innerText('#log'),/Save failed/)
 assert.match(await p.innerText('.pace'),/0\/1/)
 assert.match(await p.locator('.me').getAttribute('title'),/at 5, 16/)
 await p.click('#retry')
 await p.locator('.me[title$="at 8, 16"]').waitFor()
 assert.match(await p.innerText('.pace'),/3\/5/)
 assert.match(await p.innerText('time'),/08:00/)
 await p.reload()
 await p.getByRole('button',{name:'Resume campaign'}).click()
 await p.locator('.me[title$="at 8, 16"]').waitFor()
 assert.match(await p.innerText('.pace'),/3\/5/)
 console.log('PASS real IndexedDB head abort, visible failure, intact pre-write state, exact retry, reload, one 15 ft charge')
}finally{await browser.close();server.close()}
