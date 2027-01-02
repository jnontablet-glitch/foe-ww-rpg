import assert from 'node:assert/strict'
import media from '../../content/media/manifest.json' with {type:'json'}
import {createMusic,resolveMedia} from '../../player014/media.mjs'
const jobs=new Map(),players=[]
let seq=0,random=0
const clock={
 setTimeout(fn,ms){jobs.set(++seq,{fn,ms});return seq},
 setInterval(fn,ms){jobs.set(++seq,{fn,ms,interval:true});return seq},
 clearTimeout:id=>jobs.delete(id),clearInterval:id=>jobs.delete(id)
}
const make=()=>{
 const a={play(){return Promise.resolve()},pause(){this.stopped=true},removeAttribute(){},load(){}}
 players.push(a);return a
}
const player=createMusic(media,{make,clock,rng:()=>random,storage:{}})
const latest=()=>players.at(-1)
const active=()=>players.filter(a=>!a.stopped)
const job=()=>[...jobs.values()][0]
assert.throws(()=>resolveMedia(media,{hash:'',path:'../x'}))
player.context('title');assert.equal(players.length,0)
player.unlock();assert.ok(latest().loop)
assert.ok(latest().src.endsWith(media.tracks.find(t=>t.id==='ww_ex01').path))
player.context('area')
const first=latest()
player.observe({list:'_ex',combat:false})
assert.equal(first,latest())
first.onended();assert.equal(job().ms,60000)
const stale=job().fn
player.observe({list:'_ex',combat:true})
assert.equal(jobs.size,0)
const battle=latest();stale();assert.equal(battle,latest())
battle.onended();assert.equal(job().ms,0)
player.observe({list:'_ex',combat:false});random=.999999
latest().onended();assert.equal(job().ms,300000)
player.test('alternate');assert.equal(jobs.size,0)
player.test('neutral');assert.equal(active().length,2)
for(let i=0;i<40;i++)job().fn()
assert.equal(active().length,1)
player.test('alternate');assert.equal(active().length,2)
player.test('combat');assert.equal(active().length,1);assert.equal(jobs.size,0)
latest().onended();assert.equal(job().ms,5000)
player.test('stop');assert.equal(active().length,0)
player.restore();assert.equal(active().length,1)
latest().onerror();assert.equal(active().length,0)
assert.match(player.status(),/unavailable/)
player.observe({list:'_buf',combat:false})
assert.equal(active().length,0)
console.log('PASS title loop, same list, fade, interrupted combat and waits, bounds, stale timer, silent future list, missing source')
