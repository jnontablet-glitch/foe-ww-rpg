"""Offline integration probes. Preserve 03 results, join 05 serials, emit only existing public fields."""
from examples import build,known,meter,dump
from copy import deepcopy
from collections import Counter
from pathlib import Path
import json,runpy,re,itertools
DART=['Unloaded Dart','Debilitant Dart','Venom Dart','Paralytic Dart']
VAR=[1429,1431,1433,1435]
RIFLE='DMT Chemical Dart Rifle'
HVP='Bongowe ZPG-R'
CELL='3.5MW ZL TaliCell'
def require(test):
    if not test:raise ValueError('issuance mismatch')
def label(c,i):
    return c['items'][str(i)]['header'].split('Cost:')[0].strip('> -—\t')
def project(rows,gear,c):
    # Scoped excerpts, so unrelated personal items are omitted. Reindex references, never expose a seed ID.
    picked=sorted((x for x in rows if x['slot'].startswith(('draw.','purchase.'))),key=lambda x:x['slot'])
    local={x['serial']:n for n,x in enumerate(picked,1)}
    na=dict(state='inapplicable');unknown=dict(state='unknown')
    blank=dict(current=na,capacity=na)
    out=[]
    for x in picked:
        d=x['data'];item=d['item']
        text=label(c,item) if item.isdigit() else item
        feed=label(c,d['variant']) if 'variant' in d else d.get('ammo')
        out.append(dict(ordinal=local[x['serial']],label=text,quantity=d['count'],unit='item',
            equipped=known(d['installed']) if 'installed' in d else unknown,
            condition=meter(gear['fullDurability'][item]) if item in gear['fullDurability'] else blank,
            feed=known(feed) if feed else na,container=unknown,
            installed=known(local[d['projectile']]) if 'projectile' in d else na,
            powerCell=known(local[d['cell']]) if 'cell' in d else na,
            rounds=known(meter([d['rounds'],d['capacity']])) if 'rounds' in d else na,
            shots=known(meter([d['charges'],d['charges']])) if 'charges' in d else na,
            handling=gear['handling'].get(item,[]),bulk=unknown,rarity=unknown,origin=x['origin']))
    return out

def ledger(rows,draws,cart,refs):
    # Expected joins come from individual receipt positions, never from generated output order.
    slots={r['slot']:r for r in rows}
    require(len(slots)==len(rows)==len({r['serial'] for r in rows}))
    expect={}
    for i,(_,code) in enumerate(draws):
        if i and draws[i-1][1]==1606:continue
        root=f'draw.{i}'
        data=dict(item=str(code),count=1)
        if code==1606:
            variant=draws[i+1][1]
            data.update(variant=variant,ammoRef=refs[str(variant)]['ref'],rounds=5,capacity=5)
        if code in VAR:data.update(ref=refs[str(code)]['ref'])
        if code==1871:
            cell=root+'.cell';mag=root+'.feed.0'
            require(cell in slots and mag in slots)
            data.update(cell=slots[cell]['serial'],projectile=slots[mag]['serial'])
            expect[cell]=dict(item=CELL,count=1,charges=160)
            expect[mag]=dict(item='magazine',count=1,ammo='2mm HVP',installed=True,rounds=20,capacity=20)
        expect[root]=data
    for code,count in cart.items():
        expect['purchase.'+code]=dict(item=code,count=count,ref=refs[code]['ref'])
    require(set(expect)=={k for k in slots if k.startswith(('draw.','purchase.'))})
    for k,d in expect.items():
        require(slots[k]['data']==d and slots[k]['origin']==('purchase' if k.startswith('purchase.') else 'kit'))
    require(all(r['slot'] in expect or r['data']['item'] in ('1274','1173','1228','2703','pf2e.2704') for r in rows))

