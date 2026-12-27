"""Static planning checks only. Python 3.10+. Supply TECH Review v0.1 ZIP and RULES Vectors v0.3 JSON, in that order. Keep UI Examples v0.2 beside this file."""
import hashlib,json,sys,zipfile
from pathlib import Path
if not __debug__: raise SystemExit('Run without -O')
if len(sys.argv)!=3:raise SystemExit(__doc__)
u=json.loads(Path(__file__).with_name('WWTRPG-013-A-UI-Examples-v0.2.json').read_bytes())
tech,rules=map(Path,sys.argv[1:])
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(tech)=='956789a1c535e7fc6e9f27c9704bf4457c9efa5f3706f8794cdf56ce9b22f089'
assert digest(rules)=='4e771dd857087e510e724fa5cb27efa294242b23346bc5e1934401d2652d9208'
r=json.loads(rules.read_bytes())
assert r['version']=='013-A-RULES/0.3'
with zipfile.ZipFile(tech) as z:
 def read(name):return json.loads(z.read(name))
 m=read('docs/013-a/matrix.json')
 w=read('inputs/WWTRPG-013-A-WORLD-Vectors-v0.1.json')
 previous=read('inputs/WWTRPG-013-A-UI-Examples-v0.1.json')
 frames={}
 for name in read('docs/013-a/frames.json'):
  data=read('frames/'+name)
  for k,x in (data.items() if isinstance(data,dict) else enumerate(data)):
   frames[Path(name).stem+'/'+str(k)]=x.get('frame',x)
assert len(frames)==55 and len(u['currentC'])==7
assert m['bindings']==w['bindings'] and m['slots']==w['disposable']
assert [a['actor'] for a in m['bindings'] if a['main']]==['visitor']
assert len(m['bindings'])==4 and len(m['slots'])==5
slots={slot:key for key,version,slot in m['slots']}
assert slots['sample.pc']=='qa.rules.pc' and slots['sample.second']=='qa.user.second'
assert set(slots.values()).isdisjoint(a['definition'][0] for a in m['bindings'])
assert [a['id'] for a in u['matrix']]==['T03','T06-private','T06-browser']
assert all(a['status']=='not-run' for a in u['matrix'])
for f in frames.values():
 assert [a['handle'] for a in f['actors'] if a['controlled']]==[f['actor']]
 assert all(a['cell'] in {c['handle'] for c in f['terrain']} for a in f['actors'])
 assert all('handle' not in cell for cell in f['remembered'])
actors=[a for f in frames.values() for a in f['actors']]
assert len(actors)==80 and sum(a.get('inReach') is False for a in actors)==22
for sample in u['currentC']:
 f=frames[sample['sample']]
 assert (sample['revision'],sample['time'],sample['carry'])==(f['revision'],f['clock']['time'],f['travel']['carry'])
 cards=[]
 for a in f['actors']:
  me=a['controlled']
  card=dict(name=a['name'],inspection={'audience':'self' if me else 'observed'})
  if me:card.update(speedFeet=f['travel']['speedFeet'])
  else:card.update(description=a['description'],inReach=a['inReach'],canTalk='Talk' in a['actions'])
  cards.append(card)
 assert cards==sample['cards']
assert u['currentC']==previous['currentC']
p=r['records'][0]
assert p['name']==next(d['name'] for d in w['definitions'] if d['key']=='qa.user.second')=='Copper Gauge'
assert p['hp']==[7,9] and p['sp']==[2,2] and p['caps']==25
assert w['expected']['afterSpend']==[24,6,1] and w['expected']['untouched']==[25,7,2]
def known(v):return dict(state='known',value=v)
def pool(n,cap):return dict(current=known(n),capacity=known(cap))
assert list(u['snapshotInputs'].values())==[['A','initial','untouched'],['A','committed','afterSpend'],['A','reopened','afterSpend'],['B','reopened','untouched']]
assert len(u['snapshotInputs'])==4
for key,(_,_,state) in u['snapshotInputs'].items():
 caps,hp,sp=w['expected'][state]
 expected=dict(audience='self',species=known(p['species']),background=known('Roboticist'),age=dict(state='unknown'),level=known(p['level']),hp=pool(hp,9),sp=pool(sp,2),caps=known(caps),special={k:dict(raw=known(x),baseMod=known(y)) for k,x,y in zip(r['order'],p['raw'],p['expect']['mods'])})
 assert expected==u['proposedSelfExamples'][key]==previous['proposedSelfExamples'][key]
# Symbolic plan consistency only. No domain objects, real handles or authorization service.
ctx=u['privateContext']
assert ctx['links']=={'pc':'sample.pc','other':'sample.second'}
def label(c,t):
 if c['scope']!='test-only' or t not in ctx['links']:return 'deny'
 for key in ['session','generation','revision']:
  if c.get('request'+key.title(),c[key])!=c[key]:return 'deny'
 main=c['main']
 if c['viewer']!=main or c['controlled']!=[main]:return 'deny'
 loc=c['placements']
 if set(loc)!=set(ctx['links']) or set(loc.values())!={'fixture-left','fixture-right'}:return 'deny'
 if any(loc[x] not in c['visible'] for x in [main,t]):return 'deny'
 return 'self' if t==main else 'observed'
cases=u['privateCases']
assert len({x['name'] for x in cases})==len(cases)==16
for x in cases:assert label(ctx|x['override'],x['target'])==x['expected'],x['name']
assert sum(x['expected']=='deny' for x in cases)==13
print('PASS static only: 55 C samples, 80 actor occurrences, 7 C card sets, 4 synthetic expectations, 16 symbolic cases (13 denied). T03 and T06 runtime NOT RUN.')
