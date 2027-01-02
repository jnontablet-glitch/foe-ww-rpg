from pathlib import Path
import sys
# No manual imports. Use --silent only for the media-free UI branch.
silent=sys.argv[-1]=='--silent'
if silent:sys.argv.pop()
here=Path(__file__).resolve().parent
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
p.add_init_script(script="""window.starts=0
window.decodes=0;window.played=[]
const decode=AudioContext.prototype.decodeAudioData
AudioContext.prototype.decodeAudioData=function(...args){decodes++;return decode.apply(this,args)}
const start=AudioBufferSourceNode.prototype.start
AudioBufferSourceNode.prototype.start=function(...args){starts++;played.push(this.buffer);return start.apply(this,args)}
""")
def settings():
 p.reload();ready();p.evaluate('wwAudio.ready.then(()=>true)')
 assert p.evaluate('starts')==0
 click('Sound')
try:
 width(320,568);settings()
 assert not p.locator('input[type=file]').count()
 mute=p.locator('dialog input[type=checkbox]').first
 slider=p.locator('dialog input[type=range]').first
 if silent:
  btn('Test sound').press('Enter');assert p.evaluate('starts')==0
  slider.fill('27');mute.check();settings()
  assert slider.input_value()=='27' and mute.is_checked()
  assert not errors,errors
  print('PASS media-free fallback and persisted mute and volume')
  sys.exit(0)
 count=p.evaluate('decodes')
 assert 0<count<=68
 shot('ready')
 btn('Test sound').press('Enter');p.wait_for_function('starts===1')
 slider.fill('27');mute.focus();p.keyboard.press('Space');btn('Test sound').press('Enter')
 p.wait_for_timeout(150);assert p.evaluate('starts')==1
 settings()
 assert p.evaluate('decodes')==count
 assert slider.input_value()=='27' and mute.is_checked()
 mute.focus();p.keyboard.press('Space')
 btn('Test sound').press('Enter');p.wait_for_function('starts===1')
 p.evaluate("""async()=>{for(const category of ['apparel','smallArms','heavyArms','melee',undefined]){
  for(const k of ['item.acquire','item.remove'])await wwAudio.play(k,category)
 }}""")
 assert p.evaluate('starts')==11 and p.evaluate('decodes')==count
 assert p.evaluate('''async()=>{
  const first=played[0]
  const accepted=await wwAudio.play('select',undefined,'selection')
  const distinct=played.at(-1)!==first
  const ok=await wwAudio.play('confirm',undefined,'final')
  const duplicate=await wwAudio.play('confirm',undefined,'final')
  return accepted && distinct && ok && !duplicate && played.at(-1)===first && starts===13
 }''')
 print('PASS distinct select and confirm buffers, duplicate receipt suppressed')
 print('PASS decoded once at startup and once on reopen, no play-time decode',count)
 assert not errors,errors
 print('PASS bundled cues, gesture, both item directions, mute and volume after reload')
finally:
 b.close();a.stop();server.shutdown()