def public_check(k,s):
    items=s['items'];feeds=s['feeds'];ammo=s['ammo']
    require(not re.search('serial|receipt|ammoRef|review[.]|draw[.]|campaign|holder|owner|creditHalfUnits|slot|digest|[0-9a-f]{32}',dump(s),re.I))
    loc={x['ordinal']:x for x in items}
    require(len(loc)==len(items) and all(x['quantity']==1 for x in items))
    if k=='dual':
        require(Counter(x['label'] for x in items)=={HVP:2,CELL:2,'magazine':2})
        require(feeds==[dict(kind='magazine',label='2mm HVP',rounds=meter([20,20]))]*2)
        require(ammo==[dict(label='2mm HVP',loaded=40,loose=0,total=40)])
        used=set()
        for x in items:
            if x['label']!=HVP:continue
            a,b=x['powerCell']['value'],x['installed']['value']
            require(loc[a]['label']==CELL and loc[a]['shots']==known(meter([160,160])))
            require(loc[b]['label']=='magazine' and loc[b]['feed']==known('2mm HVP') and loc[b]['rounds']==known(meter([20,20])))
            used.update([a,b])
        require(len(used)==4)
        return
    names=[DART[int(i)] for i in k[4:]] if k.startswith('pair') else ([DART[1]] if k=='paid' else [])
    require(feeds==[dict(kind='internal',label=n,rounds=meter([5,5])) for n in names])
    guns=[x for x in items if x['label']==RIFLE]
    require([x['feed']['value'] for x in guns]==names and all(x['rounds']==known(meter([5,5])) for x in guns))
    balances=Counter(names);loose=0 if names and k!='paid' else (1 if k=='paid' else 3)
    if loose:balances[DART[0]]+=0
    expected={n:(5*b,loose if n==DART[0] else 0) for n,b in balances.items()}
    require(len(ammo)==len(expected) and {a['label']:(a['loaded'],a['loose']) for a in ammo}==expected)
    require(all(a['total']==sum(expected[a['label']]) for a in ammo))
    if k.startswith('pair'):require(len(items)==2)
    if k=='paid':
        require(len(items)==3 and {(x['label'],x['origin']) for x in items}=={(RIFLE,'kit'),('Healing Potion','kit'),(DART[0],'purchase')})
    if k=='split':require(Counter((x['label'],x['origin']) for x in items)=={(DART[0],'kit'):2,(DART[0],'purchase'):1})

def run(inputs,world):
    rules=runpy.run_path(str(next(inputs.glob('*RULES-Check*'))))
    cases=world['regression']
    draws={f'pair{i}{j}':[106,i,106,j] for i,j in itertools.product(range(4),repeat=2)}
    draws.update(paid=[106,1,13],dual=[415,415],split=[71,71])
    assert draws.keys()<=cases.keys()
    result={}
    for k,indices in draws.items():
        x=cases[k]['input'];cart={'1429':1} if k in ['paid','split'] else {}
        require(x['draws']==indices and x['cart']==cart)
        y=rules['start'](deepcopy(x));g=y['gear']
        require(json.loads(json.dumps(y))==cases[k]['expected'])
        require(g['spent']==(2 if cart else 0))
        rows=world['seeds'][k]
        def validate(r):ledger(r,g['draws'],cart,world['dartRefs'])
        validate(rows);validate(rows[::-1])
        s=build({'positive':{k:cases[k]}})['projections'][k]['sheet']
        excerpt=dict(items=project(rows,g,rules['C']),feeds=s['feeds'],ammo=s['ammo'])
        assert excerpt['items']==project(rows[::-1],g,rules['C'])
        public_check(k,excerpt);result[k]=excerpt
        def reject(fn,arg):
            try:fn(arg)
            except ValueError:return
            raise AssertionError('accepted corrupt '+k)
        bad=deepcopy(rows);bad[-1]['serial']=bad[0]['serial'];reject(validate,bad)
        bad=deepcopy(rows);bad[-1]['slot']=bad[0]['slot'];reject(validate,bad)
        bad=deepcopy(excerpt);bad['items'][0]['receipt']='private';reject(lambda b:public_check(k,b),bad)
        bad=deepcopy(rows);target=next(r for r in bad if r['slot']=='draw.0')
        if k=='dual':
            target['data']['cell']=next(r for r in bad if r['slot']=='draw.1.cell')['serial']
            for delta in [-1,1]:
                wrong=deepcopy(cases[k]);wrong['expected']['gear']['ammoByFamily'][CELL]+=delta
                reject(build,{'positive':{k:wrong}})
        elif k=='paid':
            purchase=next(r for r in bad if r['slot']=='purchase.1429')
            next(r for r in bad if r['slot']=='draw.2')['data']['ref']=purchase['data'].pop('ref')
        elif k=='split':target['origin']='purchase'
        else:target['data']['count']=2
        reject(validate,bad)
    return result
