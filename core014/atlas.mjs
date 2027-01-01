// Only observed cells cross this boundary. The source can be a sparse
// per-floor store. It need not have a raster for the logical extent.
import {check,token} from '../core013/codec.mjs'
export const side=16,span=8
const code=(x,y)=>x+','+y
const index=n=>Math.floor(n/side)
const start=(n,max)=>Math.max(0,Math.min(index(n)-span/2,Math.ceil(max/side)-span))
export function project(source,x,y,base,previous){
 const {session,floor,revision,width,height}=source
 check(Number.isSafeInteger(x)&&Number.isSafeInteger(y))
 const from=previous&&previous.session===session&&previous.floor===floor&&
  previous.token===base&&revision>=previous.revision&&revision<=previous.revision+1?previous:null
 const left=start(x,width),top=start(y,height),chunks=new Map(),changed=[]
 for(let j=top;j<top+span&&j*side<height;j++)for(let i=left;i<left+span&&i*side<width;i++){
  let glyphs='',fog=''
  for(let v=0;v<side;v++)for(let u=0;u<side;u++){
   const a=i*side+u,b=j*side+v
   const t=a<width&&b<height?source.at(a,b):null
   glyphs+=t?t.glyph:' '
   fog+=!t?'0':t.visible?'2':'1'
  }
  if(!/[12]/.test(fog))continue
  const key=code(i,j),old=from?.chunks.get(key)
  const chunk={i,j,glyphs,fog}
  chunks.set(key,chunk)
  if(old?.glyphs!==glyphs||old.fog!==fog)changed.push(chunk)
 }
 // The live directory also retires empty and departed chunks.
 const page={token:token(),base:from?.token??null,floor,revision,width,height,left,top,live:[...chunks.keys()],changed}
 return {session,floor,revision,chunks,token:page.token,page}
}
export function applyPage(previous,page){
 const {base,changed,live,token,floor,revision,left,top,width,height}=page
 check(!base||previous?.token===base&&previous.floor===floor)
 check(live.length<=span*span&&changed.length<=live.length)
 const chunks=new Map()
 for(const key of live)chunks.set(key,base?previous.chunks.get(key):null)
 for(const part of changed){
  const {i,j,glyphs,fog}=part,key=code(i,j)
  check(chunks.has(key)&&glyphs.length===side*side&&fog.length===side*side)
  chunks.set(key,part)
 }
 check([...chunks.values()].every(Boolean))
 return {token,floor,revision,chunks,
  needs(x,y,rx,ry){
   const outside=(c,r,l,n)=>c-r<l*side&&l>0||c+r>(l+span)*side&&(l+span)*side<n
   return (outside(x,rx,left,width)||outside(y,ry,top,height))&&
    (start(x,width)!==left||start(y,height)!==top)
  },
  get(x,y){
   const part=chunks.get(code(index(x),index(y)))
   if(!part)return
   const n=(y%side)*side+x%side
   if(part.fog[n]!=='0')return {glyph:part.glyphs[n],visible:part.fog[n]==='2'}
  }}
}
