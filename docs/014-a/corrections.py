"""02 review assertions. No product services or simulated QA approval."""
from copy import deepcopy
from fractions import Fraction
from math import ceil
from itertools import product
from pathlib import Path
import json,runpy

def check(inputs,v,views):
    rules=runpy.run_path(str(next(inputs.glob('*RULES-Check*'))))
    start=rules['start']
    cases=v['positive']
    def trial(k,**edits):
        return start(dict(deepcopy(cases[k]['input']),**edits))
    def refuse(k,reason,**edits):
        before=deepcopy(cases[k])
        try:trial(k,**edits)
        except ValueError as e:assert str(e)==reason,(k,e)
        else:raise AssertionError(k)
        assert cases[k]==before and trial(k)==before['expected']
    def limits(s,d,h,p):
        base=(s-10)//2
        return [int(Fraction(3 if d else 2,2)*(base+n))+(s//4 if p==482 else 0)+5*h for n in [5,10]]
    thresholds={(s,d,h,p):a for s,d,h,p,a in v['thresholdCases']}
    assert len(thresholds)==40
    for row in product([15,16,19,20,22],[False,True],[False,True],[None,482]):
        assert thresholds[row]==limits(*row)
    for k,r in cases.items():
        y=r['expected'];s=y['raw'][0];x=r['input'];load=views[k]['sheet']['load']['value']
        assert [load['soft'],load['hard']]==limits(s,x['species']=='Donkey',538 in x['traits'],y['perk'])
        assert load['packHauler']==(s//4 if x['background']==477 else 0)
    assert len(v['oldCaravans'])==9
    for k in v['oldCaravans']:
        g=trial(k)['gear']
        assert (g['soft'],g['hard'])==(16,23)
    for n in (1,9,12,13,14,17,9):
        k='haul'+str(n)
        y=trial('haul9',cart={'2695':n-1} if n>1 else {})
        g=y['gear']
        assert g['chargedBulk']==n and (g['soft'],g['hard'])==(12,17)
        assert (y['speeds'][0],y['clumsy'],g['dc'])==((30,0,13) if n<=12 else (20,1,12))
        assert g['draws']==cases['haul9']['expected']['gear']['draws']
        assert y==cases[k]['expected']
    refuse('haul9','overload',cart={'2695':17})
    refuse('stable','distinct education and upbringing',branch=['Repair','Repair','Sorcery'])
    fixed=trial('stable',branch=['Repair','Sneak','Sorcery'])
    assert fixed['spells']==[3205,4621]
    changed=trial('stable',branch=['Repair','Sneak','Leadership'],spells=[])
    assert changed['spells']==[4621]
    assert trial('stableStack')['points']['Sorcery']==7
    def goods(k):
        g=trial(k)['gear'];x=cases[k]['input']
        assert g['goodsGrant']['lots']==x.get('goods',{})
        value=50*x.get('goods',{}).get('1228',0)+25*x.get('goods',{}).get('1265',0)
        assert g['goodsGrant']['value']==value and value+g['goodsGrant']['unused']==75
        assert g['wallet']==10 and g['spent']==(25 if k=='debtBuy' else 0)
        assert views[k]['budgets'][0]['used']['value']==dict(numerator=value,denominator=1)
        return g
    for k,d in [('debt',4000),('debt75',1500),('debtMax',4000),('debtBuy',1500)]:
        assert goods(k)['hooks'][0][1]==d
    refuse('debt75','debtor limit',goods={'1228':1,'1265':1,'1293':1})
    refuse('debt','debtor goods',goods={'1232':1})
    refuse('stable','debtor only',goods={'1228':1})
    assert ceil(sum(map(Fraction,('72','1.50','1.50'))))==75 and ceil(Fraction('75.01'))==76
    # Serial mapping exercise scoped to the two water lots.
    water=[(i,kind,'1265',cases['debtBuy']['input'][key]['1265']) for i,(kind,key) in enumerate([('grant','goods'),('purchase','cart')],1)]
    assert goods('debtBuy')['lots']['1265']==sum(t[-1] for t in water)==2
    def valid(rows):
        return len({r[0] for r in rows})==len(rows) and sorted(map(tuple,rows))==water
    assert valid(json.loads(json.dumps(water))) and not valid(water+[water[0]])
    assert not valid([water[0],(2,'grant','1265',1)])
    removed=trial('debtBuy',goods={})['gear']
    assert removed['lots']['1265']==1 and removed['spent']==25 and removed['hooks']==goods('debtBuy')['hooks']
    assert trial('debtBuy')['gear']==goods('debtBuy')
    assert set(rules['C']['food']['consumeImmediately']).isdisjoint(rules['P']['caravanKeys']+rules['P']['debtorGoods'])
    assert [rules['elemental'](a,1106)[1] for a in ('9mm','10mm')]==[Fraction('25.25'),Fraction('25.75')]
    assert rules['elemental']('12 Gauge',1113)[1]==Fraction(15,8)
    for n,label in zip((1429,1431,1433,1435),('Unloaded','Debilitant','Venom','Paralytic')):
        sheet=views['dart'+str(n)]['sheet']
        assert sheet['feeds'][0]['label']==label+' Dart'
        assert sorted((a['loaded'],a['loose']) for a in sheet['ammo'])==[(0,1),(5,0)]
    print('PASS 02 counterexamples, stable spell repair, 40 threshold rows, grant removal/restore, origin collisions and four dart balances')
