from pathlib import Path
exec(Path('tests/player015/ui.py').read_text().split('\nopen_page()')[0])
open_page()
try:
 p.add_init_script("""window.players=[];window.ops=[];const A=window.Audio;window.Audio=class extends A{constructor(){super();players.push(this)}}
 const post=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...rest){ops.push(m.channel);return post.call(this,m,...rest)}""")
 p.reload();ready()
 click('Sound')
 p.wait_for_function('players.some(a=>!a.paused&&a.loop&&a.currentTime>0)')
 click('Soundroom')
 p.evaluate('ops.length=0')
 for k in ['ww_ex02','ww_ex03','ww_cmbt01','ww_ex01']:
  click('Play '+k)
  p.wait_for_function('players.at(-1)?.currentTime>0&&!players.at(-1).paused')
  assert p.evaluate('players.filter(a=>!a.paused).length')==1
  print(k,p.evaluate('players.at(-1).duration'))
 p.get_by_label('Music volume').fill('19')
 p.get_by_label('Mute Music').check()
 assert p.evaluate("wwAudio.settings('ui').muted===false && players.at(-1).muted")
 click('Neutral');click('Alternate neutral');click('Combat')
 p.wait_for_function("wwMusic.status().includes('Become as Goddesses')")
 assert p.evaluate('players.filter(a=>!a.paused).length')==1
 shot('soundroom')
 click('Back to sound');click('Done')
 p.wait_for_function('players.at(-1).loop&&!players.at(-1).paused')
 assert not p.evaluate('ops')
 p.reload();ready()
 assert p.evaluate("wwMusic.settings().volume===19&&wwMusic.settings().muted")
 assert not errors,errors
 print('PASS four browser streams, title, rapid switching, separate preferences, restore and no worker commands')
finally:
 b.close();a.stop();server.shutdown()
