// Sound is a local presentation effect. No event carries actor, campaign or request data.
export function cue(kind,category,receipt){
 try{Promise.resolve(globalThis.wwAudio?.play(kind,category,receipt)).catch(()=>{})}catch{}
}
for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{
 if(e.isTrusted)try{Promise.resolve(globalThis.wwAudio?.unlock()).catch(()=>{})}catch{}
},{capture:true})
// Only intentional changes of control get a focus click. Ignore synthetic
// focus restoration, drag, touch compatibility events and stationary rerenders.
let lastControl,keyboard=false
function focusCue(target){
 const control=target.closest('button:enabled,summary,input:enabled,select:enabled')
 if(control===lastControl)return
 lastControl=control
 if(control&&!control.closest('.map canvas,.terrain'))cue('focus')
}
document.addEventListener('pointerdown',()=>{keyboard=false},true)
document.addEventListener('pointermove',e=>{
 if(!e.isTrusted||e.pointerType!=='mouse'||e.buttons||!(e.movementX||e.movementY))return
 keyboard=false;focusCue(e.target)
})
document.addEventListener('keydown',e=>{
 keyboard=e.isTrusted&&!e.repeat&&['Tab','ArrowUp','ArrowDown','ArrowRight'].includes(e.key)
},true)
document.addEventListener('focusin',e=>{
 if(keyboard){keyboard=false;focusCue(e.target)}
})
document.addEventListener('keyup',()=>{keyboard=false},true)
export const display=x=>String(x).replace(/^>\s*/,'').replace(/\s+/g,' ').trim()
// Public projections only. Never attach request objects or opaque handles to elements.
export function el(tag,cls,...children){
 const n=document.createElement(tag)
 if(cls)n.className=cls
 n.append(...children.flat(Infinity).filter(x=>x!=null&&x!==false))
 return n
}
export const box=(cls,...a)=>el('div',cls,...a)
export const tag=x=>el('span','tag',x)
export const text=x=>el('p','',x)
export const title=x=>el('h1','',x)
export const sub=x=>el('h2','',x)
export const row=(x,y)=>box('between',el('span','',x),el('strong','',y))
export const warning=x=>box('warn',x)
export const detail=(label,...content)=>el('details','',el('summary','',label),...content)
export const cap=s=>s.charAt(0).toUpperCase()+s.slice(1)
export const amount=a=>a.denominator===1?String(a.numerator):a.numerator+'/'+a.denominator
export const val=(p,f=String)=>p.state==='known'?f(p.value):cap(p.state)
export const meter=m=>m.current.state===m.capacity.state&&m.current.state!=='known'?val(m.current):val(m.current)+' / '+val(m.capacity)
const optional=(k,p,f=String)=>p.state!=='inapplicable'&&row(k,val(p,f))
const stats=items=>box('stats',items.map(([k,v])=>box('',el('small','',k),el('b','',v))))
export const rates=s=>s.rates.map(r=>cap(r.mode)+' '+val(r.feet)+' ft').join(' · ')
// Only place the decimal point when an exact hundredths representation exists.
export function price({caps,exactHundredths:h}){
 if(h===null)return caps.numerator+'/'+caps.denominator+' caps'
 const digits=String(h).replace(/^-/,'').padStart(3,'0')
 return (h<0?'-':'')+digits.slice(0,-2)+'.'+digits.slice(-2)+' caps'
}
function quote(label,q,full=false){
 if(q.state!=='known')return row(label,val(q))
 const v=q.value
 return box('card quote',el('b','',label),
  row('Per '+v.basis,price(v.unit)),row('Quantity',v.quantity),
  row(full?'Full feed · reference only':'Line total',price(v.total)))
}
export function learning(s){
 if(!s.learningQuotes.length)return null
 return box('card learning',tag('Learning costs'),s.learningQuotes.map(q=>
  row(q.label.replace(/^>\s*/,''),val(q.cost,n=>n+' SP'))))
}
export function learningBalance(d){
 const b=d.budgets.find(b=>b.key==='learning')
 if(!b)return null
 const show=q=>val(q,n=>amount(n)+' '+b.unit)
 const used=b.used.state==='known'&&b.available.state==='known'
  ?row('Used',amount(b.used.value)+' of '+show(b.available))
  :[row('Used',show(b.used)),row('Available',show(b.available))]
 return box('card learning-balance',tag(b.label),
  used,row('Remaining',show(b.remaining)))
}
function availability(slots){
 const status=b=>b?'Available':'Unavailable'
 return slots.state==='known'?box('card slots',tag('Equipment slots'),
  row('Wing slot',status(slots.value.wing)),row('Armor slot',status(slots.value.armor)),
  row('Weapon mounts',slots.value.mounts)):row('Equipment slots',val(slots))
}
export function budgets(d){
 const z=d.settlement
 return box('card',tag('Balances'),learningBalance(d),d.budgets.filter(b=>b.key!=='learning').map(b=>detail(b.label+' · '+val(b.remaining,amount)+' '+b.unit+' left',
  row('Available',val(b.available,amount)),row('Used',val(b.used,amount)))),
 d.cartQuotes.length>0&&box('cart-lines',tag('Purchase lines'),d.cartQuotes.map(q=>quote(display(q.label),q.quote))),
 z.state==='known'?[row('Exact cart · caps',amount(z.value.exactCaps)),row('Charged',z.value.charged),
 row('Allowance used',z.value.allowanceUsed),row('Personal spend',z.value.personalUsed),row('Expires unused',z.value.expired)]:row('Cart',val(z)))
}
function grouped(records,render){
 const groups=new Map()
 for(const r of records){
  const k=r.school||r.category||r.group||''
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(r)
 }
 return Array.from(groups,([name,items])=>[name&&tag(name),render(items)])
}
export function inventory(s){
 const rows=s.inventoryRows??s.items
 const linked=i=>{const item=s.items.find(t=>t.ordinal===i);return item?'#'+i+' '+display(item.label):'Unknown'}
 return box('',availability(s.equipmentSlots),row('Personal caps',val(s.caps)),s.load.state==='known'?load(s.load.value):row('Load',val(s.load)),
 s.ammo.length>0&&tag('Ammunition'),
 s.ammo.map(a=>box('card',el('b','',display(a.label)),row('Loaded',a.loaded),row('Loose',a.loose),row('Total',a.total))),
 s.feeds.map(f=>row(cap(f.kind)+' · '+display(f.label),meter(f.rounds))),
 tag('Possessions · '+rows.length),
 grouped(rows,items=>items.map(i=>detail((i.ordinal==null?'':'#'+i.ordinal+'  ')+display(i.label)+' ×'+i.quantity+' · '+i.origin,i.detail&&text(i.detail),
 row('Unit',i.unit),row('Equipped',val(i.equipped,b=>b?'Yes':'No')),row('Condition',meter(i.condition)),
 row('Bulk',val(i.bulk)),row('Rarity',val(i.rarity)),i.handling.length>0&&row('Handling',i.handling.join(' / ')),
 i.projectileQuote.state!=='inapplicable'&&quote('Projectile price',i.projectileQuote,true),
 optional('Container',i.container,linked),optional('Feed',i.feed),optional('Installed',i.installed,linked),
 optional('Power cell',i.powerCell,linked),optional('Rounds',i.rounds,meter),optional('Charges',i.shots,meter)))))
}
function load(l){
 return box('card',row('Carried',l.chargedBulk+' Bulk'),row('Soft / hard limit',l.soft+' / '+l.hard),
 row('Pack Hauler included',l.packHauler),row('Gross · Light',l.grossLight),row('Packed · Light',l.packedLight),row('Excluded · Light',l.ignoredLight))
}
function sheetTable(label,head,rows){
 const cell=(name,value)=>el(name,'',value)
 return el('table','summary-table',el('caption','',label),
  el('thead','',el('tr','',head.map(x=>cell('th',x)))),
  el('tbody','',rows.map(row=>el('tr','',row.map((x,i)=>cell(i?'td':'th',x))))))
}
export function sheet(s){
 const rows=rs=>rs.map(r=>box('card',el('b','',display(r.label)),text(r.detail.replace(/\bLore(?=, deferred)/g,'Lore*'))))
 const tabs=box('sheet-tabs'),body=box('sheet-page')
 const root=box('sheet',sub(s.name),text([s.sex,s.age,val(s.species),val(s.background)].join(' · ')),tabs,body)
 const pages={
 'General Info':()=>[
 stats([['HP',meter(s.hp)],['SP',val(s.sp,meter)],['Dodge DC',val(s.dodge)],['DT',val(s.dt)],['Actions',val(s.actions)],['Caps',val(s.caps)]]),
 s.rates.map(r=>row(cap(r.mode),val(r.feet)+' ft')),
 s.load.state==='known'&&row('Bulk · soft / hard',val(s.load,l=>l.chargedBulk+' · '+l.soft+' / '+l.hard)),
 row('Clumsy',val(s.clumsy)),row('Leadership · incl. self',val(s.leadership)),
 detail('Vitals & defenses',row('Level',val(s.level)),row('Lifetime XP',val(s.xp)),row('Body',val(s.body)),row('Size',val(s.size)),
 row('Natural casting',val(s.naturalCasting,String)),row('Dodge before load',val(s.preLoadDC)),s.rates.map(r=>[row(cap(r.mode)+' before load',val(r.preLoadFeet)),optional('Restriction',r.restriction)]),rows(s.defenses)),
 box('summary-tables',
  sheetTable('SPECIAL',['Ability','Base','Total mod'],s.scores.map(r=>[r.ability,val(r.raw),val(r.effectiveMod)])),
  sheetTable('Skills',['Skill','Rank','Pts','Check'],s.skills.map(k=>[k.label,val(k.tier),val(k.points),
   k.effects.find(e=>e.label==='Check')?.detail??val(k.baseline)]))),
 ['traits','features','perks','effects'].map(k=>detail((k==='features'?'Feats & features':cap(k))+' · '+s[k].length,rows(s[k]))),
 s.incomplete.length>0&&text(s.incomplete.join(' '))],
 Inventory:()=>[inventory(s)],
 Magic:()=>[row('SP',val(s.sp,meter)),learning(s),s.spells.length?grouped(s.spells,rows):text('No known spells.')],
 Journal:()=>[s.obligations.length?rows(s.obligations):text('No recorded obligations.')]
 }
 function open(page){
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===page))
  body.replaceChildren(...pages[page]().flat(Infinity).filter(Boolean))
  body.scrollTop=0
 }
 for(const page of Object.keys(pages)){
  const b=el('button','',page);b.type='button'
  b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true'){open(page);cue('page')}}
  tabs.append(b)
 }
 open('General Info')
 return root
}

