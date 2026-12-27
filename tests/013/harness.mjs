// Adapted from the B2 developer rerun of 06's circuit checks. Real module worker.
import fs from 'node:fs'
import path from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright'
const site=path.resolve(process.argv[2]),out=path.resolve(process.argv[3])
fs.mkdirSync(out,{recursive:true})
const server=createServer((q,r)=>{let u=new URL(q.url,'http://localhost').pathname.replace(/^\/private\/review\//,'/');if(u==='/')u='/index.html';const f=path.resolve(site,'.'+u);if(!f.startsWith(site+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();r.setHeader('content-type',f.endsWith('.mjs')||f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/html');r.end(fs.readFileSync(f))})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port+'/private/review/'
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:['--disable-dev-shm-usage']})
const results=[],errors=[];let assertions=0
const eq=(a,b,m)=>{assertions++;assert.deepEqual(a,b,m)}
const ok=(v,m)=>{assertions++;assert(v,m)}
async function test(name,fn){try{let detail=await fn();results.push({name,status:'PASS',detail});console.log('PASS',name)}catch(e){results.push({name,status:'FAIL',detail:e.stack});console.log('FAIL',name,e.message)}}
const btn=(p,n)=>p.getByRole('button',{name:n,exact:true})
const click=(p,s)=>p.locator(s).first().click()
const shot=(p,n)=>p.screenshot({path:out+'/'+n+'.png'})
const frame=p=>p.evaluate(()=>window.qaReplies.filter(r=>r?.frame).at(-1)?.frame)
const packets=p=>p.evaluate(()=>window.qaPackets)
const ops=async p=>(await packets(p)).filter(x=>typeof x==='string').map(JSON.parse)
const writeOps=new Set(['Walk','Open','Talk','ConfirmRemaining','CancelRemaining'])
const writes=async p=>(await ops(p)).filter(x=>writeOps.has(x.op))
const state=async p=>{const f=await frame(p);return [f.revision,f.clock.elapsedSeconds,f.travel.carry,f.primary,f.notebook.length,f.pending?.feetRequested??null]}
const expectPos=async(p,x,y)=>{await p.waitForFunction(v=>document.querySelector('.me')?.title.endsWith('at '+v),x+', '+y);const f=await frame(p),q=f.terrain.find(t=>t.handle===f.actors.find(a=>a.controlled).cell);eq([q.x,q.y],[x,y],'actual projected player')}
async function ready(p){await p.waitForFunction(()=>!document.querySelector('main').hidden&&document.querySelector('.me'))}
async function newPage(viewport={width:1280,height:768}){const context=await browser.newContext({viewport}),p=await context.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{
 window.qaPackets=[];window.qaReplies=[];
 const old=Worker.prototype.postMessage;Worker.prototype.postMessage=function(data,...rest){window.qaPackets.push(structuredClone(data));return old.call(this,data,...rest)}
 const mc=window.MessageChannel;window.MessageChannel=class extends mc{constructor(){super();this.port1.addEventListener('message',e=>window.qaReplies.push(structuredClone(e.data)))}}
});await p.goto(url);return {context,p}}
async function create(p){await btn(p,'New campaign').click();await ready(p);await expectPos(p,5,16)}
const pick=(p,name)=>p.locator('#targets button').filter({hasText:name}).first()
const cell=(p,x,y)=>p.locator('#layer button[title$=" at '+x+', '+y+'"]').first()
export {fs,assert,site,out,server,url,browser,results,errors,eq,ok,test,btn,click,shot,frame,packets,ops,writes,state,expectPos,ready,newPage,create,pick,cell,assertions}
