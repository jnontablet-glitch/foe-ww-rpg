"""Real spell rows and worker validation, with no mock catalog."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 click('Create character →');fill()
 pick('Unicorn');stage(4);pick('Traveling Magician');stage(7)
 rows=p.locator('.spell-browser .trait-list button')
 copy=p.locator('.spell-copy')
 assert rows.count()>12
 before=rows.count()
 rows.first.focus();first=copy.inner_text();assert 'Cost' in first
 p.keyboard.press('ArrowDown')
 assert copy.inner_text()!=first
 rows.nth(2).hover()
 assert rows.nth(2).inner_text() in p.locator('.trait-copy h2').inner_text()
 rows.first.tap()
 assert copy.inner_text()==first
 for w,h in [(1024,600),(800,480),(568,320),(320,568)]:
  width(w,h)
  assert p.locator('.spell-browser').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  shot('spells-'+str(w))
 width(1024,600);p.get_by_label('Group spells').select_option(index=1)
 assert 0<rows.count()<before
 rows.first.press('Enter')
 p.locator('.trait-decision button').click();ready()
 assert p.locator('.spell-browser button[aria-pressed=true]').count()==1
 p.locator('.trait-decision button').click();ready()
 assert p.locator('.spell-browser button[aria-pressed=true]').count()==0
 print('PASS real spell count',before,'focus, hover, touch, grouping, learn and remove')
 assert not errors,errors
except:
 print(errors,p.locator('body').inner_text()[:450])
 p.screenshot(path=out/'failure.png')
 raise
finally:
 b.close();a.stop();server.shutdown()
