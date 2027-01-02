import {check,digest} from '../../core013/codec.mjs'
export async function joinCatalog(c,raw,hashes){
 const hash=await digest(raw)
 check(hash==='910bb98dacb65c51e9f32c5acfb836dfa019631e2ba09db84132916b7758d2ef')
 const d=JSON.parse(raw)
 hashes['015.catalog']=hash
 for(const [key,row] of Object.entries(d.items))c.items[key].displayName=row.label
 for(const [key,row] of Object.entries(d.spells))c.spells[key].displayName=row.label
 const stock=Object.fromEntries(c.pools.caravanKeys.filter(id=>typeof id==='number').map(id=>['i'+id,id]))
 for(const [key,a] of Object.entries(d.ammo)){
  check(d.allow[a.family].includes(key)&&c.pools.caravanKeys.includes(a.parent))
  stock[key]=key
 }
 for(const [key,m] of Object.entries(d.magazines)){
  check(m.compatible.every(id=>d.feeds[id].magazines.includes(key)))
  stock[key]=key
 }
 for(const [id,f] of Object.entries(d.feeds)){
  const source=c.ammo.feedRules[id]
  if(f.defaultMagazine)check(d.magazines[f.defaultMagazine].capacity===source.capacity)
  if(f.options)check(f.options.every(k=>d.ammo[k].family===source.ammo))
 }
 check(Object.keys(stock).length===659)
 c.inventory={...d,stock}
}
