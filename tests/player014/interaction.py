"""Run from repo with Python Playwright. Supply build, evidence path, Chromium executable."""
import http.server as h, threading, functools, json, sys, re
from pathlib import Path
from playwright.sync_api import sync_playwright
build,out,chrome=sys.argv[1:]
out=Path(out);out.mkdir(parents=True,exist_ok=True)
h.SimpleHTTPRequestHandler.log_message=lambda *a:None
server=h.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(h.SimpleHTTPRequestHandler,directory=build))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
a=sync_playwright().start()
b=a.chromium.launch(executable_path=chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
errors=[]
findings=[]
def open_page():
 global p
 p=b.new_context(viewport={'width':1366,'height':768},has_touch=True).new_page()
 p.set_default_timeout(5500)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text))
 p.goto(url)
 ready()
def ready():
 p.wait_for_selector('main:not([aria-busy]) section',state='attached')
def shot(n):
 ready()
 p.screenshot(path=out/(n+'.png'))
 (out/(n+'.ax.txt')).write_text(p.locator('body').aria_snapshot())
 assert not re.search(r'[0-9a-f]{32}|receiptId|creditHalfUnits|mailTargets|issuedAt|requestId',p.content())
 assert p.evaluate('document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth')
def btn(n):return (p.locator('dialog') if p.locator('dialog').is_visible() else p).get_by_role('button',name=n,exact=True).first
def click(n):
 ready();btn(n).click();ready()
def stage(n):
 p.locator('nav button').nth(n-1).click();ready()
def pick(n,i=0):
 p.get_by_role('button',name=n,exact=True).nth(i).click();ready();click('Apply')
def fill(name='Willow',age=24,method='buy'):
 p.locator('input').first.fill(name)
 p.locator('select').first.select_option('Female')
 p.locator('input[type=number]').first.fill(str(age))
 p.locator('select').last.select_option(method)
 click('Begin character')
def create():
 click('Create character →');fill()
 pick('Earth Pony');click('Next →');click('Next →');pick('NLR Citizen');pick('STR');pick('CHA',1);click('Next →')
 for _ in range(3):pick('Leadership')
 stage(9)
def confirm():
 click('Complete');click('Confirm completion')
def modes():
 open_page();shot('home')
 btn('Create character →').focus();p.keyboard.press('Enter');ready()
 click('Begin character');assert p.get_by_role('alert').inner_text()
 for age in (17,61,18.5):
  fill('Willow',age);assert p.get_by_role('alert').inner_text()
 fill('  ',18);assert p.get_by_role('alert').inner_text()
 fill('<b>Willow</b>'+'x'*70,60)
 click('Fix choice');assert p.evaluate('document.activeElement.tagName')=='FIELDSET'
 shot('literal')
 assert p.locator('aside h2 b').count()==0
 pick('Zebra');stage(4)
 assert btn('Legionnare (Zebra Only)').count()
 stage(2);pick('Earth Pony');stage(4);assert not btn('Legionnare (Zebra Only)').count()
 click('Random background');click('Draw now')
 stage(3)
 for i in range(5):pick('Refund STR')
 assert btn('Refund STR').is_disabled()
 for i in range(9):pick('Add STR')
 assert btn('Add STR').is_disabled()
 shot('scores')
 for w,hgt in [(1366,768),(950,600),(720,480),(360,640),(683,384)]:
  p.set_viewport_size(dict(width=w,height=hgt));shot('width-'+str(w))
  if w<=1000:
   btn('Details').tap();ready();assert p.locator('aside').is_visible()
   click('Steps');stage(3)
  assert btn('Back').is_visible()
 p.set_viewport_size(dict(width=1366,height=768))
 p.locator('section').focus();p.keyboard.press('F6');assert p.evaluate('document.activeElement.tagName')=='ASIDE'
 click('Restart');click('Back');click('Restart')
 p.locator('select').last.select_option('roll');click('Review restart');click('Go back')
 click('Review restart');click('Restart draft')
 pick('Earth Pony');stage(3)
 for i in range(3):
  click('Reroll STR');click('Reroll now')
  if i==1:
   p.reload();click('Resume draft 1');stage(3)
 assert p.locator('section button:disabled').count()==7
 shot('exhausted')
 click('Restart');click('Review restart');click('Restart draft');stage(3)
 assert btn('Reroll STR').is_enabled()
 click('Discard draft');click('Discard draft')
 print('PASS identity, eligibility, keyboard, compact panes, limits, roll restart and cancel',flush=True)
 p.close()
