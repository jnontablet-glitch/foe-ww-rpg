import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
const repo=path.resolve(process.argv[2]),authority=path.resolve(process.argv[3]),out=path.resolve(process.argv[4]);
fs.mkdirSync(out,{recursive:true});
const require=createRequire(path.join(repo,'package.json')), {chromium}=require('playwright'),binary=require('@sparticuz/chromium');
const E=await import(pathToFileURL(path.join(repo,'packages/local/engine.ts')));
const oracle=JSON.parse(fs.readFileSync(path.join(authority,'oracle.json'))),cat=JSON.parse(fs.readFileSync(path.join(repo,'content/modules/last-dispatch/catalog.json')));
const server=createServer((req,res)=>{let name=new URL(req.url,'http://localhost').pathname.slice(1);let root=name.startsWith('dispatch/')?'dispatch':name.startsWith('b1/')?'b1':'browser';if(root!=='browser')name=name.slice(root.length+1);else if(/^assets\/[\w.-]+$/.test(name)&&fs.existsSync(path.join(repo,'dist/b1',name)))root='b1';if(!name)name='index.html';if(!/^(?:index\.html|editor\.html|assets\/[\w.-]+)$/.test(name))return res.writeHead(404).end();try{res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(path.join(repo,'dist',root,name)))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const R={cases:[],errors:[],traces:{}};let browser;
const check=async(id,fn)=>{try{const detail=await fn();R.cases.push({id,status:'PASS',detail});console.log('PASS',id)}catch(e){R.cases.push({id,status:'FAIL',detail:e.stack});console.log('FAIL',id,e.message)}};
const text=(p,id)=>p.locator('#'+id).innerText();
const wait=(p,id,value)=>p.locator('#'+id).filter({hasText:value}).waitFor({timeout:6000});
const click=(p,id)=>p.locator('#'+id).click();
const idle=async p=>p.waitForFunction(()=>document.getElementById('game')?.getAttribute('aria-busy')!=='true');
async function page(ctx,which='/dispatch/'){
 const p=await ctx.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>R.errors.push(e.message));p.on('dialog',d=>d.accept());
 // Read-only capture of actual worker requests. Only explicit fault cases mutate a request.
 await p.addInitScript(()=>{const orig=Worker.prototype.postMessage;window.qaPackets=[];Worker.prototype.postMessage=function(m,...a){if(window.qaFault==='stale'&&m.body?.op==='act'){m.body.intent.revision--;window.qaFault=null}window.qaPackets.push(structuredClone(m));return orig.call(this,m,...a)}});
 await p.goto(base+which);return p
}
async function exportLive(p){await idle(p);await click(p,'files');const [d]=await Promise.all([p.waitForEvent('download'),click(p,'export')]);await idle(p);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
async function load(p,previous=false,id){await idle(p);await click(p,'files');if(id)await p.fill('#key',id);await click(p,previous?'previous':'reload');await idle(p)}
async function upload(p,data){await idle(p);await click(p,'files');const [c]=await Promise.all([p.waitForEvent('filechooser'),click(p,'import')]);await c.setFiles({name:'save.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await idle(p)}
async function dump(p,name='west-local-1'){return p.evaluate(async name=>{const q=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});const db=await q(indexedDB.open(name)),names=[...db.objectStoreNames],tx=db.transaction(names);const entries=await Promise.all(names.map(async k=>{const s=tx.objectStore(k),[keys,rows]=await Promise.all([q(s.getAllKeys()),q(s.getAll())]);return [k,Object.fromEntries(keys.map((key,i)=>[key,rows[i]]))]}));db.close();return Object.fromEntries(entries)},name)}
async function legacySetup(ctx){const p=await page(ctx,'/');await wait(p,'notice','Brass Key');await click(p,'save');await wait(p,'head','Saved');await click(p,'west');await wait(p,'actor','Flint');await click(p,'save');await wait(p,'head','Saved');const e=await page(ctx,'/editor.html');await wait(e,'notice','New draft');await e.fill('#notes','06 B2 independent isolation');await click(e,'save');await wait(e,'notice','Draft saved');const d=await dump(e,'west-006-b');assert.equal(Object.keys(d.heads).length,2);assert.equal(Object.keys(d.drafts).length,1);return d}
async function start(p,k,keys){if(keys){await p.keyboard.press('Tab');await p.keyboard.press('Tab');await p.keyboard.press('Tab');await p.keyboard.press(k==='exact'?'End':'Home');await p.keyboard.press('Tab');await p.keyboard.press('Enter')}else{await p.selectOption('#variant',k);await click(p,'start')}await wait(p,'head','R0 · Saved');await idle(p)}
async function save(p,n,keys=false){if(keys)await p.keyboard.press('s');else await click(p,'save');await wait(p,'head','R'+n+' · Saved');await idle(p)}
async function act(p,k,n,keys){
 if(!(await p.locator('#menu').isVisible()) && ['a','o','c','d'].includes(k)){
   if(keys)await p.keyboard.press(k==='o'?'o':'p')
   else await click(p,k==='o'?'door':'clerk')
 }
 if(keys)await p.keyboard.press(k);else await click(p,'act');await wait(p,'head','R'+n+' ·');await idle(p)}
async function select(p,from,to,keys){if(keys){for(let i=0;i<Math.abs(to-from);i++)await p.keyboard.press(to>from?'ArrowRight':'ArrowLeft')}else await p.locator('#map button').nth(to).click();await wait(p,'selected','X'+to+' ·')}
async function row(p,n,k){const d=await exportLive(p),s=d.snapshot,expected=oracle.paths[k][n];for(const [field,value] of Object.entries(expected))if(field!=='label')assert.deepEqual(s[field],value,expected.label+' '+field);
 const restored=await E.restore(d,cat),v=E.project(restored);assert.deepEqual(E.snapshot(restored),d);
 assert.equal(await text(p,'clock'),s.elapsedSeconds+' s');assert.equal(await text(p,'round'),String(s.roundOrdinal));assert.equal(await text(p,'caps'),s.leaderCaps+' caps');assert.equal(await text(p,'primary'),s.primaryRemaining+' / 1 free');assert.equal(await text(p,'distance'),s.distanceUsedFt+' ft this round');assert.match(await text(p,'zone'),RegExp('X'+s.x+'$'));assert.equal((await text(p,'contract')).toLowerCase(),s.contract);assert.equal(await text(p,'policy'),s.boundPrimary?'Annex · dungeon':'Unbound');
 const body=await p.locator('#game').innerText();assert.doesNotMatch(body,/relay:|dp6|eligibilityChecks|issuerCaps|parcel-[ab]|[a-f0-9]{8}-[a-f0-9]{4}-/i);
 if(s.x!==12)assert.doesNotMatch(await text(p,'scene'),/Plain cord/);
 const geom=await p.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,bottom:document.querySelector('#act').getBoundingClientRect().bottom,height:innerHeight,buttons:[...document.querySelectorAll('#map button')].map(b=>!b.disabled)}));assert(geom.width<=geom.viewport);assert(geom.bottom<=geom.height);
 const allowed=new Set([v.x,...v.actions.filter(a=>a.verb==='walk').map(a=>a.path.at(-1))]);assert.deepEqual(geom.buttons,Array.from({length:13},(_,i)=>allowed.has(i)));return d
}
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--disable-dev-shm-usage']});R.browser=browser.version();
 for(const k of ['standard','exact'])for(const keys of [false,true])await check(k+'-'+(keys?'keyboard':'pointer')+'-10-states',async()=>{
  const ctx=await browser.newContext({viewport:keys?{width:1280,height:768}:{width:1360,height:960}});try{
   const legacy=!keys?await legacySetup(ctx):null,p=await page(ctx);await start(p,k,keys);
   const raw=fs.readFileSync(path.join(repo,'content/modules/last-dispatch',k+'.json'),'utf8')
   const objective=p.locator('#objective')
   assert.equal(await objective.innerText(),JSON.parse(raw).quest.request)
   assert(await objective.isVisible())
   assert(await objective.evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().bottom<=innerHeight))
   await p.screenshot({path:path.join(out,k+'-'+keys+'-request.png')})
   const states=[];states.push(await row(p,0,k));const initial=states[0];assert.equal(initial.origin.bytes,raw);assert.equal(initial.origin.pin,cat[k]);
   if(keys)await p.keyboard.press('p');else {await click(p,'clerk');await p.locator('#scene button').click()};await wait(p,'notice','Carbon Copy');assert.deepEqual(await exportLive(p),initial);
   assert(await p.locator('#map button').nth(1).isDisabled());
   await act(p,'a',1,keys);states.push(await row(p,1,k));
   await select(p,0,6,keys);if(keys)await p.keyboard.press('i');else await click(p,'inspect');await wait(p,'notice','Inspected');await wait(p,'selected','X6 ·');assert.deepEqual(await exportLive(p),states[1]);
   // Inspection/export leaves focus outside the map. Use the advertised W shortcut.
   await act(p,'w',2,keys);states.push(await row(p,2,k));await save(p,2,keys);await load(p);await wait(p,'head','R2 · Saved');assert.deepEqual(await exportLive(p),states[2]);
   await act(p,'o',3,keys);states.push(await row(p,3,k));await select(p,6,12,keys);await act(p,'Enter',4,keys);states.push(await row(p,4,k));
   if(keys)await p.keyboard.press('2');else {await click(p,'shelf');await p.locator('#scene button').nth(1).click()};assert(await p.locator('#act').isDisabled());assert.deepEqual(await exportLive(p),states[4]);
   if(keys)await p.keyboard.press('1');else await p.locator('#scene button').nth(0).click();assert(!(await p.locator('#act').isDisabled()));await p.screenshot({path:path.join(out,k+'-'+keys+'-annex.png')});
   await act(p,'t',5,keys);states.push(await row(p,5,k));await select(p,12,6,keys);await act(p,'Enter',6,keys);states.push(await row(p,6,k));await select(p,6,0,keys);await act(p,'Enter',7,keys);states.push(await row(p,7,k));await save(p,7,keys);await load(p);await wait(p,'head','R7 · Saved');assert.deepEqual(await exportLive(p),states[7]);await p.screenshot({path:path.join(out,k+'-'+keys+'-before-close.png')});
   await act(p,'c',8,keys);states.push(await row(p,8,k));await save(p,8,keys);await act(p,'d',9,keys);states.push(await row(p,9,k));await save(p,9,keys);await wait(p,'receipt','20 caps');await p.screenshot({path:path.join(out,k+'-'+keys+'-paid.png')});
   const id=initial.origin.ids.campaign,pair=async()=> (await dump(p)).campaigns[id],before=await pair();assert.deepEqual(before.current,states[9]);assert.deepEqual(before.previous,states[8]);
   await load(p,true);await wait(p,'head','R8 · Recovery pending');assert.deepEqual(await exportLive(p),states[8]);
   if(!keys){await save(p,8);const promoted=await pair();assert.deepEqual(promoted.current,states[8]);assert.equal(promoted.previous,null);await load(p,true);await wait(p,'filemsg','unavailable');await click(p,'back');assert.deepEqual(await exportLive(p),states[8]);}
   await act(p,'d',9,keys);await save(p,9,keys);const after=await pair();assert.deepEqual(after.previous,states[8]);assert.equal(after.current.snapshot.paidCaps,20);assert.equal(after.current.snapshot.claimCount,1);
   await click(p,'retry');await wait(p,'notice','Already applied');assert.deepEqual(await exportLive(p),after.current);
   const isolated=await browser.newContext({viewport:keys?{width:1280,height:768}:{width:1360,height:960}});try{const q=await page(isolated);await upload(q,states[7]);await wait(q,'head','R7 · Saved');assert.deepEqual(await exportLive(q),states[7]);await act(q,'c',8,false);await act(q,'d',9,false);const completed=await exportLive(q);assert.deepEqual(completed.snapshot,states[9].snapshot);await upload(q,states[7]);await wait(q,'filemsg','already exists');await click(q,'back');assert.deepEqual(await exportLive(q),completed);const bad=structuredClone(states[7]);bad.snapshot.paidCaps=100;await upload(q,bad);await wait(q,'filemsg','rejected');await click(q,'back');assert.deepEqual(await exportLive(q),completed)}finally{await isolated.close()}
   if(legacy)assert.deepEqual(await dump(p,'west-006-b'),legacy);
   R.traces[k+'-'+keys]=states;return {waypoints:states.length,final:states[9].snapshot,commandSequence:states[9].commands.map(c=>[c.revision,c.action.verb,c.action.path??null]),promotion:keys?'action-first':'immediate'};
  }finally{await ctx.close()}
 });
 await check('mouse-keyboard-normalized-parity',()=>{for(const k of ['standard','exact']){const [a,b]=[R.traces[k+'-false'],R.traces[k+'-true']];const normal=trace=>trace.map(({snapshot:s,origin})=>{const c=structuredClone(s), word=Number((1664525n*BigInt(origin.seed)+1013904223n)%4294967296n),q=c.events.find(e=>e.kind==='quiet');assert.equal(c.word,c.revision>=8?word:origin.seed);if(q){assert.equal(q.face,Number(BigInt(word)*12n/4294967296n)+1);assert.equal(q.eligibilityChecks,Number(q.face===1));assert.equal(q.spawned,0);delete q.face;delete q.eligibilityChecks}delete c.word;return c});assert.deepEqual(normal(a),normal(b));assert.deepEqual(a[9].commands.map(c=>[c.revision,c.action.verb,c.action.path??null]),b[9].commands.map(c=>[c.revision,c.action.verb,c.action.path??null]))}});
 await check('intermediate-stale-double-dispatch-and-competing-saves',async()=>{const ctx=await browser.newContext();try{const p=await page(ctx);await start(p,'standard',false);await click(p,'clerk');await p.locator('#act').dblclick();await wait(p,'head','R1 ·');await idle(p);const first=await exportLive(p);assert.equal(first.commands.length,1);
 await select(p,0,3,false);await p.evaluate(()=>window.qaFault='stale');await click(p,'act');await wait(p,'notice','Stale revision');assert.deepEqual(await exportLive(p),first);await wait(p,'selected','X3');
 await act(p,'',2,false);await save(p,2);const mid=await exportLive(p);assert.equal(mid.snapshot.x,3);assert.equal(mid.snapshot.elapsedSeconds,600);assert.deepEqual(mid.commands[1].action.path,[1,2,3]);await p.reload();await load(p,false,mid.origin.ids.campaign);await wait(p,'head','R2 · Saved');assert.deepEqual(await exportLive(p),mid);
 const q=await page(ctx);await load(q,false,mid.origin.ids.campaign);await wait(q,'head','R2 · Saved');await select(p,3,6,false);await act(p,'',3,false);await save(p,3);const committed=(await dump(p)).campaigns[mid.origin.ids.campaign];await select(q,3,4,false);await act(q,'',3,false);await click(q,'save');await wait(q,'notice','Save conflict');const losing=await exportLive(q);assert.equal(losing.snapshot.x,4);assert.deepEqual((await dump(q)).campaigns[mid.origin.ids.campaign],committed);await load(q,false,mid.origin.ids.campaign);await wait(q,'zone','X6');return {mid,committed,losing};
 }finally{await ctx.close()}});
 // Same-origin compatibility with the untouched B1 test worker.
 for(const key of ['standard','exact']) await check(key+'-cross-catalog-and-partial-portable',async()=>{
  const ctx=await browser.newContext()
  try {
   const p=await page(ctx),b=await page(ctx,'/b1/')
   const send=async(body,status='ok')=>{
    const r=await b.evaluate(body=>window.send(body),body)
    assert.equal(r.status,status);return r
   }
   const oldBytes=fs.readFileSync(path.join(repo,'tests/b1/fixtures/'+key+'.json'),'utf8')
   const old=(await send({op:'start',bytes:oldBytes})).view
   const campaign=old.campaign
   await send({op:'act',intent:E.command(old,old.actions[0])})
   await send({op:'save',campaign})
   const portable=(await send({op:'export',campaign})).data
   await start(p,key,false);await act(p,'a',1,false)
   await select(p,0,3,false);await act(p,'',2,false);await save(p,2)
   const live=await exportLive(p),fresh=live.origin.ids.campaign
   const both=await dump(p)
   assert.equal(both.campaigns[campaign].previous.snapshot.revision,0)
   assert.equal(both.campaigns[fresh].previous.snapshot.revision,0)
   for(const previous of [false,true]){
    await load(p,previous,campaign);await wait(p,'filemsg','original B1 reader');await click(p,'back')
    assert.deepEqual(await exportLive(p),live)
    await send({op:'load',campaign:fresh,previous},'invalid')
    assert.deepEqual((await send({op:'export',campaign})).data,portable)
    assert.deepEqual(await dump(p),both)
   }
   await upload(p,portable);await wait(p,'filemsg','original B1 reader')
   await p.screenshot({path:path.join(out,key+'-compatibility.png')})
   await click(p,'back');assert.deepEqual(await exportLive(p),live)
   await send({op:'import',data:live},'invalid')
   assert.deepEqual((await send({op:'export',campaign})).data,portable)
   await send({op:'load',campaign});assert.deepEqual((await send({op:'export',campaign})).data,portable)
   assert.deepEqual(await dump(p),both)
   const clean=await browser.newContext()
   try {
    const q=await page(clean),previous=await page(clean,'/b1/')
    await upload(q,portable);await wait(q,'filemsg','original B1 reader');await click(q,'back')
    assert.equal((await previous.evaluate(data=>window.send({op:'import',data}),live)).status,'invalid')
    await upload(q,live);await wait(q,'head','R2 · Saved');assert.deepEqual(await exportLive(q),live)
    await select(q,3,6,false);await act(q,'',3,false)
    const continued=await exportLive(q)
    assert.equal(continued.snapshot.x,6);assert.equal(continued.snapshot.distanceUsedFt,30)
    assert.equal((await previous.evaluate(data=>window.send({op:'import',data}),portable)).status,'ok')
   } finally {await clean.close()}
   return {old:portable.origin.pin,authored:live.origin.pin,priorAndHeadUnchanged:true}
  }finally{await ctx.close()}
 })
 const seeded=JSON.parse(fs.readFileSync(process.argv[5])).traces
 for(const [name,trace] of Object.entries(seeded))await check(name+'-seeded-ui-continuation',async()=>{
   const ctx=await browser.newContext()
   try{
     const p=await page(ctx)
     await upload(p,trace[7].save);await wait(p,'head','R7 · Saved')
     await act(p,'c',8,false);await save(p,8);await load(p)
     assert.deepEqual((await exportLive(p)).snapshot,trace[8].save.snapshot)
     await act(p,'d',9,false);await save(p,9);await load(p)
     const end=await exportLive(p)
     assert.deepEqual(end.snapshot,trace[9].save.snapshot)
     return end.snapshot.events.find(e=>e.kind==='quiet')
   }finally{await ctx.close()}
 })
 await check('page-errors',()=>assert.deepEqual(R.errors,[]));
}finally{if(browser)await browser.close();server.close();R.summary=R.cases.reduce((o,c)=>(o[c.status]=(o[c.status]||0)+1,o),{});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(R,null,2));console.log(R.summary);if(R.summary.FAIL)process.exitCode=1}
