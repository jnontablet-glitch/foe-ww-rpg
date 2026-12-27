// Bundled only in disposable proof workers. Never copied to the player.
import {start} from '../../core013/worker.mjs'
import {connect} from '../../core013/engine.mjs'
import {replay,advance} from '../../core013/records.mjs'
import {token,digest,canon,check} from '../../core013/codec.mjs'
import {known,debit} from '../../packages/characters013/service.mjs'
import trusted from './private.json' with {type:'json'}
const citations={}
for(const op of ['spend','wear','progress','relation','death']){
 citations[op]={artifact:await digest(canon({op})),selector:op}
}
start(trusted,{
 family:'disposable-13',
 accept:c=>['spend','wear','progress','relation','death'].includes(c.op),
 apply(d,c){
  const pc=d.actors.find(a=>a.id[1]==='sample.pc').values
  const src=citations[c.op]
  switch(c.op){
   case 'spend':
    for(const p of [pc.hp,pc.sp])p.current=debit(p.current,1,src)
    pc.caps=debit(pc.caps,1,src);break
   case 'wear':{
    const p=d.items[0].durability;p.current=debit(p.current,1,src);break
   }
   case 'progress':pc.xp=known({amount:1,basis:'lifetime'},src);break
   case 'death':pc.dead=known(true,src);break
   case 'relation':d.links[0].status=known(trusted.catalog.entries.find(e=>e.kind==='status').ref,src)
  }
 },
 async run(w,db,id,{action,campaign}){
  const pins=w.service.pins
  if(action==='seed')return {session:(await connect(w,pins,db,null,campaign)).session}
  const load=async()=>(await replay(w,pins,id,await db.read(id))).b
  let b=await load()
  if(action!=='read'){
   const c={op:action};check(w.fixture.accept(c))
   const next=await advance(w,b,c,token(),await digest(canon(c))),n=next.state.revision
   check(await db.cas(id,b.head,[['journal',n,next.journal],['snapshot',n,next.raw],['head',0,next.head]],n-2))
   b=await load()
  }
  return {session:id,head:JSON.parse(b.head),state:b.state,raw:b.raw}
 }
})
