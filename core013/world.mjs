import {check,parse,canon,digest,bytes} from './codec.mjs'
export const localeHash='e69ea550a8ab6dabc6033f68eff47009884d71eefda5b426a62ccad3c6ccfc51'
export async function loadLocale(raw){
 check(raw instanceof Uint8Array&&raw.length<=8<<20&&await digest(raw)===localeHash)
 const text=new TextDecoder('utf-8',{fatal:true}).decode(raw)
 const d=parse(text,8<<20,true,{left:1048576})
 check(canon(d)===text&&d.version==='ww12.locale.1'&&d.grid.context==='settlement'&&d.grid.cellFeet===5)
 // Exact byte allowlist also fixes all editorial field sets, signatures and counts.
 const C=new Map(),E=new Map(),G=new Map(),at=new Map(),ids=new Set(),blocked=new Set()
 const doors=new Map(d.doors.map(x=>[x.id,x])),entities=new Map()
 function id(k){check(/^[A-Za-z][A-Za-z0-9._-]{0,63}$/.test(k)&&!ids.has(k));ids.add(k)}
 const direction=(a,b)=>['N','E','S','W'][['0,-1','1,0','0,1','-1,0'].indexOf([C.get(b).x-C.get(a).x,C.get(b).y-C.get(a).y].join())]
 for(const c of d.terrain){
  id(c.id);const key=[c.x,c.y].join()
  check(!at.has(key)&&c.x>=0&&c.x<d.grid.width&&c.y>=0&&c.y<d.grid.height)
  at.set(key,c.id);C.set(c.id,c);G.set(c.id,new Map())
 }
 for(const e of d.edges){
  id(e.id);const [a,b]=e.ends
  check(direction(a,b)&&!G.get(a).has(b)&&e.passable===(e.kind==='passage'))
  E.set(e.id,e);G.get(a).set(b,e);G.get(b).set(a,e)
 }
 for(const [a,m] of G)G.set(a,new Map([...m].sort(([b],[c])=>'NESW'.indexOf(direction(a,b))-'NESW'.indexOf(direction(a,c)))))
 for(const door of d.doors){
  id(door.id);check(E.get(door.edge).door===door.id&&door.cleared&&door.operable&&!door.locked&&door.openedPreviously&&!door.open)
 }
 const player=d.actors.find(o=>o.controlled)
 check(player.cell===d.grid.entry&&d.actors.filter(o=>o.controlled).length===1)
 for(const o of [...d.actors,...d.objects]){
  id(o.id);check(C.get(o.cell).walkable&&o.approaches.length<=4)
  if(o.controlled)continue
  entities.set(o.id,o)
  if(o.blocks!==false){check(!blocked.has(o.cell));blocked.add(o.cell)}
  for(const p of o.approaches){
   const edge=G.get(o.cell).get(p.cell)
   check(edge.id===p.edge&&edge.interaction)
  }
  for(const t of o.topics??[]){id(t.id);id(t.replyKey);check(bytes(t.answer).length<=2048)}
 }
 const rays=new Map(),near=new Map()
 function add(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
 for(const r of d.visibility.lines){
  let a=r.origin
  add(rays,a,r.edges.map(k=>{
   const e=E.get(k);check(e.ends.includes(a));a=e.ends.find(b=>b!==a);return [e,a]
  }))
 }
 for(const r of d.visibility.allOf)add(near,r.origin,r)
 function sight(a,opened){
  const cells=new Set([a]),edges=new Set()
  const through=e=>e.sight||opened.includes(e.door)
  for(const ray of rays.get(a)??[])for(const [e,b] of ray){
   edges.add(e)
   if(e.kind==='solid'){cells.add(b);break}
   if(!through(e))break
   cells.add(b)
  }
  for(const r of near.get(a)??[])if(r.requires.every(k=>through(E.get(k))))cells.add(r.target)
  for(const b of cells)for(const [c,e] of G.get(b))if(cells.has(c))edges.add(e)
  return {cells,edges}
 }
 check(!blocked.has(player.cell))
 return {d,C,E,G,doors,entities,blocked,player,sight,direction}
}
