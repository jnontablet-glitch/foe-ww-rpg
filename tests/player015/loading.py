"""Real stock and feed controls through save and reopen."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 # Use the original client to author real manual orders on the same origin.
 import subprocess
 old=subprocess.check_output(['git','show','e717c4d0fb2e41f7bcd33377d2dfd8326cb793b4:player014/terminal.mjs'])
 p.route('**/terminal.mjs',lambda route:route.fulfill(content_type='text/javascript',body=old))
 p.reload();ready()
 setup_character();stage(8)
 def buy(name,n):
  p.get_by_label('Find stock').fill(name)
  lot=p.locator('.lots').last.locator('button').first
  lot.focus()
  assert name in p.locator('.item-info').inner_text()
  lot.click();p.get_by_label('Quantity',exact=True).fill(str(n));click('Confirm quantity')
 buy('GP9 9mm Pistol',1)
 buy('GP9 Magazine · 10 rounds',1)
 buy('9mm · HP',8)
 assert not p.locator('fieldset').count()
 click('Next →')
 assert btn('Automatic').is_visible()
 def slot(label):
  return p.locator('fieldset').filter(has_text=label).first
 option=slot('Load GP9').get_by_role('button').first
 option.click();q=p.get_by_label('Quantity',exact=True)
 assert q.get_attribute('max')=='8'
 q.fill('8');click('Confirm quantity')
 slot('Install in GP9').get_by_role('button').filter(has_text='GP9 Magazine').first.click();ready()
 pick('Choose contents')
 slot('Saddlebags contents').get_by_role('button',name='Bandages').click()
 p.get_by_label('Quantity',exact=True).fill('1');click('Confirm quantity')
 p.unroute('**/terminal.mjs');p.reload();ready()
 if btn('Resume draft 1').is_visible():click('Resume draft 1')
 stage(9)
 assert btn('✓ Choose contents').is_visible()
 assert 'Bandages' in slot('Saddlebags contents').inner_text()
 assert slot('Load GP9').locator('[aria-pressed=true]').count()
 shot('prior-orders')
 stage(10);confirm();click('Save to encyclopedia');click('Select as main');click('Confirm start')
 click('Home');p.reload();click('Continue campaign →');click('Sheet');click('Inventory')
 shot('magazine')
 text=p.locator('body').text_content()
 assert 'GP9 Magazine' in text and '9mm · HP' in text and not errors
 print('PASS buy GP9, spare, HP, quantity maximum, fill, install, save, start and reload')
finally:
 b.close();a.stop();server.shutdown()
