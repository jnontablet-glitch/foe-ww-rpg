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
const meter=m=>m.current.state===m.capacity.state&&m.current.state!=='known'?val(m.current):val(m.current)+' / '+val(m.capacity)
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
 d.cartQuotes.length>0&&box('cart-lines',tag('Purchase lines'),d.cartQuotes.map(q=>quote(q.label,q.quote))),
 z.state==='known'?[row('Exact cart · caps',amount(z.value.exactCaps)),row('Charged',z.value.charged),
 row('Allowance used',z.value.allowanceUsed),row('Personal spend',z.value.personalUsed),row('Expires unused',z.value.expired)]:row('Cart',val(z)))
}
export function inventory(s){
 const linked=i=>{const item=s.items.find(t=>t.ordinal===i);return item?'#'+i+' '+item.label:'Unknown'}
 return box('',availability(s.equipmentSlots),row('Personal caps',val(s.caps)),s.load.state==='known'?load(s.load.value):row('Load',val(s.load)),
 s.ammo.length>0&&tag('Ammunition'),
 s.ammo.map(a=>box('card',el('b','',a.label),row('Loaded',a.loaded),row('Loose',a.loose),row('Total',a.total))),
 s.feeds.map(f=>row(cap(f.kind)+' · '+f.label,meter(f.rounds))),
 tag('Possessions · '+s.items.length),
 s.items.map(i=>detail('#'+i.ordinal+'  '+i.label+' ×'+i.quantity+' · '+i.origin,
 row('Unit',i.unit),row('Equipped',val(i.equipped,b=>b?'Yes':'No')),row('Condition',meter(i.condition)),
 row('Bulk',val(i.bulk)),row('Rarity',val(i.rarity)),i.handling.length>0&&row('Handling',i.handling.join(' / ')),
 i.projectileQuote.state!=='inapplicable'&&quote('Projectile price',i.projectileQuote,true),
 optional('Container',i.container,linked),optional('Feed',i.feed),optional('Installed',i.installed,linked),
 optional('Power cell',i.powerCell,linked),optional('Rounds',i.rounds,meter),optional('Charges',i.shots,meter))))
}
function load(l){
 return box('card',row('Carried',l.chargedBulk+' Bulk'),row('Soft / hard limit',l.soft+' / '+l.hard),
 row('Pack Hauler included',l.packHauler),row('Gross · Light',l.grossLight),row('Packed · Light',l.packedLight),row('Excluded · Light',l.ignoredLight))
}
export function sheet(s){
 const rows=rs=>rs.map(r=>box('card',el('b','',r.label),text(r.detail.replace(/\bLore(?=, deferred)/g,'Lore*'))))
 return box('sheet',sub(s.name),text([s.sex,s.age,val(s.species),val(s.background)].join(' · ')),
 stats([['HP',meter(s.hp)],['SP',val(s.sp,meter)],['Dodge DC',val(s.dodge)],['DT',val(s.dt)],['Actions',val(s.actions)],['Caps',val(s.caps)]]),
 s.rates.map(r=>row(cap(r.mode),val(r.feet)+' ft')),
 s.load.state==='known'&&row('Bulk · soft / hard',val(s.load,l=>l.chargedBulk+' · '+l.soft+' / '+l.hard)),
 row('Clumsy',val(s.clumsy)),row('Leadership · incl. self',val(s.leadership)),
 detail('Vitals & defenses',row('Level',val(s.level)),row('Lifetime XP',val(s.xp)),row('Body',val(s.body)),row('Size',val(s.size)),
 row('Natural casting',val(s.naturalCasting,String)),row('Dodge before load',val(s.preLoadDC)),s.rates.map(r=>[row(cap(r.mode)+' before load',val(r.preLoadFeet)),optional('Restriction',r.restriction)]),rows(s.defenses)),
 detail('SPECIAL',s.scores.map(r=>box('card',row(r.ability,val(r.raw)),row('Base modifier',val(r.baseMod)),row('Effective modifier',val(r.effectiveMod))))),
 detail('Skills',s.skills.map(k=>box('card',el('b','',k.label),row(val(k.tier),val(k.points)+' points'),row('Baseline',val(k.baseline)),k.effects.map(e=>row(e.label,e.detail))))),
 ['features','traits','perks','spells','effects','obligations'].map(k=>detail(cap(k)+' · '+s[k].length,k==='spells'&&learning(s),rows(s[k]))),
 detail('Equipment & ammunition',inventory(s)),s.incomplete.length>0&&text(s.incomplete.join(' ')))
}
