"""Viewport matrix and navigation-only transport audit, also runnable on v0.2."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 p.evaluate("""()=>{
 window.ops=[]
 const send=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,ports){
  ops.push(JSON.parse(data.raw).command?.op)
  return send.call(this,data,ports)
 }
 }""")
 create();stage(8)
 revised=p.locator('nav button').count()==12
 sizes=[(1366,768),(1024,600),(960,540),(800,480),(740,360),(683,384),(568,320),(768,1024),(360,640),(320,568)]
 records=[]
 for w,h in sizes:
  width(w,h)
  row=p.evaluate("""()=>{
   const height=s=>Math.round(document.querySelector(s).getBoundingClientRect().height)
   const section=document.querySelector('section')
   const footer=document.querySelector('footer')
   return {w:innerWidth,h:innerHeight,stock:height('.trays>div:last-child .lots'),detail:height('.item-info'),
    overflow:Math.max(0,section.scrollHeight-section.clientHeight),footer:footer.scrollWidth-footer.clientWidth,
    header:height('header')}
  }""")
  print(row,flush=True);records.append(row)
  if revised:
   assert row['overflow']<=1 and not row['header'] and not row['footer'] and row['stock']>=65 and row['detail']>=50
   assert not p.locator('fieldset').count()
   shot('gear-'+str(w))
 (out/'sizes.json').write_text(json.dumps(records,indent=2))
 if revised:
  for w,h in sizes:
   width(w,h);p.evaluate('ops.length=0')
   click('Next →')
   assert p.get_by_role('heading',name='Inventory Management').is_visible()
   assert not p.locator('.exchange').count()
   assert btn('Automatic').is_visible()
   shot('manage-'+str(w))
   click('Back')
   assert not p.evaluate('ops'),p.evaluate('ops')
  width(800,480);click('Next →');pick('Choose contents')
  assert p.get_by_role('group',name='Saddlebags contents').is_visible()
  click('Bandages')
  p.get_by_label('Quantity',exact=True).fill('1')
  click('Confirm quantity')
  shot('manual')
  click('Back');click('Next →')
  assert p.get_by_role('group',name='Saddlebags contents').locator('[aria-pressed=true]').count()==1
  pick('Automatic');click('Next →');assert btn('Complete').is_enabled()
  print('PASS distinct inventory, persistent manual packing and zero worker commands during navigation')
 assert not errors,errors
finally:
 b.close();a.stop();server.shutdown()
