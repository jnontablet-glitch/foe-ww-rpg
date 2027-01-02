import {preload} from './media.mjs'
function requireOK(value){if(!value)throw Error('cue')}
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

export function createAudio(){
 let ctx,pack={},last=-Infinity,loading=false
 const voices=[],seen=new Set(),index=new Map()
 const ready=preload(mediaBank).then(async saved=>{pack=await prime(saved)}).catch(()=>{})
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

  try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}
 }
 async function prime(raw){
  const next={}
  let size=0
  for(const [id,clips] of Object.entries(raw)){
   requireOK(Object.hasOwn(mediaBank.ui,id)&&Array.isArray(clips)&&clips.length>0&&clips.length<=4)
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
  status:()=>Object.keys(pack).length?'Ready · bundled UI sounds':'No local pack'}
}
