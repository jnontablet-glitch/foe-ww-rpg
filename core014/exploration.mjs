// Apply the accepted C visibility masks to a different, authored edge graph.
import {check} from '../core013/codec.mjs'
import {route,preflight,reach,canOpen,clock} from '../core012c/reducer.mjs'
export {route,preflight,reach,canOpen,clock}
export const xy=id=>id.slice(1).split('.').map(Number)
export const id=(x,y)=>'c'+String(x).padStart(2,'0')+'.'+String(y).padStart(2,'0')
const axes=[[0,-1],[1,0],[0,1],[-1,0]]
export function masks(locale){
 const unique=new Map()
 for(const r of locale.visibility.allOf){
  const [x,y]=xy(r.origin)
  const relative=([u,v])=>[u-x,v-y]
  const target=relative(xy(r.target))
  const edges=r.requires.map(k=>k.slice(1).split('-').map(s=>relative(s.split('.').map(Number))))
  const previous=unique.get(target.join())
  if(previous)check(JSON.stringify(previous.edges)===JSON.stringify(edges))
  else unique.set(target.join(),{target,edges})
 }
 return {radius:Math.max(...locale.visibility.lines.map(r=>r.edges.length)),near:[...unique.values()]}
}
export function observe(G,mask,at,opened){
 const cells=new Set([at]),edges=new Set(),[x,y]=xy(at)
 const through=e=>e&&(e.sight||opened.includes(e.door))
 for(const [dx,dy] of axes){
  let a=at
  for(let i=1;i<=mask.radius;i++){
   const b=id(x+i*dx,y+i*dy),edge=G.get(a).get(b)
   if(!edge)break
   edges.add(edge)
   if(edge.kind==='solid'){cells.add(b);break}
   if(!through(edge))break
   cells.add(b);a=b
  }
 }
 const cell=([dx,dy])=>id(x+dx,y+dy)
 for(const r of mask.near)if(r.edges.every(([a,b])=>through(G.get(cell(a))?.get(cell(b)))))cells.add(cell(r.target))
 for(const a of cells)for(const [b,e] of G.get(a))if(cells.has(b))edges.add(e)
 return {cells,edges}
}
const worlds=new WeakMap()
export function geometry(site){
 if(worlds.has(site))return worlds.get(site)
 const {grid,resident,mask}=site,d=grid.door
 const C=new Map(),G=new Map(),E=new Map(),views=new Map()
 for(const [y,row] of grid.rows.entries())for(const [x,glyph] of [...row].entries()){
  C.set(id(x,y),{x,y,walkable:glyph!=='#',glyph})
  G.set(id(x,y),new Map())
 }
 for(const [a,{x,y,walkable}] of C)for(const [dx,dy] of axes){
  const b=id(x+dx,y+dy)
  if(!C.has(b))continue
  const key=[a,b].sort().join('-')
  const kind=!walkable||!C.get(b).walkable?'solid':d.ends.includes(a)&&d.ends.includes(b)?'door':'passage'
  if(!E.has(key))E.set(key,{id:key,ends:[a,b],kind,door:kind==='door'?d.id:null,
   sight:kind==='passage',passable:kind==='passage',interaction:kind==='passage'})
  G.get(a).set(b,E.get(key))
 }
 const officer={...resident,topics:[resident.topic],approaches:resident.approaches.map(cell=>({cell,edge:G.get(cell).get(resident.cell).id}))}
 const door=G.get(d.ends[0]).get(d.ends[1])
 const occupants=site.testActors?.map(r=>({...r,topics:[],approaches:[...G.get(r.cell)].filter(([,edge])=>edge.interaction).map(([cell,e])=>({cell,edge:e.id}))}))
 const w={C,G,E,door,officer,occupants,doors:new Map([[d.id,{...d,approaches:d.ends}]]),blocked:new Set(occupants?.map(o=>o.cell)??[resident.cell]),
  sight(at,opened){
   const key=at+opened.join()
   if(!views.has(key))views.set(key,observe(G,mask,at,opened))
   return views.get(key)
  }}
 worlds.set(site,w)
 return w
}
