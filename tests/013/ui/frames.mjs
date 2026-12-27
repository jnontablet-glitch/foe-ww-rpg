// Exercise the shipped reader functions in isolation against 02's supplied examples.
// Run from repository root with path to examples.json or the accepted shell copy.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'
const {frames,version}=JSON.parse(readFileSync(process.argv[2]||'tests/013/ui/examples.json'))
assert.equal(version,'ww13.wire.1')
const source=readFileSync('player013/player.mjs','utf8')
const reader=source.slice(source.indexOf('// TECH v0.3, T06-browser only.'))
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:['--disable-dev-shm-usage']})
try{
 const p=await browser.newPage({viewport:{width:640,height:700}})
 await p.setContent('<button id="map">Map</button><button id="see">Inspect</button>')
 for(const file of ['terminal.css','settlement.css'])await p.addStyleTag({path:'player013/'+file})
 await p.addScriptTag({content:readFileSync('player013/settlement.mjs','utf8').replaceAll('export ','')+'\n'+reader})
 const stats=await p.evaluate(frames=>{
  const button=document.querySelector('#see')
  const view=createInspection({map:document.querySelector('#map')})
  const d=document.querySelector('#inspection')
  function check(value,label){if(!value)throw Error(label)}
  let old,held=[],positives=0
  for(const f of frames){
   check(view.bind(f),'shape')
   check(!view.active&&!d.textContent&&held.every(n=>!n.textContent&&!n.isConnected),'stale DOM')
   if(old)check(!view.open(old,button),'stale reference')
   for(const a of f.actors){
    check(view.open(a,button),'current actor')
    check(d.querySelector('h2').textContent===a.name,'name')
    check(!d.textContent.includes(a.handle)&&!d.textContent.includes(f.session),'identifier')
    positives++;old=a;held=[...d.querySelectorAll('*')]
    if(a!==f.actors.at(-1))d.querySelector('button').click()
   }
  }
  const f=frames[0],other=structuredClone(f)
  other.session='f'.repeat(32)
  view.bind(f);view.open(f.actors[1],button)
  check(view.bind(other)&&!d.open&&!view.open(f.actors[1],button),'sibling same revision')
  const bad=[
   x=>delete x.actors[1].inspection,
   x=>x.actors[1].inspection.audience='self',
   x=>x.actors[0].inspection.caps=0,
   x=>x.actors[1].inspection.secret=true,
   x=>x.actors[1].owner='private',
   x=>x.actors[1].cell='absent',
   x=>x.actors[1].cell=x.actors[0].cell,
   x=>x.actors[1].controlled=true,
   x=>x.actors[1].handle=x.actor,
   x=>x.actor='absent'
  ]
  for(const change of bad){
   const invalid=structuredClone(f);change(invalid)
   check(!view.bind(invalid)&&!view.active&&!view.open(invalid.actors[1],button),'invalid frame')
  }
  const paused=structuredClone(f)
  paused.pending={reason:'blocked',feetRequested:10,canCancel:true,canConfirm:false}
  paused.primary=0
  check(view.bind(paused)&&view.open(paused.actors[0],button)&&d.innerText.includes('Blocked route'),'pending')
  check(!d.innerText.includes('undefined'),'no invented forecast')
  const display=structuredClone(f)
  display.actors[1].description='<em>literal</em> '+ 'long '.repeat(500)
  check(view.bind(display)&&view.open(display.actors[1],button)&&!d.querySelector('em'),'literal rendering')
  const section=d.querySelector('section')
  check(section.scrollHeight>section.clientHeight&&d.querySelector('button').getBoundingClientRect().bottom<innerHeight,'long reader')
  view.clear()
  check(!d.open&&!d.textContent,'clear')
  return {frames:frames.length,positives,invalid:bad.length}
 },frames)
 console.log('PASS isolated reader',JSON.stringify(stats),'replacement, stale references, blocked status, literal text and scroll')
}finally{await browser.close()}
