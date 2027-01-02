"""Real worker and draft. Inspect trait rows without committing a choice."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 p.evaluate("""()=>{
 window.events=[];window.ops=[]
 window.wwAudio={play:(event,_,receipt)=>events.push(event),unlock(){}}
 const post=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,ports){
  ops.push(JSON.parse(data.raw).command?.op)
  return post.call(this,data,ports)
 }
 }""")
 create();stage(5)
 p.evaluate('ops.length=events.length=0')
 rows=p.locator('.trait-list button')
 detail=p.locator('.trait-copy')
 rows.first.hover();rows.first.hover()
 rows.nth(1).hover()
 assert rows.nth(1).inner_text() in detail.inner_text()
 assert p.evaluate("events.filter(x=>x==='focus').length") in [1,2]
 p.get_by_label('Find trait').focus();p.keyboard.press('Tab')
 assert rows.first.inner_text() in detail.inner_text()
 p.keyboard.press('ArrowDown')
 assert rows.nth(1).inner_text() in detail.inner_text()
 p.keyboard.press('ArrowRight')
 assert detail.evaluate('e=>e===document.activeElement')
 assert not p.evaluate('ops')
 search=p.get_by_label('Find trait')
 search.fill('Hoarder')
 p.get_by_role('button',name='Hoarder',exact=True).tap()
 ready();assert len(detail.inner_text())>60
 for w,h in [(1024,600),(800,480),(568,320),(768,1024),(360,640),(320,568)]:
  width(w,h);snap('traits-'+str(w))
  assert not p.locator('.trait-panel button').count()
  assert p.locator('.trait-panel').evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1')
 width(1024,600)

 assert p.evaluate("events.filter(x=>x==='select').length") == 1
 assert p.evaluate("ops.filter(x=>x==='Replace').length")==1
 assert btn('Hoarder').get_attribute('aria-pressed')=='true'
 search.fill('');shot('selected')
 btn('Hoarder').press('Enter');ready();assert btn('Hoarder').get_attribute('aria-pressed')=='false'
 stage(8);click('Next →');assert btn('Automatic').is_visible();click('Next →')
 assert btn('Complete').is_enabled()
 assert p.locator('nav button').filter(has_text='Inventory Management').count()
 p.evaluate('events.length=0')
 click('Complete');click('Go back')
 assert 'confirm' not in p.evaluate('events')
 confirm()
 assert p.evaluate("events.filter(x=>x==='confirm').length")==1
 print('PASS trait focus, keyboard, touch, authoritative detail, selection, removal, default review, cancel and confirmation')
except:
 print(errors,p.locator('body').inner_text()[:700])
 p.screenshot(path=out/'failure.png')
 raise
finally:
 b.close();a.stop();server.shutdown()