def journey():
 open_page();create();shot('review');confirm();p.reload();shot('save-decision')
 click('Continue without saving');p.reload();click('Select as main');click('Back')
 click('Select as main');shot('arrival');click('Confirm start');shot('map')
 for _ in range(3):
  p.keyboard.press('ArrowLeft');p.keyboard.press('Enter');ready();click('Walk 5 ft')
 p.locator('.map .observed').click();ready()
 shot('talk');click('Who runs this crossing?');shot('reply')
 click('Sheet');shot('self')
 p.keyboard.press('ArrowRight');ready();assert 'Action 4' in p.locator('footer').inner_text()
 p.keyboard.press('Escape');ready()
 p.locator('.observed').click();ready();shot('observed')
 assert not p.locator('.sheet').count()
 click('Home');p.reload();click('Continue campaign →');assert 'Trade Commission' in p.locator('main').inner_text()
 click('Campaign');p.locator('summary').filter(has_text='Recover a branch').click();click('Choose action count')
 p.locator('dialog input').fill('3');click('Create branch')
 assert 'Trade Commission' not in p.locator('main').inner_text()
 click('Home');click('Encyclopedia');assert not btn('Select as main').count();click('Home')
 for _ in range(2):
  create();confirm();click('Save to encyclopedia');click('Home')
 click('Encyclopedia');shot('shelf');assert btn('Inspect #2').count()
 click('Inspect #2');click('Archive');click('Archive entry');click('Archived entries')
 click('Restore');click('Restore entry');click('Active entries');assert btn('Inspect #2').count()
 click('Select as main');click('Confirm start');click('Home')
 create();confirm();click('Continue without saving');click('Abandon copy');click('Abandon copy')
 print('PASS prompt, reload, one-time selection, map, sheet, privacy, branch, same names, archive, release',flush=True)
 p.close()
def loss():
 open_page()
 def drop(op,control):
  # Delay one real worker acknowledgement across navigation. No synthetic result.
  p.evaluate("""op=>{
   const post=Worker.prototype.postMessage
   Worker.prototype.postMessage=function(data,ports){
    const command=JSON.parse(data.raw).command
    if(command?.op!==op)return post.call(this,data,ports)
    const channel=new MessageChannel()
    channel.port1.onmessage=e=>{window.lost=JSON.parse(e.data).ok}
    post.call(this,data,[channel.port2])
   }
  }""",op)
  btn(control).click()
  p.wait_for_function('window.lost===true')
  p.reload();ready()
 click('Create character →');fill(method='roll')
 pick('Earth Pony');stage(3)
 evidence=p.locator('section details').all_text_contents()
 stage(4);pick('NLR Citizen');pick('STR');pick('PER')
 stage(3);assert p.locator('section details').all_text_contents()==evidence
 click('Reroll STR')
 drop('Reroll','Reroll now')
 stage(3);assert '2 SHARED' in p.locator('section').inner_text()
 after=p.locator('section details').all_text_contents()
 click('Restart');click('Review restart');click('Go back');click('Back');stage(3)
 assert p.locator('section details').all_text_contents()==after
 assert '2 SHARED' in p.locator('section').inner_text()
 click('Restart');click('Review restart');click('Restart draft');stage(3)
 assert '3 SHARED' in p.locator('section').inner_text()
 print('PASS roll evidence retained across grant change and declined restart, confirmed reset',flush=True)
 click('Discard draft');click('Discard draft')
 create();click('Complete')
 drop('Complete','Confirm completion')
 drop('DecideSave','Continue without saving')
 click('Select as main')
 drop('Start','Confirm start')
 assert p.locator('.self').count()==1
 shot('recovered')
 click('Home');click('Encyclopedia');assert not btn('Select as main').count()
 print('PASS dropped Reroll, Complete, DecideSave, Start replies and recovered via original transport',flush=True)
 p.close()
