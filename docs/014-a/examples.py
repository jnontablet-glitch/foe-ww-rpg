"""Offline design specimens only. Reads review vectors, never a game store."""
import json
from pathlib import Path
K='STR PER END CHA INT AGI LCK'.split()
def dump(o):return json.dumps(o,indent=2,ensure_ascii=False)+'\n'
def known(x):return dict(state='known',value=x)
def meter(p):return dict(current=known(p[0]),capacity=known(p[1]))
from fractions import Fraction
def amount(value):
    f=Fraction(value)
    return dict(numerator=f.numerator,denominator=f.denominator)
def budget(value):
    return dict(key='debtor.goods',label='Goods and tools',unit='caps',available=known(amount(75)),used=known(amount(value)),remaining=known(amount(75-value)))
def build(v):
    darts={'1429':'Unloaded Dart','1431':'Debilitant Dart','1433':'Venom Dart','1435':'Paralytic Dart'}
    views={}
    for key,row in v['positive'].items():
        x,y=row['input'],row['expected']
        e,g=x['evidence'],y['gear']
        s=dict(method=x['method'],remaining=y['remaining'])
        if s['method']=='roll':
            s.update(initial=e['initial'],replacements=[dict(ability=a,faces=f) for a,f in e['rerolls']],base=y['base'])
        else:
            s.update(initialPool=10,canAdd=[a for a,r in zip(K,y['afterAllocation']) if r<=18 and s['remaining']],canRefund=[a for a,r in zip(K,y['afterAllocation']) if r>=3])
        bag=g['saddlebags']
        load=dict(packHauler=g.get('packHauler',0),grossLight=g['grossLight'],packedLight=bag['contentsLight'],ignoredLight=bag['ignoredLight'],chargedBulk=g['chargedBulk'],soft=g['soft'],hard=g['hard'])
        sheet=dict(name=x['name'],age=x['age'],sex=x['sex'],species=known(x['species']),level=known(y['level']),xp=known(y['xp']),leadership=known(y['leadership']),hp=meter(y['hp']),sp=meter_state(y),naturalCasting=known(y['natural']),caps=known(g['wallet']),load=known(load))
        families=dict(g['ammoByFamily'])
        loaded={}; rows=[]; cells={}
        for f in g['feeds']:
            if 'cell' in f:
                label=f['cell']
                cells[label]=cells.get(label,0)+f['installed']+f['spare']
                continue
            a=darts[str(f['variant'])] if f['ammo']=='Dart' else f['ammo']
            for _ in range(f['feeds'] or 1):
                loaded[a]=loaded.get(a,0)+f['loadedEach']
                rows.append(dict(kind=f['kind'],label=a,rounds=meter([f['loadedEach'],f['capacity']])))
        # Validate every installation before excluding the cell family from projectile summaries.
        for label,count in cells.items():
            if families.pop(label,None)!=count:raise ValueError('cell balance')
        if 'dartBalances' in g:
            assert families.pop('Dart')==sum(b['loaded']+b['loose'] for b in g['dartBalances'].values())
            for ref,b in g['dartBalances'].items():
                assert loaded.get(darts[ref],0)==b['loaded']
                families[darts[ref]]=b['loaded']+b['loose']
        sheet.update(feeds=rows,ammo=[dict(label=a,loaded=loaded.get(a,0),loose=n-loaded.get(a,0),total=n) for a,n in families.items()],
            dodge=known(g['dc']),preLoadDC=known(g['preLoadDC']),clumsy=known(y['clumsy']),
            rates=[dict(mode=m,preLoadFeet=known(u),feet=known(t),restriction=known('Encumbered') if y['clumsy'] else dict(state='inapplicable')) for m,u,t in zip(['ground','flight'],y['preLoadSpeeds'],y['speeds'])])
        cost=known(dict(exactCaps=amount(Fraction(g['exactHundredths'],100)),exactHundredths=g['exactHundredths'],charged=g['spent'],allowanceUsed=800-g['expired'],personalUsed=max(0,g['spent']-800),expired=g['expired']))
        views[key]=dict(scores=s,budgets=[budget(g['goodsGrant']['value'])] if 'goodsGrant' in g else [],settlement=cost,afterAllocation=known(y['afterAllocation']),afterBackground=known(y['afterBackground']),sheet=sheet)
    t=lambda n:f'{n:032x}'
    cases={}
    def add(key,op,out,**args):
        ver='ww14.creator.3'
        r=dict(version=ver,ok=False,error=out) if isinstance(out,str) else dict(version=ver,op=op,ok=True,result=out)
        cases[key]=dict(request=dict(version=ver,command=dict(op=op,**args)),response=r)
    stamp=dict(draft=t(1),rev=7)
    add('fourth','Reroll','invalid',**stamp,ability='STR',requestId=t(2))
    add('stale','Replace','stale',**stamp,proposal=t(3),requestId=t(4))
    add('doa','Reroll',dict(draft=t(5),rev=4,name='Sample',status='deadOnArrival',permitted=['Restart','Cancel']),draft=t(5),rev=3,ability='END',requestId=t(6))
    add('unready','Complete','pending',**stamp,review=t(7),requestId=t(8))
    source=dict(kind='session',completion=t(9))
    add('decline','DecideSave',dict(saved=False,source=source),completion=t(9),save=False,requestId=t(10))
    cases['lostAck']=cases['decline']
    entry=dict(entry=t(11),edition=1,displayCode='#1',name='Juniper',species='Unicorn',background='Doctor',archived=False,actions=['ReadStarter','Select','Archive'])
    add('alternativeYes','DecideSave',dict(saved=True,entry=entry,libraryRev=1),completion=t(9),save=True,libraryRev=0,requestId=t(12))
    add('missingLocale','Select','blockedStart',libraryRev=0,source=source)
    add('release','Release',dict(released=True),completion=t(9),requestId=t(13))
    add('released','Select','unavailable',libraryRev=0,source=source)
    add('abort','Start','storage',libraryRev=0,selection=t(14),requestId=t(15))
    add('abandon','Cancel',dict(draft=t(1),rev=8),**stamp,requestId=t(16))
    return dict(projections=views,independentExchanges=cases)
def meter_state(y):
    return known(meter(y['sp'])) if y['natural'] else dict(state='inapplicable')