// 04 visual vocabulary. All positions and radii are in viewport CSS pixels.
// The caller supplies known glyphs, observed actors and the authorized path.
export function fieldInk(ctx,size){
 const half=size/2
 ctx.textAlign='center';ctx.textBaseline='middle'
 const font='600 '+Math.round(size*.61)+'px monospace'
 function print(glyph,x,y,color){
  ctx.font=font;ctx.fillStyle=color
  ctx.fillText(glyph,x,y+1)
 }
 function bracket(x,y,color,inset){
  const r=half-inset
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath()
  for(const i of [-1,1])for(const j of [-1,1]){
   ctx.moveTo(x+i*r,y+j*r*.49);ctx.lineTo(x+i*r,y+j*r);ctx.lineTo(x+i*r*.49,y+j*r)
  }
  ctx.stroke()
 }
 return {
  ground(x,y,t,covered){
   ctx.fillStyle=t.visible?(t.glyph==='#'?'#214735':'#102d22'):'#0b1d17'
   ctx.fillRect(Math.round(x-half),Math.round(y-half),size,size)
   if(!covered)print(t.glyph,x,y,t.visible?'#aacfb5':'#688778')
  },
  actor(x,y,glyph,self){
   ctx.fillStyle=self?'#dcff86':'#ffca78'
   ctx.beginPath();ctx.arc(x,y,size*.42,0,2*Math.PI);ctx.fill()
   print(glyph,x,y,'#081610')
  },
  door(x,y,d){
   ctx.fillStyle='#16251a'
   ctx.fillRect(x-size*.29,y-size*.32,size*.58,size*.64)
   print(d.open?'/':'+',x,y,d.visible?'#ffd38c':'#927f67')
  },
  route(x,y,glyph){
   ctx.fillStyle='#31563c';ctx.fillRect(Math.round(x-half),Math.round(y-half),size,size)
   print(glyph,x,y,'#f2ffcd')
  },
  cursor(x,y){bracket(x,y,'#e4ff91',1)},
  hover(x,y){bracket(x,y,'#91e4df',4)}
 }
}
