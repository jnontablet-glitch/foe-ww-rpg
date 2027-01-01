// Optional local UI sounds. Paths are selectors only. No archive is shipped or fetched.
const cues={
 focus:'menu/ui_menu_focus', cancel:'menu/ui_menu_cancel', confirm:'menu/ui_menu_ok',
 page:'menu/ui_menu_prevnext', add:'items/generic/up/ui_items_generic_up_01',
 remove:'items/ui_items_generic_down', 'add.ammo':'items/ammo/bbs/up/ui_items_ammo_bbs_up_01',
 'remove.ammo':'items/ammo/bbs/down/ui_items_ammo_bbs_down'
}
function requireOK(value){if(!value)throw Error('pack')}
async function extract(file){
 requireOK(file.size>=22&&file.size<=32*1024*1024)
 const data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer)
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true)
 const name=(p,n)=>new TextDecoder('utf8',{fatal:true}).decode(data.subarray(p,p+n)).toLowerCase()
 const end=data.length-22
 requireOK(u32(end)===0x06054b50&&!u32(end+4)&&!u16(end+20)&&u16(end+10)<=512&&u16(end+8)===u16(end+10))
 let p=u32(end+16)
 requireOK(p+u32(end+12)===end)
 const pack={}
 for(let i=0;i<u16(end+10);i++){
  requireOK(u32(p)===0x02014b50)
  const path=name(p+46,u16(p+28)),at=u32(p+42),size=u32(p+24),length=u32(p+20),method=u16(p+10),crc=u32(p+16)
  requireOK(!(u16(p+8)&1)&&!path.startsWith('/')&&!path.includes('..')&&!path.includes('\\')&&!path.includes('\0'))
  p+=46+u16(p+28)+u16(p+30)+u16(p+32)
  const id=Object.keys(cues).find(k=>path===k+'.wav'||path===cues[k]+'.wav')
  if(!id)continue
  requireOK(!pack[id]&&size>=44&&size<=524288&&u32(at)===0x04034b50&&u16(at+8)===method&&name(at+30,u16(at+26))===path)
  const start=at+30+u16(at+26)+u16(at+28)
  requireOK(start+length<=u32(end+16)&&[0,8].includes(method))
  let stream=new Blob([data.subarray(start,start+length)]).stream()
  if(method)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
  const reader=stream.getReader(),out=new Uint8Array(size)
  let n=0,sum=-1
  try{
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    out.set(value,n);n+=value.length
    for(const b of value){
     sum^=b
     for(let j=0;j<8;j++)sum=(sum>>>1)^((sum&1)?0xedb88320:0)
    }
   }
  }finally{await reader.cancel()}
  const h=new DataView(out.buffer)
  requireOK(n===size&&(~sum>>>0)===crc&&h.getUint32(0)===0x52494646&&h.getUint32(8)===0x57415645)
  requireOK(h.getUint32(12)===0x666d7420&&h.getUint16(20,true)===1&&[1,2].includes(h.getUint16(22,true))&&h.getUint32(24,true)<=48000)
  pack[id]=out.buffer
 }
 requireOK(p===end&&Object.keys(pack).length)
 return pack
}
function storage(value){
 return new Promise((resolve,reject)=>{
  const q=indexedDB.open('ww.client.sounds',1)
  q.onupgradeneeded=()=>q.result.createObjectStore('ui')
  q.onerror=q.onblocked=()=>reject(Error('storage'))
  q.onsuccess=()=>{
   const db=q.result,t=db.transaction('ui',value===undefined?'readonly':'readwrite')
   const s=t.objectStore('ui'),r=value===undefined?s.get('pack'):s.put(value,'pack')
   t.oncomplete=()=>resolve(r.result)
   t.onabort=()=>reject(Error('storage'))
   db.close()
  }
 })
}
export function createAudio(){
 let ctx,pack={},volume=35,mute=false,last=-Infinity,playing,loading=false
 const decoded=new Map(),seen=new Set()
 const ready=storage().then(v=>{pack=v??{}}).catch(()=>{})
 try{
  const p=JSON.parse(localStorage.getItem('ww.ui.sound'))
  if(Number.isInteger(p?.volume)&&p.volume>=0&&p.volume<=100){volume=p.volume;mute=p.mute===true}
 }catch{}
 function settings(v,m){
  volume=Math.min(100,Math.max(0,Number(v)||0));mute=!!m
  if(playing)playing.gain.value=mute?0:volume/100
  try{localStorage.setItem('ww.ui.sound',JSON.stringify({volume,mute}))}catch{}
 }
 function unlock(){
  if(!Object.keys(pack).length&&!loading)return
  try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}
 }
 async function decode(bytes){
  const audio=await ctx.decodeAudioData(bytes.slice(0))
  requireOK(audio.duration>0&&audio.duration<=4)
  return audio
 }
 async function replace(file){
  if(loading)return false
  loading=true
  try{
   if(file)unlock()
   await ready
   const next=file?await extract(file):{}
   for(const bytes of Object.values(next))await decode(bytes)
   await storage(next)
   pack=next;decoded.clear()
   return true
  }catch{return false}finally{loading=false}
 }
 async function play(event,receipt,category){
  try{
   if(receipt){
    if(seen.has(receipt))return false
    seen.add(receipt)
    if(seen.size>512)seen.delete(seen.values().next().value)
   }
   if(!ctx||mute||volume===0||loading||ctx.state!=='running')return false
   const id=Object.hasOwn(pack,event+'.'+category)?event+'.'+category:event
   if(!Object.hasOwn(pack,id))return false
   if(event==='focus'&&performance.now()-last<140)return false
   last=performance.now()
   const current=pack
   if(!decoded.has(id))decoded.set(id,decode(pack[id]))
   const buffer=await decoded.get(id)
   if(current!==pack||mute||!volume)return false
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   if(playing)playing.disconnect()
   playing=gain;gain.gain.value=volume/100
   source.buffer=buffer;source.connect(gain);gain.connect(ctx.destination);source.start()
   return true
  }catch{return false}
 }
 return {ready,unlock,settings,replace,play,state:()=>({volume,mute,count:Object.keys(pack).length})}
}
