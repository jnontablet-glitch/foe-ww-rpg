from pathlib import Path
import sys
archive=Path(sys.argv.pop()).resolve()
here=Path(__file__).resolve().parent
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
p.add_init_script(script="""window.starts=0
window.decodes=0
const decode=AudioContext.prototype.decodeAudioData
AudioContext.prototype.decodeAudioData=function(...args){decodes++;return decode.apply(this,args)}
const start=AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start=function(...args){starts++;return start.apply(this,args)}
""")
def settings():
 p.reload();ready();p.evaluate('wwAudio.ready.then(()=>true)')
 assert p.evaluate('starts')==0
 click('Sound')
try:
 width(320,568);settings()
 upload=p.locator('input[type=file]')
 mute=p.locator('dialog input[type=checkbox]').first
 slider=p.locator('dialog input[type=range]').first
 click('Test sound');assert p.evaluate('starts')==0
 upload.set_input_files(archive)
 p.get_by_text('Ready · local UI pack').wait_for()
 count=p.evaluate('decodes')
 assert 0<count<=68
 shot('installed')
 click('Test sound');p.wait_for_function('starts===1')
 slider.fill('27');mute.check();click('Test sound')
 p.wait_for_timeout(150);assert p.evaluate('starts')==1
 settings()
 assert p.evaluate('decodes')==count
 assert slider.input_value()=='27' and mute.is_checked()
 mute.uncheck()
 upload.set_input_files(dict(name='bad.zip',mimeType='application/zip',buffer=b'bad'))
 p.get_by_text('Unable to use',exact=False).wait_for()
 click('Test sound');p.wait_for_function('starts===1')
 p.evaluate("""async()=>{for(const category of ['apparel','smallArms','heavyArms','melee',undefined]){
  for(const k of ['item.acquire','item.remove'])await wwAudio.play(k,category)
 }}""")
 assert p.evaluate('starts')==11 and p.evaluate('decodes')==count
 print('PASS decoded once on install and once on reopen, no play-time decode',count)
 click('Remove pack');p.get_by_text('No local pack',exact=True).wait_for()
 settings();click('Test sound');p.wait_for_timeout(160)
 assert p.evaluate('starts')==0 and not errors,errors
 print('PASS local ZIP, gesture, audio source starts, both item directions × 5 classes, mute/volume after reload, failed replacement, removal and silent reload')
finally:
 b.close();a.stop();server.shutdown()