def boundaries():
 for method in ['roll','buy']:
  open_page()
  if method=='roll':
   def low(route):
    original=route.fetch()
    route.fulfill(response=original,body="""const rng=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(0):rng(a);\n"""+original.text())
   p.route('**/entry.mjs',low)
   p.reload()
  click('Create character →');fill(method=method);pick('Pegasus')
  if method=='buy':
   stage(3)
   for _ in range(3):pick('Refund END')
  stage(4);pick('Chem Addict')
  for q in ['PER','AGI','INT','LCK']:pick(q)
  stage(5);pick('Survival')
  shot('health-'+method)
  if method=='roll':assert 'Dead on arrival' in p.locator('main').inner_text()
  else:
   stage(9);assert btn('Complete').is_disabled()
   assert 'Health or condition' in p.locator('main').inner_text()
   stage(3);pick('Add END')
  p.close()
 print('PASS nonpositive HP in both modes',flush=True)
def copied():
 global p
 open_page();create();confirm()
 with p.expect_popup() as opened:
  p.evaluate("window.open(location.href,'copy')")
 copy=opened.value
 copy.wait_for_selector('section')
 assert 'Action paused' in copy.locator('main').inner_text()
 copy.close()
 click('Continue without saving');click('Select as main')
 other=p.context.new_page()
 other.goto(url)
 other.wait_for_selector('section')
 # A second tab changes the shelf between selection and Start.
 orig=p
 p=other
 create();confirm();click('Save to encyclopedia')
 other.close()
 p=orig
 click('Confirm start')
 assert 'Action paused' in p.locator('main').inner_text()
 shot('stale-start')
 click('Retry recovery');click('Select as main');click('Confirm start')
 assert p.locator('.self').count()==1
 p.close()
 print('PASS copied tab refused and stale one-time Start recovers after library change',flush=True)
def close_original():
 open_page();create();confirm();p.reload();ready()
 click('Continue without saving');p.reload();ready()
 assert 'Closing' in p.locator('section').inner_text()
 with p.expect_popup() as opened:
  p.evaluate("window.open(location.href,'duplicate')")
 copy=opened.value
 copy.wait_for_selector('section')
 assert 'Action paused' in copy.locator('main').inner_text()
 p.close()
 assert 'Action paused' in copy.locator('main').inner_text()
 copy.get_by_role('button',name='Retry recovery').click()
 copy.wait_for_selector('main:not([aria-busy]) section')
 print('Post-close recovery',copy.locator('section').inner_text()[:250],flush=True)
 (out/'lease.ax.txt').write_text(copy.locator('body').aria_snapshot())
 copy.screenshot(path=out/'lease.png')
 assert not copy.locator('.map').count()
 if copy.get_by_role('button',name='Select as main').count():
  findings.append('H33 copied tab recovered one-time selection after original closed')
 copy.close()
for f in (close_original,loss,copied,boundaries,modes,journey):
 try:f()
 except Exception:
  if p.is_closed():raise
  p.screenshot(path=out/('FAIL-'+f.__name__+'.png'))
  print(p.locator('body').inner_text()[:340],flush=True)
  raise
assert not errors,errors
print('PASS no console messages or uncaught errors')
b.close();a.stop();server.shutdown()

if findings:
 print('FAIL',*findings)
 sys.exit(2)
