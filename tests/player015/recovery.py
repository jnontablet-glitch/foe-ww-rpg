"""Refusals, concurrent revision and dropped acknowledgement on the real worker."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
def quantity(n):
 p.get_by_label('Find stock').fill('Travel Rations')
 p.locator('.lots').last.locator('button').first.click()
 p.get_by_label('Quantity',exact=True).fill(str(n))
open_page()
p.add_init_script("window.events=[];window.wwAudio={play:name=>events.push(name),unlock:()=>{}}")
p.reload();ready()
try:
 create();stage(1)
 p.locator('section input').first.fill('Willow West');p.keyboard.press('Tab');ready()
 assert p.locator('section input').first.input_value()=='Willow West'
 stage(7)
 quantity(0);click('Confirm quantity')
 assert p.locator('dialog').is_visible()
 click('Cancel')
 quantity(20);click('Confirm quantity')
 assert 'item.acquire' not in p.evaluate('events')
 shot('budget');click('Discard');stage(7)
 quantity(2)
 other=p.context.new_page();other.goto(url)
 other.get_by_role('button',name='Resume draft 1').click()
 other.locator('nav button').nth(2).click()
 other.get_by_role('button',name='Add STR').click()
 other.wait_for_selector('.scores:has-text("9 points remaining")')
 click('Confirm quantity')
 assert 'item.acquire' not in p.evaluate('events')
 shot('stale');click('Retry recovery');other.close()
 if btn('Resume draft 1').is_visible():click('Resume draft 1')
 stage(7);quantity(2)
 p.evaluate("""()=>{
  const post=Worker.prototype.postMessage
  Worker.prototype.postMessage=function(data,ports){
   if(JSON.parse(data.raw).command?.op!=='Replace')return post.call(this,data,ports)
   const channel=new MessageChannel()
   channel.port1.onmessage=e=>{window.lost=JSON.parse(e.data).ok}
   post.call(this,data,[channel.port2])
  }
 }""")
 btn('Confirm quantity').click();p.wait_for_function('window.lost===true')
 assert 'item.acquire' not in p.evaluate('events')
 p.reload();ready()
 if btn('Resume draft 1').is_visible():click('Resume draft 1')
 stage(7)
 assert '×2' in p.locator('.lots').first.inner_text()
 assert 'item.acquire' not in p.evaluate('events')
 p.get_by_label('Find stock').fill('Travel Rations')
 p.locator('.lots').last.locator('button').first.click()
 assert p.get_by_label('Quantity',exact=True).input_value()=='2'
 click('Confirm quantity')
 assert 'item.acquire' not in p.evaluate('events')
 assert not errors,errors
 print('PASS identity change, range, budget, stale draft, lost Replace, silent recovery, unchanged quantity')
except:
 print(errors,p.locator('body').inner_text()[:570],flush=True)
 raise
finally:
 b.close();a.stop();server.shutdown()
