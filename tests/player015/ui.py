"""Chromium, real Pages build and real worker. No stock or character data injected."""
from pathlib import Path
import sys
exec(Path('tests/player014/interaction.py').read_text().split('def modes():')[0])
# Preserve the old setup for the client-reopen regression.
setup_character=create
def fill_choices():
 for index,label in enumerate(['STR','CHA']):
  p.locator('dialog select').nth(index).select_option(label=label);ready()
def create():
 click('Create character →');fill()
 pick('Earth Pony');click('Next →');click('Next →');pick('NLR Citizen')
 click('Background choices');fill_choices();click('Confirm')
 stage(6)
 for i in range(3):
  p.locator('section fieldset').nth(i).get_by_role('button',name='Leadership',exact=True).click();ready()
 stage(10)
def pick(n,i=0):
 p.get_by_role('button',name=n,exact=True).nth(i).click();ready()
 assert not btn('Apply').count()
def width(w,h):
 p.set_viewport_size(dict(width=w,height=h))
 p.wait_for_timeout(80)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight')
def restage(n):
 if btn('Steps').is_visible():click('Steps')
 stage(n)
def snap(n):
 shot(n)
 assert p.locator('footer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
open_page()
p.evaluate("window.events=[];window.wwAudio={play:(name,category)=>events.push(name),unlock:()=>{}}")
try:
 click('Sound');assert not p.locator('dialog input[type=file]').count();click('Done')
 create()
 assert btn('Complete').is_enabled()
 stage(3)
 for w,h in [(800,480),(1024,600),(1366,768)]:
  width(w,h)
  assert p.locator('.scores .card>.row').evaluate_all('rows=>rows.length===7 && rows.every(r=>r.scrollWidth<=r.clientWidth+1 && [...r.querySelectorAll("h2,b")].every(e=>e.offsetHeight<30 && e.scrollWidth<=e.clientWidth+1))')
  shot('scores-'+str(w))
 shot('scores')
 assert not p.locator('aside').count()
 click('Add STR');assert '9 POINTS REMAINING' in p.locator('.scores').inner_text()
 click('Refund STR');assert '10 POINTS REMAINING' in p.locator('.scores').inner_text()
 stage(8)
 stock=p.locator('.lots').last
 bag=p.locator('.lots').first
 p.get_by_label('Find stock').fill('Travel Rations')
 item=stock.locator('button').first
 item.focus();assert 'Travel Rations' in p.locator('.item-info').inner_text()
 item.click();click('Cancel')
 assert 'item.acquire' not in p.evaluate('events')
 item.click();p.get_by_label('Quantity',exact=True).fill('2');shot('quantity')
 click('Confirm quantity')
 assert p.evaluate('events').count('item.acquire')==1
 assert '×2' in bag.inner_text()
 p.get_by_label('Find stock').fill('')
 for w,h in [(1366,768),(1024,600),(768,1024),(360,640),(320,568),(683,384)]:
  width(w,h);snap('stock-'+str(w))
  assert p.locator('.lots').last.evaluate('n=>n.clientHeight>45 && n.scrollWidth<=n.clientWidth+1')
 width(1366,768)
 bag.locator('button').first.click();click('Remove')
 assert p.evaluate('events').count('item.remove')==1
 click('Sheet')
 for name in ['Inventory','Magic','Journal','General Info']:
  click(name);shot('sheet-'+name.split()[0])
 click('Close')
 stage(10);confirm();click('Continue without saving');click('Select as main');click('Confirm start')
 p.evaluate("""()=>{window.gaps=0;new MutationObserver(()=>{if(!document.querySelector('.map canvas'))gaps++}).observe(document.querySelector('main'),{childList:true,subtree:true})}""")
 for w,h in [(1366,768),(1024,600),(768,1024),(360,640),(320,568),(683,384)]:
  width(w,h);snap('field-'+str(w))
  assert p.locator('.map').bounding_box()['height']>.78*h
  assert p.locator('.field-tools button,.instruments button').evaluate_all('bs=>bs.every(b=>b.getBoundingClientRect().right<=innerWidth && b.scrollWidth<=b.clientWidth+1)')
  assert p.locator('#build-id').is_visible()
  click('Targets');click('NLR military police officer');click('Preview approach');snap('preview-'+str(w));click('Cancel');click('Center')
 width(320,568)
 click('Targets');click('NLR military police officer');click('Preview approach');click('Walk 15 ft')
 p.locator('.map').tap(position={'x':124,'y':p.locator('.map').bounding_box()['height']/2});ready();click('Who runs this crossing?');shot('reply')
 assert 'Trade Commission' in p.locator('.reply').inner_text()
 click('Notebook 1');assert 'Trade Commission' in p.locator('aside').inner_text()
 click('Back to map');click('Sheet');click('Inventory');snap('self')
 click('Back to map');assert p.evaluate('gaps')==0
 click('Home');p.reload();click('Continue campaign →');click('Notebook 1')
 assert 'Trade Commission' in p.locator('aside').inner_text()
 assert not errors,errors
 print('PASS live buy, quantity cancel/confirm/remove, sheet pages, six viewport sizes, Talk, notebook, reload, retained map')
except:
 print(errors,p.locator('body').inner_text()[:450],flush=True)
 p.screenshot(path=out/'failure.png')
 raise
finally:
 b.close();a.stop();server.shutdown()
