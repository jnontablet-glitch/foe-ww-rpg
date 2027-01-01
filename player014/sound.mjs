// Optional client service. Match semantic WAV tags locally, never fetch a recording.
const keys=['focus','navigate','confirm','select','cancel','page','notice','item.acquire','item.remove']
for(const direction of ['item.acquire','item.remove'])
 for(const key of ['apparel','smallArms','heavyArms','melee'])keys.push(direction+'.'+key)
function eventKey(path){
 if(!path.endsWith('.wav'))return
 const stem=path.split('/').at(-1).slice(0,-4).replace(/[_-]\d+$/,'')
 const direct=keys.find(key=>key.toLowerCase()===stem)
 if(direct)return direct
 const words=stem.split(/[_ .-]/),action=words.at(-1)
 if(words.includes('menu')&&['focus','prevnext','ok','cancel'].includes(action))
  return ({prevnext:'navigate',ok:'confirm'})[action]??action
 if(['select','tab','messagewindow'].includes(action))return {select:'select',tab:'page',messagewindow:'notice'}[action]
 if(!['up','down'].includes(action))return
 const category={generic:'',clothing:'.apparel',gunssmall:'.smallArms',gunsbig:'.heavyArms',melee:'.melee'}
 if(Object.hasOwn(category,words.at(-2)))return (action==='up'?'item.acquire':'item.remove')+category[words.at(-2)]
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
 const pack={},seen=new Set()
 for(let i=0;i<u16(end+10);i++){
  requireOK(u32(p)===0x02014b50)
  const path=name(p+46,u16(p+28)),at=u32(p+42),size=u32(p+24),length=u32(p+20),method=u16(p+10),crc=u32(p+16)
  requireOK(!(u16(p+8)&1)&&!path.startsWith('/')&&!path.includes('..')&&!path.includes('\\')&&!path.includes('\0'))
  p+=46+u16(p+28)+u16(p+30)+u16(p+32)
  const id=eventKey(path)
  if(!id)continue
  requireOK(!seen.has(path)&&(pack[id]?.length??0)<4&&size>=44&&size<=524288&&u32(at)===0x04034b50&&u16(at+8)===method&&name(at+30,u16(at+26))===path)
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
  seen.add(path);(pack[id]??=[]).push(out.buffer)
 }
 requireOK(p===end&&Object.keys(pack).length)
 return pack
}
function storage(value){
 return new Promise((resolve,reject)=>{
  const q=indexedDB.open('ww.client.cues.v1',1)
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
const levels=new WeakMap()
function measure(buffer){
 const frames=Math.max(1,Math.round(buffer.sampleRate*.020))
 let peak=0,hot=0
 for(let c=0;c<buffer.numberOfChannels;c++){
  const data=buffer.getChannelData(c)
  let sum=0
  for(let i=0;i<data.length;i++){
   peak=Math.max(peak,Math.abs(data[i]))
   sum+=data[i]**2
   if(i>=frames)sum-=data[i-frames]**2
   hot=Math.max(hot,sum)
  }
 }
 levels.set(buffer,{peak,rms:Math.sqrt(hot/Math.min(frames,buffer.length))})
}
function calibrated(event,buffer){
 const {peak,rms}=levels.get(buffer)
 if(!peak||!rms)return 0
 const target={focus:-24,navigate:-22,page:-22,cancel:-21,confirm:-19,notice:-19}[event]??-20
 return Math.min(2,.44/peak,10**(target/20)/rms)
}

// Optional authorized archive supplied by the host at startup. The default
// build supplies no media. An installed local override takes precedence.
export function createAudio(bundled=null){
 let ctx,pack={},last=-Infinity,loading=false
 const voices=[],seen=new Set(),index=new Map()
 const ready=storage().catch(()=>null).then(async value=>{
  const saved=value??(bundled?await extract(bundled):{})
  pack=await prime(saved)
 }).catch(()=>{})
 const prefs={ui:{volume:35,muted:false},gameplay:{volume:35,muted:true}}
 const valid=p=>Number.isInteger(p?.volume)&&p.volume>=0&&p.volume<=100&&typeof p.muted==='boolean'
 for(const bus of Object.keys(prefs)){
  try{
   const value=JSON.parse(localStorage.getItem('ww.sound.'+bus))
   if(valid(value))prefs[bus]=value
  }catch{}
 }
 function set(bus,value){
  if(!Object.hasOwn(prefs,bus)||!valid(value))return
  prefs[bus]={...value}
  if(bus==='ui')for(const v of voices)v.node.gain.value=value.muted?0:v.level*value.volume/100
  try{localStorage.setItem('ww.sound.'+bus,JSON.stringify(value))}catch{}
 }
 function unlock(){
  if(!ctx&&!loading)return
  try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}
 }
 async function prime(raw){
  const next={}
  let size=0
  for(const [id,clips] of Object.entries(raw)){
   requireOK(keys.includes(id)&&Array.isArray(clips)&&clips.length>0&&clips.length<=4)
   next[id]=[]
   ctx??=new AudioContext()
   for(const bytes of clips){
    requireOK(bytes instanceof ArrayBuffer&&bytes.byteLength<=524288)
    const buffer=await ctx.decodeAudioData(bytes.slice(0))
    size+=buffer.length*buffer.numberOfChannels*4
    requireOK(buffer.duration>0&&buffer.duration<=4&&buffer.numberOfChannels<=2&&size<=16*1024*1024)
    measure(buffer)
    next[id].push({buffer,level:calibrated(id.split('.')[0],buffer)})
   }
  }
  return next
 }
 async function replace(file){
  if(loading)return false
  loading=true
  try{
   if(file)unlock()
   await ready
   const next=file?await extract(file):{}
   const bank=await prime(next)
   await storage(next)
   for(const v of voices.splice(0))v.node.disconnect()
   pack=bank;index.clear()
   return true
  }catch{return false}finally{loading=false}
 }
 async function play(event,category,receipt){
  try{
   if(receipt){
    if(seen.has(receipt))return false
    seen.add(receipt)
    if(seen.size>512)seen.delete(seen.values().next().value)
   }
   const muted=()=>prefs.ui.muted||!prefs.ui.volume
   if(!ctx||muted()||loading||ctx.state!=='running')return false
   const id=Object.hasOwn(pack,event+'.'+category)?event+'.'+category:event
   if(!Object.hasOwn(pack,id))return false
   const now=performance.now()
   if(['focus','navigate'].includes(event)&&now-last<110)return false
   last=now
   const cycle=pack[id],n=index.get(id)??0,{buffer,level}=cycle[n]
   index.set(id,(n+1)%cycle.length)
   if(voices.length>=2)voices.shift().source.stop()
   const source=ctx.createBufferSource(),node=ctx.createGain()
   voices.push({source,node,level})
   source.onended=()=>{
    const pos=voices.findIndex(v=>v.source===source)
    if(pos>=0)voices.splice(pos,1)
    node.disconnect()
   }
   node.gain.value=level*prefs.ui.volume/100
   source.buffer=buffer;source.connect(node);node.connect(ctx.destination);source.start()
   return true
  }catch{return false}
 }
 return {ready,unlock,play,set,settings:bus=>({...prefs[bus]}),
  status:()=>Object.keys(pack).length?'Ready · local UI pack':'No local pack',
  install:async file=>requireOK(file&&await replace(file)),clear:async()=>requireOK(await replace(null))}
}
