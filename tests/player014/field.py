from pathlib import Path
import sys
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
p.evaluate("""()=>{
 window.draws=[];window.ops=[];window.events=[]
 window.wwAudio={unlock(){},play:(event,_,id)=>events.push([event,id])}
 const post=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(msg,ports){
  const packet=JSON.parse(msg.raw);ops.push((packet.command||packet).op)
  return post.call(this,msg,ports)
 }
 const proto=CanvasRenderingContext2D.prototype,clear=proto.clearRect,fill=proto.fillText
 proto.clearRect=function(...args){draws.length=0;return clear.apply(this,args)}
 proto.fillText=function(t,x,y){
  draws.push([t,x,y-1,this.fillStyle]);return fill.call(this,t,x,y)
 }
}""")
create();confirm();click('Save to encyclopedia');click('Select as main');click('Confirm start')
def watch():
 p.evaluate("""()=>{window.gaps=0;new MutationObserver(()=>{if(!document.querySelector('.map canvas'))gaps++}).observe(document.querySelector('main'),{childList:true,subtree:true})}""")
def campaign():
 click('Campaign');value=p.locator('aside').inner_text();click('Back to map');return value
def settle():
 p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
def tile(x,y):
 r=m.bounding_box()
 return {'x':r['width']/2+(x-pos[0])*36,'y':r['height']/2+(y-pos[1])*36}
def has(x,y):
 t=tile(x,y)
 return any(abs(a-t['x'])<1 and abs(b-t['y'])<1 for _,a,b,_ in p.evaluate('draws'))
def here(x,y):
 assert 'at '+str(x)+', '+str(y) in p.locator('.readout').text_content()
 pos[:]=[x,y]
pos=[12,5]
def walk(x,y,feet):
 m.tap(position=tile(x,y));ready()
 assert btn(f'Walk {feet} ft').is_visible()
 click(f'Walk {feet} ft')
 here(x,y)
 assert p.evaluate('gaps')==0
 print('arrived',x,y,p.locator('time').inner_text(),flush=True)
watch();shot('arrival')
m=p.locator('.map')
assert m.locator('canvas').count()==1 and not m.locator('button').count()
def actor(g):
 settle();return next(x for t,x,y,c in p.evaluate('draws') if t==g)
def left():return actor('@')
def size():return (left()-actor('L'))/4
p.evaluate('ops.length=events.length=0')
old=size();x=left()
p.keyboard.press('+');assert size()>old
click('Zoom out');assert size()==old
m.hover();p.mouse.wheel(0,-120);settle();assert size()>old
click('Zoom out')
assert not p.evaluate('ops')
p.evaluate('events.length=0')
p.mouse.move(x-36,m.bounding_box()['height']/2);settle();shot('hover')
p.mouse.down();p.mouse.move(x+36,m.bounding_box()['height']/2+25,steps=10);p.mouse.up()
assert left()>x+60 and not p.locator('.field-menu').is_visible()
p.keyboard.press('r');assert abs(left()-x)<1
p.keyboard.press('Shift+ArrowRight');assert abs(left()-x+36)<1
p.keyboard.press('r')
session=p.context.new_cdp_session(p)
def touch(kind,x):
 session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':250}]})
touch('touchStart',200)
for i in range(1,12):touch('touchMove',200+i*7)
touch('touchEnd',277)
assert left()>x+60
p.keyboard.press('r')
assert not p.evaluate('ops') and not p.evaluate('events'),p.evaluate('events')
for _ in range(3):p.keyboard.press('ArrowLeft')
p.keyboard.press('Enter');ready()
assert btn('Walk 15 ft').is_visible()
shot('keyboard')
p.keyboard.press('Escape');assert not p.locator('.confirm-walk').count()
click('Center')
for w,h in [(950,600),(720,480),(683,384),(360,640),(320,568)]:
 p.set_viewport_size({'width':w,'height':h})
 click('Targets');click('Lucky Bloom');click('Preview approach')
 shot('width-'+str(w))
 assert p.locator('footer').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
 click('Cancel');click('Center')
p.set_viewport_size({'width':1366,'height':768})
click('Center')
m.tap(position=tile(8,5));ready();click('Preview approach');shot('approach');click('Cancel')
assert 'Action 0' in campaign()
walk(9,5,15);m.tap(position=tile(8,5));ready();shot('officer');click('Talk');click('What is your race?');assert 'Bat Pony' in p.locator('.npc-answer').inner_text()
click("What's in your pockets?");assert p.locator('.npc-answer li').count()
click('Back to map')
assert '0 s · carry 1/2' in campaign()
walk(12,5,15)
assert '6 s · carry 0/1' in campaign()
p.set_viewport_size({'width':360,'height':640})
walk(12,3,10);walk(7,3,25)
assert not has(6,3)
shot('closed');m.tap(position=tile(6.5,3));ready();click('Open door');shot('opened')
assert has(6,3)
walk(3,3,20)
assert not has(13,1)
assert any(c=='#688778' for *_,c in p.evaluate('draws'))
assert p.evaluate("events.filter(([k])=>k==='confirm').length===ops.filter(k=>k==='Act').length && ops.includes('Act')")
assert p.evaluate("events.filter(([k])=>k==='confirm').every(([,id])=>!!id)")
shot('memory')
assert p.evaluate('gaps')==0
clock=p.locator('time').inner_text()
click('Home');p.reload();click('Continue campaign →')
assert p.locator('time').inner_text()==clock and m.locator('canvas').count()
here(3,3)
click('Home');click('Encyclopedia');click('Select as main');click('Confirm start')
here(12,5);assert 'Action 0' in campaign()
assert m.locator('canvas').count()==1
watch();p.keyboard.press('ArrowDown');ready()
assert '12, 6' in p.locator('.readout').text_content()
p.keyboard.press('Enter');ready();p.keyboard.press('Enter');ready()
here(12,6);assert not p.evaluate('gaps')
shot('fresh')
assert not errors,errors
print('PASS touch, keyboard, approach, talk, threshold, movement, memory, saved edition, reload, fresh campaign and zero map gaps')
b.close();a.stop();server.shutdown()
