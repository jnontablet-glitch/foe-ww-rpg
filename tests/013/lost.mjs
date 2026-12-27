import {site,fs,browser,server,url,newPage,create,cell,btn,eq,writes,frame,expectPos} from './harness.mjs'
try{
 const {p}=await newPage()
 await p.route('**/entry.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
 const send=MessagePort.prototype.postMessage
 let drop=true
 MessagePort.prototype.postMessage=function(data,...args){
  if(drop&&data.outcome==='committed'){drop=false;return}
  return send.call(this,data,...args)
 }
 ${fs.readFileSync(site+'/entry.mjs','utf8')}`}))
 await p.reload();await create(p)
 await cell(p,5,11).click();await btn(p,'Walk 25 ft').click()
 await p.locator('#retry').waitFor({timeout:18000})
 await p.click('#retry');await expectPos(p,5,11)
 const [first,again]=await writes(p)
 eq(first,again);eq((await frame(p)).clock.elapsedSeconds,6)
 eq((await frame(p)).revision,1)
 await p.reload();await btn(p,'Resume campaign').click();await expectPos(p,5,11)
 eq((await frame(p)).clock.elapsedSeconds,6)
 console.log('PASS dropped committed acknowledgment, original request retry, one six-second increment after reload')
}finally{await browser.close();server.close()}
