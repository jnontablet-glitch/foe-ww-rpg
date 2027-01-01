from pathlib import Path
import sys
exec(Path('tests/player014/interaction.py').read_text().split('def modes():')[0])
open_page();create();confirm();click('Continue without saving');click('Select as main');click('Confirm start')
p.screenshot(path=out/'before.png')
print('B2',p.locator('section').inner_text()[:180],p.locator('.target').count())
p.evaluate("""()=>{window.gaps=0;new MutationObserver(()=>{if(!document.querySelector('.map .self'))gaps++}).observe(document.querySelector('main'),{childList:true,subtree:true})}""")
for i in range(5):
 p.keyboard.press('ArrowLeft' if i<3 else 'ArrowRight');ready()
 print(i+1,p.locator('section p').first.inner_text(),p.evaluate('gaps'))
assert p.evaluate('gaps')>=5
assert not errors
b.close();a.stop();server.shutdown()
