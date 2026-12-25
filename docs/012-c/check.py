"""Static contract audit. Run beside the fixture files with a 03/05 input directory."""
import hashlib,json,sys
from pathlib import Path
from fractions import Fraction
root=Path(__file__).resolve().parent
inputs=Path(sys.argv[1])
def read(p): return json.loads(p.read_bytes())
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def canonical(d): return json.dumps(d,sort_keys=True,separators=(',',':')).encode()
pins=read(root/'pins.json')
profile=read(root/'profile.json')
assert canonical(pins)==(root/'pins.json').read_bytes()
assert canonical(profile)==(root/'profile.json').read_bytes()
assert pins['profile']==digest(root/'profile.json') and profile['speedFeet']==25
assert pins['contract']==digest(root/'WWTRPG-012-C-TECH-Contract-v0.1.md')
for name,h in read(root/'inputs.json').items(): assert digest(inputs/name)==h,name
def source(name): return inputs/('WWTRPG-012-C-'+name+'-v0.2.'+('md' if name.endswith('Authority') else 'json'))
assert pins['authority']==digest(source('RULES-Authority')) and pins['sources']==digest(source('RULES-Sources'))
w=read(source('WORLD-Vectors'))
assert w['locale']==pins['locale']==profile['localeSha256']
assert w['fixtureSpeedFt']==read(source('RULES-Vectors'))['speedFt']==25
seen=set()
examples=[]
def audit(s):
    ticks,remainder=divmod(s['edges'],5)
    assert s['seconds']==6*ticks and Fraction(s['carry'])==Fraction(remainder,5)
    assert s['due']==ticks//100 and s['pending']==0
for t,mt in zip(w['traces'],w['memoryTiming'],strict=True):
    assert t['name']==mt['name']
    for row,s in zip(t['rows'],mt['steps'],strict=True):
        audit(s)
        assert row['feet']==5*s['edges'] and row['revision']==s['revision']
        seen.add(row['expectedC'])
        f=Fraction(s['carry'])
        delta=dict(revision=s['revision'],clock=dict(yearAEW=299,originDay=1,originSecond=28800,day=1,time=s['clock'].split()[1],elapsedSeconds=s['seconds']),primary=1,talkSeconds=600,travel=dict(speedFeet=25,incrementSeconds=6,carry=dict(p=str(f.numerator),q=str(f.denominator))))
        edge=[]
        if row['expectedC'].startswith('remembered-'):
            e=row['lastObservation']
            edge=[{k:e[k] for k in ('near','direction','kind','state') if k in e}]
            assert ('state' in edge[0])==(e['kind']=='door')
            assert e.get('state',e['kind'])==row['expectedC'][11:]
        examples.append(dict(trace=t['name'],frameFields=delta,focus=t['focus'],rememberedEdgesAtFocus=edge))
assert len(examples)==52 and sum(x["frameFields"]["revision"]>0 for x in examples)==45 and {'remembered-wall','remembered-counter','remembered-open','remembered-closed'}<=seen
assert examples==read(root/'ui-excerpts.json')
print('PASS pinned inputs and 52 static HUD and focused-edge excerpts. No C runtime exercised.')
