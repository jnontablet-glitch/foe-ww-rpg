"""Isolated presentation fixture. Does not submit mock records to the engine."""
from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 # Expose just the renderers in this browser context.
 p.route('**/terminal.mjs',lambda route:route.fulfill(content_type='text/javascript',body=(
  (Path(build)/'terminal.mjs').read_text()+'\nwindow.fixture={exchange,choices}')))
 p.reload();ready()
 width(320,568)
 p.evaluate("""()=>{
  const stock={title:'Supply',field:'buy',slot:'test',quantityMin:1,quantityMax:3,options:[
   {key:'a',label:'> Example',enabled:true,category:'Tools',priceLabel:'Two tokens',detail:'Gauge > 3'},
   {key:'b',label:'Other',enabled:false,category:'Parts',reason:'Unavailable'}]}
  const magic={title:'Known',field:'spells',slot:'magic',min:0,max:2,options:Array.from({length:14},(_,i)=>({
   key:String(i),label:'Sample '+i,enabled:true,school:i%2?'Blue':'Green',detail:'Detail '+i}))}
  const d={slots:[stock,magic],choices:{picks:[]},issues:[],sheet:{items:[]}}
  document.querySelector('section').replaceChildren(fixture.exchange(d,[stock]),fixture.choices(d,magic))
 }""")
 info=p.locator('.item-info')
 assert 'Gauge > 3' in info.inner_text() and 'Two tokens' in info.inner_text()
 assert p.locator('.lots').last.inner_text().strip().startswith('Example')
 p.get_by_label('Item category').select_option('Parts')
 assert 'Unavailable' in info.inner_text()
 assert p.locator('.lots').last.locator('button').count()==1
 p.get_by_label('Group Known').select_option('Blue')
 assert p.locator('.spell-browser .trait-list button:visible').count()==7
 assert 'Green' not in p.locator('.spell-browser .trait-list').inner_text()
 assert not errors,errors
 print('PASS isolated 320px stock category, price label, description, marker, operator, reason and spell school filtering')
finally:
 b.close();a.stop();server.shutdown()
