"""Offline design specimens only. Reads review vectors, never a game store."""
import json
from pathlib import Path
K='STR PER END CHA INT AGI LCK'.split()
def dump(o):return json.dumps(o,indent=2,ensure_ascii=False)+'\n'
def known(x):return dict(state='known',value=x)
def meter(p):return dict(current=known(p[0]),capacity=known(p[1]))
def build(v):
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
        load=dict(grossLight=g['grossLight'],packedLight=bag['contentsLight'],ignoredLight=bag['ignoredLight'],chargedBulk=g['chargedBulk'],soft=g['soft'],hard=g['hard'])
        sheet=dict(name=x['name'],age=x['age'],sex=x['sex'],species=known(x['species']),level=known(y['level']),xp=known(y['xp']),leadership=known(y['leadership']),hp=meter(y['hp']),sp=meter_state(y),naturalCasting=known(y['natural']),caps=known(g['wallet']),load=known(load),ammo=[dict(label=f['ammo'],loaded=(f['feeds'] or 1)*f['each'],loose=f['loose'],total=f['total']) for f in g['feeds'] if 'ammo' in f])
        views[key]=dict(scores=s,afterAllocation=known(y['afterAllocation']),afterBackground=known(y['afterBackground']),sheet=sheet)
    t=lambda n:f'{n:032x}'
    cases={}
    def add(key,op,out,**args):
        ver='ww14.creator.2'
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
