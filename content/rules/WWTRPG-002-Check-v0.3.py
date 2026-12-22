"""Run with Python 3 and jsonschema 4. Evidence tests only, no game engine."""
import json
from pathlib import Path
from copy import deepcopy
from jsonschema import Draft202012Validator
base = Path(__file__).parent
def read(kind):
    return json.loads((base / ('WWTRPG-002-' + kind + '-v0.3.json')).read_text())
schema = read('Schema')
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
package = read('Rules')
def validate(p):
    validator.validate(p)
    ids = [r['id'] for r in p['rules']]
    if len(set(ids)) != len(ids): raise ValueError('duplicate record')
    for r in p['rules']:
        if r['paragraphs'][0] > r['paragraphs'][1]: raise ValueError('source interval')
validate(package)
for field, value in [('source','unknown'),('paragraphs',[2,1]),('status','verified'),('data',{'localCellFt':0}),('id','ww:plan')]:
    bad = deepcopy(package)
    bad['rules'][0][field] = value
    try: validate(bad)
    except Exception as e:
        if not isinstance(e,ValueError) and type(e).__name__ != 'ValidationError': raise
    else: raise AssertionError(field)
bad = deepcopy(package)
bad['rules'][1] = bad['rules'][0]
try: validate(bad)
except ValueError: pass
else: raise AssertionError('duplicate')
d = {r['id'][3:]:r['data'] for r in package['rules']}
c,s,t = d['command'],d['scout'],d['turn']
assert s['speedFt']/c['strideSpeedDivisor']/d['grid']['localCellFt'] == 3
assert (c['rangeFt'],c['reactionsForStride'],c['perRound'],c['alternativeNextInitiatingBonus']) == (60,1,1,2)
assert t['minutes']*60 == 600 and t['checksPerTurn']==1
for key, expected in [('quiet',(12,1)),('ordinary',(6,1)),('alert',(6,2)),('fightingOrSearch',(6,3))]:
    sides,maximum=t[key]
    assert (sides,maximum)==expected
    assert [n for n in range(1,sides+1) if n<=maximum] == list(range(1,expected[1]+1))
a=d['security']
assert a['base']+s['level']==16 and [a['base']+n for n in (1,a['unoccupiedDie'])]==[16,25]
assert d['pick']['lockpickBonus']==5 and not d['lock']['unlockOpens']
assert d['opening']['trigger']==6 and not d['opening']['rerollOnReopen']

r=package['rulings']
assert r['leadership']['capacity']=='leadershipSkillModifier'
assert r['encounter']['roundSeconds']==6
assert r['stride']['actions']+r['pick']['actions']==r['encounter']['baseActions']==3
assert sum(r['stride']['diagonalFt']*2)==s['speedFt']==30
assert s['speedFt']//d['grid']['localCellFt']==6
k=r['check']
def degree(face,mod,dc):
    assert 1<=face<=k['die']
    margin=face+mod-dc
    result=3 if margin>=k['criticalSuccessMargin'] else 2 if margin>=k['successMargin'] else 0 if margin<=k['criticalFailureMargin'] else 1
    shift=k['naturalMaxShift'] if face==k['die'] else k['naturalMinShift'] if face==1 else 0
    return min(3,max(0,result+shift))
dc=a['base']+s['level']
mod=4+d['pick']['lockpickBonus']
assert [degree(n,mod,dc) for n in (1,6,7,16,17,20)]==[0,1,2,2,3,3]
assert degree(6,0,16)==0 and degree(7,0,16)==1
assert degree(20,0,31)==1 and degree(1,25,16)==2
assert degree(20,0,25)==2 and degree(1,15,16)==1
print('PASS: 9 records, 6 negative cases, DP-6, security, movement, action budget, Leadership binding and 12 check cases')

abilities=r['abilities']
assert len(set(abilities['scores']))==7
def ability_modifier(score):
    return (score-10)//2
expected=[-5,-4,-4,-3,-3,-2,-2,-1,-1,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
assert [ability_modifier(n) for n in range(1,26)]==expected
ex=abilities['example']
assert ability_modifier(ex['charisma'])==ex['baseModifier']==3
assert ex['capacity']==ex['leadershipSkillModifier']==4
assert not abilities['inferScoreFromModifier'] and not abilities['modifierOnlyEffectsChangeScore']
assert ability_modifier(14)==ability_modifier(15) and 14<15
assert c['charisma']==16 and ex['charisma']>=c['charisma']
print('PASS: original PF2e table scores 1–25, score prerequisite and independent Leadership example')
