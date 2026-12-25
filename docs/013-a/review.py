"""Check bounded, pre-pinned review material only. No import path or new engine."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]
inputs,frames=map(lambda x:Path(x).resolve(),sys.argv[1:])
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def get(pattern):return next(inputs.glob('*'+pattern+'*'))
for k,h in read(here/'inputs.json').items():assert sha(inputs/k)==h,k
r,w,u=[read(get(k)) for k in ['RULES-Vectors','WORLD-Vectors','UI-Examples']]
assert r['version']==w['rulesVersion']=='013-A-RULES/0.2'
assert hashlib.sha256((root/'sandbox012/frozen/ww12.locale.1.json').read_bytes()).hexdigest()==w['pins']['locale']
subprocess.run(['python3',get('RULES-Check')],check=True)
subprocess.run(['node',get('WORLD-Check'),root,get('RULES-Vectors'),get('RULES-Authority')],check=True)
allframes={}
for filename,h in read(here/'frames.json').items():
    p=frames/filename
    assert sha(p)==h
    d=read(p)
    for k,x in (d.items() if type(d)==dict else enumerate(d)):
        allframes[p.stem+'/'+str(k)]=x.get('frame',x)
actors=[a for f in allframes.values() for a in f['actors']]
assert u['frameAudit']==dict(samples=len(allframes),main=sum(a['controlled'] for a in actors),
 visibleOutOfReach=sum(a.get('inReach') is False for a in actors),visibleInReach=sum(a.get('inReach') is True for a in actors))
samples=[]
for example in u['currentC']:
    f=allframes[example['sample']]
    assert (f['revision'],f['clock']['time'],f['travel']['carry'])==(example['revision'],example['time'],example['carry'])
    cards=[]
    for a in f['actors']:
        me=a['handle']==f['actor']
        assert me==a['controlled'] and a['cell'] in {t['handle'] for t in f['terrain']}
        info={'audience':'self' if me else 'observed'}
        card={'name':a['name'],'inspection':info}
        if me:card['speedFeet']=f['travel']['speedFeet']
        else:card.update(description=a['description'],inReach=a['inReach'],canTalk='Talk' in a['actions'])
        cards.append(card);samples.append(info)
    assert cards==example['cards'],(cards,example)
s=u['proposedSelfExamples']
assert s['worldAInitial']==s['worldBUnchanged'] and s['worldAReload']==s['worldAAfterSpend']
pc,scout,bot=r['records']
for key,expected in [('worldAInitial','untouched'),('worldAAfterSpend','afterSpend')]:
    a=s[key]
    assert [a['caps']['value'],a['hp']['current']['value'],a['sp']['current']['value']]==w['expected'][expected]
    assert [a[k]['capacity']['value'] for k in ('hp','sp')]==[pc['hp'][1],pc['sp'][1]]==[9,2]
    assert [a['special'][k]['raw']['value'] for k in r['order']]==pc['raw']
    assert [a['special'][k]['baseMod']['value'] for k in r['order']]==pc['expect']['mods']
assert scout['raw'][3]=='unknown' and scout['printedMods'][3]==0 and bot['ground']=='unknown'
assert read(here/'matrix.json')['bindings']==w['bindings']
assert read(here/'matrix.json')['slots']==w['disposable']
samples.extend(v for k,v in s.items() if k!='fixture')
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    (tmp/'character.d.ts').write_bytes((here/'character.d.ts').read_bytes())
    (tmp/'type-tests.ts').write_bytes((here/'type-tests.ts').read_bytes())
    (tmp/'samples.ts').write_text("import type {Inspection} from './character.js'\nconst inspections:Inspection[]="+json.dumps(samples))
    subprocess.run([root/'node_modules/.bin/tsc','--strict','--noEmit','--exactOptionalPropertyTypes','--target','es2023','--module','nodenext','--typeRoots',str(tmp/'empty'),tmp/'type-tests.ts',tmp/'samples.ts'],check=True)
print('PASS 55 pinned C frames, 7 UI samples, 4 self examples, 9 expected type errors. Design evidence only.')
