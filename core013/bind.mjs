import {check} from './codec.mjs'
export function bindWorld(base,d){
 const svc=base.service
 svc.validate(d,base)
 const entities=new Map(),blocked=new Set()
 function actor(o){
  const a=svc.bind(d,o.id),def=svc.resolve(a.definition)
  return {...o,cell:a.placement.cell,name:def.name,description:def.description,instance:a.id}
 }
 const player=actor(base.player)
 for(const o of base.entities.values()){
  const x=o.topics?actor(o):o
  entities.set(x.id,x)
  if(x.blocks!==false){check(!blocked.has(x.cell));blocked.add(x.cell)}
 }
 check(!blocked.has(player.cell))
 const speed=svc.derive(d,d.main).groundFeet.value
 check(Number.isInteger(speed)&&speed>0)
 return {...base,entities,blocked,player,speed}
}
