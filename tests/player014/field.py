from pathlib import Path
import sys
exec(Path('tests/player014/interaction.py').read_text().split('def modes():')[0])
open_page();create();confirm();click('Save to encyclopedia');click('Select as main');click('Confirm start')
def watch():
 p.evaluate("""()=>{window.gaps=0;new MutationObserver(()=>{if(!document.querySelector('.map .self'))gaps++}).observe(document.querySelector('main'),{childList:true,subtree:true})}""")
def tile(x,y):return p.locator(f'.map button[title$=" at {x}, {y}"]')
def walk(x,y,feet):
 tile(x,y).tap();ready()
 assert btn(f'Walk {feet} ft').is_visible()
 click(f'Walk {feet} ft')
 assert 'self' in tile(x,y).get_attribute('class')
 assert p.evaluate('gaps')==0
 print('arrived',x,y,p.locator('section p').first.inner_text(),flush=True)
watch();shot('arrival')
m=p.locator('.map')
def size():return p.locator('.self').bounding_box()['width']
def left():return p.locator('.self').bounding_box()['x']
old=size();x=left()
p.keyboard.press('+');assert size()>old
click('Zoom out');assert size()==old
m.hover();p.mouse.wheel(0,-120);p.wait_for_function("document.querySelector('.self').offsetWidth>36")
click('Zoom out')
rect=m.bounding_box()
p.mouse.move(rect['x']+100,rect['y']+100);p.mouse.down();p.mouse.move(rect['x']+172,rect['y']+125,steps=6);p.mouse.up()
assert left()>x+60
p.keyboard.press('r');assert abs(left()-x)<1
for _ in range(3):p.keyboard.press('ArrowLeft')
p.keyboard.press('Enter');ready()
assert btn('Walk 15 ft').is_visible()
shot('keyboard')
p.keyboard.press('Escape');assert not p.locator('.confirm-walk').count()
click('Center')
for w,h in [(950,600),(720,480),(683,384),(360,640),(320,568)]:
 p.set_viewport_size({'width':w,'height':h})
 click('Targets');click('NLR military police officer');click('Preview approach')
 shot('width-'+str(w))
 assert p.locator('footer').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
 click('Cancel');click('Center')
p.set_viewport_size({'width':1366,'height':768})
click('Center')
p.locator('.observed').tap();ready();click('Preview approach');shot('approach');click('Cancel')
assert 'Action 0' in p.locator('footer').inner_text()
walk(9,5,15);p.locator('.observed').tap();ready();shot('officer');click('Who runs this crossing?');click('Notebook 1');shot('notes');click('Back to map')
assert '600 s · carry 1/2' in p.locator('section').inner_text()
walk(12,5,15)
assert '606 s · carry 0/1' in p.locator('section').inner_text()
p.set_viewport_size({'width':360,'height':640})
walk(12,3,10);walk(7,3,25)
assert not tile(6,3).count()
shot('closed');p.locator('.door').tap();ready();click('Open door');shot('opened')
assert tile(6,3).count()
walk(3,3,20)
assert not p.locator('.observed').count()
assert p.locator('.memory').count()
shot('memory')
assert p.evaluate('gaps')==0
clock=p.locator('section p').first.inner_text()
click('Home');p.reload();click('Continue campaign →')
assert p.locator('section p').first.inner_text()==clock and p.locator('.memory').count()
assert 'self' in tile(3,3).get_attribute('class')
click('Home');click('Encyclopedia');click('Select as main');click('Confirm start')
assert 'self' in tile(12,5).get_attribute('class') and 'Action 0' in p.locator('footer').inner_text()
assert not p.locator('.memory').count()
watch();p.keyboard.press('ArrowDown');ready()
assert 'self' in tile(12,5).get_attribute('class')
p.keyboard.press('Enter');ready();p.keyboard.press('Enter');ready()
assert 'self' in tile(12,6).get_attribute('class') and not p.evaluate('gaps')
shot('fresh')
assert not errors,errors
print('PASS touch, keyboard, approach, talk, threshold, movement, memory, saved edition, reload, fresh campaign and zero map gaps')
b.close();a.stop();server.shutdown()
