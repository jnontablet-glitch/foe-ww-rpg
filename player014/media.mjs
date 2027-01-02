export function resolveMedia(media,entry){
 if(media.version!==2||!entry||!(/^[a-f0-9]{64}$/.test(entry.hash))||
    !['wav','ogg'].some(ext=>entry.path===entry.hash+'.'+ext))throw Error('Unknown media')
 return './media/'+entry.path
}
export async function preload(media){
 const bank={}
 await Promise.all(Object.entries(media.ui).map(async([key,clips])=>{
  try{
   bank[key]=await Promise.all(clips.map(async clip=>{
    const res=await fetch(resolveMedia(media,clip),{cache:'force-cache'})
    if(!res.ok)throw Error('Unavailable')
    const b=await res.arrayBuffer()
    const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')
    if(h!==clip.hash||b.byteLength!==clip.size)throw Error('Invalid cue')
    return b
   }))
  }catch{}
 }))
 return bank
}
export function createMusic(media,{make=()=>new Audio(),rng=Math.random,clock=globalThis,storage=globalThis}={}){
 let settings={volume:30,muted:false}
 const valid=v=>v&&typeof v.muted==='boolean'&&Number.isInteger(v.volume)&&v.volume>=0&&v.volume<=100
 try{const s=JSON.parse(storage.localStorage.getItem('ww.sound.music'));if(valid(s))settings=s}catch{}
 const events=new Set(),tracks=media.tracks
 let active=null,tail=null,job,fade,epoch=0,unlocked=false,testing=false,normal='inactive',area=media.area.mountainhoof,combat=false,mode='',status='Waiting for interaction'
 const notify=s=>{status=s;for(const f of events)f()}
 const apply=v=>{if(v){v.audio.volume=v.factor*settings.volume/100;v.audio.muted=settings.muted}}
 function stop(v){
  if(!v)return
  v.audio.onended=v.audio.onerror=null
  v.audio.pause();v.audio.removeAttribute('src');v.audio.load()
 }
 function clearTail(){clock.clearInterval(fade);stop(tail);tail=null}
 function switchTo(next,force=false){
  if(next===mode&&!force)return
  const tag=++epoch,prior=mode
  mode=next
  clock.clearTimeout(job);clearTail()
  const neutral=x=>x.startsWith('area:')
  if(active&&neutral(prior)&&neutral(next)&&prior!==next&&media.fadeMs>0)tail=active
  else stop(active)
  active=null
  if(!unlocked){clearTail();return}
  const list=next.slice(5),single=next.startsWith('play:')
  const ids=single?[list]:next==='title'?['ww_ex01']:next==='area:alternate'?media.lists._ex.slice(1):media.lists[next==='combat'?'_cmbt':list]
  if(!ids?.length){clearTail();notify('Stopped');return}
  const id=ids.length===1?ids[0]:ids[Math.floor(rng()*ids.length)]
  const track=tracks.find(t=>t.id===id)
  function failed(){
   if(tag!==epoch)return
   stop(active);active=null;clearTail();notify('Music unavailable')
  }
  try{
   const audio=make()
   active={audio,factor:tail?0:1}
   const from=tail?.factor
   audio.loop=next==='title';audio.preload='metadata'
   audio.onerror=failed
   audio.onended=()=>{
    if(tag!==epoch||!active)return
    stop(active);active=null;clearTail()
    if(single)return notify('Stopped')
    const delay=next==='combat'?Math.floor(rng()*6):60+Math.floor(rng()*241)
    notify('Waiting · '+delay+' s')
    job=clock.setTimeout(()=>{if(tag===epoch)switchTo(next,true)},delay*1000)
   }
   audio.src=resolveMedia(media,track);apply(active)
   notify('Loading · '+track.title)
   if(tail){
    let elapsed=0
    fade=clock.setInterval(()=>{
     if(tag!==epoch||!active||!tail)return
     elapsed+=50
     active.factor=Math.min(1,elapsed/media.fadeMs)
     tail.factor=from*(1-active.factor)
     apply(active);apply(tail)
     if(active.factor===1)clearTail()
    },50)
   }
   Promise.resolve(audio.play()).then(()=>{
    if(tag===epoch&&active?.audio===audio)notify('Playing · '+track.title)
   },failed)
  }catch{failed()}
 }
 const resume=()=>switchTo(normal==='area'?(combat?'combat':'area:'+area):normal)
 return {ready:Promise.resolve(),status:()=>status,tracks:()=>tracks.map(({id,title,list})=>({id,title,list})),
  subscribe(fn){events.add(fn);return ()=>events.delete(fn)},
  settings:()=>({...settings}),set(bus,value){
   if(bus!=='music'||!valid(value))return
   settings={...value};apply(active);apply(tail)
   try{storage.localStorage.setItem('ww.sound.music',JSON.stringify(settings))}catch{}
  },
  unlock(){if(!unlocked){unlocked=true;switchTo(mode,true)}},
  context(value){normal=value;if(!testing)resume()},
  observe(snapshot){area=media.area[snapshot.area]??snapshot.list;combat=snapshot.combat===true;if(!testing)resume()},
  test(action,id){
   testing=true
   const target={title:'title',neutral:'area:'+media.area.mountainhoof,combat:'combat',alternate:'area:alternate',stop:'inactive',play:'play:'+id}[action]
   switchTo(target,action==='play')
  },
  restore(){if(testing){testing=false;mode='';resume()}}
 }
}
