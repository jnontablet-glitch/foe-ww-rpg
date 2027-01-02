"""Presentation contracts in Chromium, then real worker finalization with a lost response."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 # Service doubles carry no recordings and never receive a campaign or draft.
 p.add_init_script(script="""(()=>{
  window.calls=[];window.pref={muted:false,volume:70}
  let notify=()=>{},state='Ready'
  window.wwMusic={
   tracks:()=>['one','two','three','four'].map((id,i)=>({id,title:'Sample '+id,list:i===3?'_cmbt':'_ex'})),
   status:()=>state,subscribe:f=>{notify=f;return ()=>{notify=()=>{}}},
   settings:()=>pref,set:(bus,v)=>{if(bus!=='music')throw Error();window.pref=v},
   unlock:()=>calls.push('unlock'),context:x=>calls.push(x),
   test:(x,id)=>{calls.push(x);state=id||x;notify()},restore:()=>{calls.push('restore');state='Ready';notify()}
  }
 })()""")
 p.route('**/terminal.mjs',lambda route:route.fulfill(content_type='text/javascript',body=(
  (Path(build)/'terminal.mjs').read_text()+"""
  window.fixture={npcDialog,sheet,skillPanel,choices,current,
   wait(){const original=client;window.submits=0
    client={...original,send:async(...args)=>{
     if(args[0].op!=='Complete')return original.send(...args)
     window.submits++
     await new Promise(resolve=>window.release=resolve)
     const answer=await original.send(...args)
     if(!answer.ok)throw Error('No receipt')
     throw {code:'unavailable'}
    }}
   },
   sample(){
    propose=edit=>{window.intent=edit}
    const pool={available:4,spent:3,remaining:1,rows:[
     {label:'Sample',points:3,rank:'Trained',progression:'Next rank at 4',increase:{kind:'example'}},
     {label:'Restricted',points:0,rank:'Untrained',constraint:'Unavailable'}]}
    stage=5;draft={...draft,skillPool:pool};renderEditor()
    return true
   }}
  """)))
 p.reload();ready()
 width(800,480);click('Sound');click('Soundroom')
 assert p.evaluate("calls.includes('title')&&calls.includes('unlock')")
 assert p.locator('dialog button').filter(has_text='Play ').count()==4
 click('Play one');assert p.locator('dialog [role=status]').inner_text()=='one'
 p.get_by_label('Music volume').fill('29')
 p.get_by_label('Mute Music').check()
 assert p.evaluate('pref.muted&&pref.volume===29&&wwAudio.settings("ui").volume!==29')
 shot('soundroom')
 for key in ['Title','Neutral','Combat','Alternate neutral','Stop']:click(key)
 p.keyboard.press('Escape');p.wait_for_function("calls.at(-1)==='restore'")
 assert p.evaluate("calls.filter(x=>x!=='unlock').slice(-7).join(',')")=='play,title,neutral,combat,alternate,stop,restore'
 width(320,568);click('Sound');click('Soundroom');shot('sound-small')
 assert p.locator('dialog').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
 click('Back to sound');click('Done')
 width(1024,600)
 create();p.evaluate("fixture.sample()")
 assert btn('Decrease Sample').is_disabled() and btn('Increase Restricted').is_disabled()
 click('Increase Sample');assert p.evaluate('intent.kind')=='example'
 assert not p.locator('section fieldset').count()
 shot('points')
 width(320,568);shot('points-small')
 assert p.locator('.skill-panel').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
 width(1024,600)
 p.reload();ready();click('Resume draft 1');stage(10)
 assert p.evaluate("calls.includes('inactive')")
 stage(3)
 p.evaluate('''()=>{
  window.nav=document.querySelector('nav')
  const post=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(data,ports){
   if(JSON.parse(data.raw).command?.op==='Propose'){
    Worker.prototype.postMessage=post
    window.pass=()=>post.call(this,data,ports)
   }else post.call(this,data,ports)
  }
 }''')
 btn('Add STR').click()
 p.wait_for_function("!!window.pass")
 assert btn('Add STR').evaluate("b=>b.classList.contains('pending')")
 assert '10 POINTS REMAINING' in p.locator('.scores').inner_text()
 p.screenshot(path=out/'pending.png')
 p.evaluate('pass()');ready()
 assert p.evaluate("nav===document.querySelector('nav')")
 assert '9 POINTS REMAINING' in p.locator('.scores').inner_text()
 click('Refund STR');stage(10)
 p.evaluate("""()=>{
  const s=fixture.current().sheet
  const projected={...s,inventoryRows:[{...s.items[0],ordinal:null,label:'Example group',quantity:42}]}
  const npc={name:'Test NPC',race:'Sample',inventory:['Example group ×42'],spells:[],sheet:projected}
  const show=(label,...parts)=>document.querySelector('section').replaceChildren(...parts)
  window.inspectTest=spells=>fixture.npcDialog({...npc,spells},show)
  inspectTest([])
 }""")
 for q,expected in [('What is your name?','Test NPC'),('What is your race?','Sample'),("What's in your pockets?",'Example group ×42'),('Know any spells?','No spells')]:
  click(q);assert expected in p.locator('.npc-answer').inner_text()
 p.evaluate("inspectTest(['Sample spell'])");click('Know any spells?')
 assert 'Sample spell' in p.locator('.npc-answer').inner_text()
 shot('questions');click('Full sheet');click('Inventory')
 assert 'Example group ×42' in p.locator('.sheet-page').inner_text()
 click('Back to questions');stage(10)
 p.evaluate("fixture.wait()")
 click('Complete');btn('Confirm completion').click()
 p.wait_for_function('window.submits===1')
 assert btn('Finalizing…').is_disabled()
 p.keyboard.press('Enter');p.keyboard.press('Escape')
 p.screenshot(path=out/'standby.png')
 assert p.evaluate('submits')==1
 p.evaluate('release()');ready()
 assert 'Completion unconfirmed' in p.locator('main').inner_text()
 assert btn('Retry recovery').is_enabled()
 p.reload();ready()
 assert 'CHARACTER COMPLETE' in p.locator('main').inner_text()
 assert not errors,errors
 print('PASS service doubles, projected points, read-only NPC answers and grouped inventory, single finalization and receipt recovery')
except:
 print(errors,p.locator('body').inner_text()[:360])
 p.screenshot(path=out/'failure.png')
 raise
finally:
 b.close();a.stop();server.shutdown()
