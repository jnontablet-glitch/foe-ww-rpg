"""Stage B interaction contract, both generation modes against the real worker."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
def choose(label,option=None):
 select=p.get_by_label(label,exact=True)
 if option:select.select_option(label=option)
 else:select.select_option(index=1)
 ready()
def count(op):return p.evaluate('op=>ops.filter(x=>x===op).length',op)
def check_panel(label):
 assert p.locator('.trait-browser').count()==1
 assert p.locator('.trait-copy').evaluate('n=>n.clientHeight>40&&n.scrollWidth<=n.clientWidth+1')
 shot(method+'-'+label)
def view():
 assert p.get_by_role('heading',name='Inventory Management').is_visible()
 assert btn('Automatic').is_visible()
def check_table():
 assert p.locator('table').count()==2
 assert p.locator('table').first.locator('tbody tr').count()==7
 assert p.locator('table').last.locator('tbody tr').count()>10
 assert p.locator('.sheet-page').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
try:
 for method in ('buy','roll'):
  open_page()
  p.evaluate("""()=>{
   window.ops=[]
   const post=Worker.prototype.postMessage
   Worker.prototype.postMessage=function(msg,ports){
    const packet=JSON.parse(msg.raw);ops.push((packet.command||packet).op)
    return post.call(this,msg,ports)
   }
  }""")
  click('Create character →');fill(method=method)
  width(1024,600)
  btn('Bat Pony').hover()
  assert 'HP' in p.locator('.trait-copy').inner_text() and count('Replace')==0
  check_panel('race')
  pick('Earth Pony');click('Next →')
  check_panel('special')
  assert btn('Add STR').is_visible()==(method=='buy')
  assert btn('Reroll STR').is_visible()==(method=='roll')
  if method=='buy':
   click('Add STR');click('Refund STR')
  else:
   click('Reroll STR');click('Go back')
  click('Next →')
  btn('Mercenary').focus();check_panel('background')
  pick('Mercenary');click('Background choices')
  assert btn('Confirm').is_disabled()
  before=count('Replace')
  choose('ability boost 2','CHA')
  choose('Practiced skill 1','Small Guns')
  choose('specialty','Bodyguard')
  choose('equipment')
  shot(method+'-popup')
  click('Cancel');assert count('Replace')==before
  click('Background choices')
  assert not p.get_by_label('specialty',exact=True).input_value()
  assert not p.get_by_label('equipment',exact=True).input_value()
  choose('ability boost 2','CHA')
  choose('Practiced skill 1','Small Guns')
  choose('specialty','Bodyguard')
  choose('equipment')
  assert not p.locator('dialog select[aria-label^="extra training"]').count()
  assert 'Intimidation' in p.locator('dialog').inner_text()
  assert btn('Confirm').is_enabled()
  click('Confirm');assert count('Replace')==before+1
  click('Background choices')
  assert p.get_by_label('specialty',exact=True).evaluate('e=>e.selectedOptions[0].textContent')=='Bodyguard'
  choose('specialty','Combat Veteran')
  p.keyboard.press('Escape');ready()
  assert count('Replace')==before+1
  stage(6)
  assert p.get_by_role('heading',name='Skills').is_visible()
  for i in range(p.locator('section fieldset').count()):
   p.locator('section fieldset').nth(i).locator('button:enabled').nth(i).click();ready()
  stage(8)
  assert not p.locator('fieldset').count()
  before=count('Replace')
  click('Next →');view();click('Next →')
  assert count('Replace')==before
  assert btn('Complete').is_enabled()
  check_table()
  perks=p.locator('.sheet-page details').filter(has_text='Perks').first
  perks.locator('summary').click()
  assert 'Bodyguard' in perks.inner_text() and 'Combat Veteran' not in perks.inner_text()
  assert perks.locator('.card').count()==1
  shot(method+'-perk')
  width(320,568);check_table()
  width(1024,600);click('Back');view();click('Back')
  assert p.get_by_label('Find stock').is_visible()
  assert not errors,errors
  print('PASS',method,'read-only preview, cancel/reopen, training, gear, perk, one write, tables and shared inventory',flush=True)
  p.context.close()
except:
 print(errors,p.locator('body').inner_text()[-750:],flush=True)
 p.screenshot(path=out/'failure.png')
 raise
finally:
 b.close();a.stop();server.shutdown()
