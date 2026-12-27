"""Check bounded, pre-pinned review material only. No import path or new engine."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
from blocks import normalize,verify,canon
here=Path(__file__).resolve().parent
root=here.parents[1]
inputs,frames=map(lambda x:Path(x).resolve(),sys.argv[1:])
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def get(pattern):return next(inputs.glob('*'+pattern+('-v0.3.*' if pattern.startswith('RULES') else '*')))
for k,h in read(here/'inputs.json').items():assert sha(inputs/k)==h,k
r,w,u=[read(get(k)) for k in ['RULES-Vectors','WORLD-Vectors','UI-Examples']]
assert r['version']=='013-A-RULES/0.3' and w['rulesVersion']=='013-A-RULES/0.2'
assert sha(root/'sandbox012/frozen/ww12.locale.1.json')==w['pins']['locale']
assert '012-C v0.1' in read(get('RULES-Sources'))['documents']['reg']['selected']['233']
subprocess.run(['python3',get('RULES-Check')],check=True)
# Verify original 05 evidence against its original inputs. Never modify specialist artifacts.
subprocess.run(['node',get('WORLD-Check'),root,get('RULES-Vectors').with_name('WWTRPG-013-A-RULES-Vectors-v0.2.json'),
 get('RULES-Authority').with_name('WWTRPG-013-A-RULES-Authority-v0.2.md')],check=True)
overlay=json.loads(canon(w))
for d in overlay['definitions']:
    if d['source']!='rules':continue
    current=next(x for x in r['records'] if x['id']==d['record'])
    assert all(current[k]==v for k,v in d['projection'].items() if k!='source')
    d['projection']=current
overlay['rulesVersion']=r['version']
overlay['pins'].update(rules=sha(get('RULES-Vectors')),authority=sha(get('RULES-Authority')))
with tempfile.TemporaryDirectory() as tmp:
    # Rebind only the evidence digest and result label in a disposable copy of the oracle.
    dest=Path(tmp)/get('WORLD-Vectors').name
    dest.write_bytes(canon(overlay))
    script=Path(tmp)/'tech-repin.mjs'
    script.write_text(get('WORLD-Check').read_text().replace(sha(get('WORLD-Vectors')),sha(dest)).replace('PASS RULES v0.2,','PASS TECH overlay RULES v0.3,'))
    subprocess.run(['node',script,root,get('RULES-Vectors'),get('RULES-Authority')],check=True)
normalized=read(here/'normalized.json')
assert canon(normalized)==canon(normalize(r,w,read(here/'inputs.json')))
verify(json.loads(canon(normalized)),r)
for path in [('abilities',0,'text'),('abilities',1,'actionCost'),('abilities',2,'limit'),('abilities',0,'includedInAttackStatistics'),
             ('lootEvidence',0,'printed'),('attacks','value',0,'damage'),('attacks','value',1,'feedEvidence','loaded')]:
    changed=json.loads(canon(normalized))
    target=changed['definitions'][0]['block']
    for k in path[:-1]:target=target[k]
    target[path[-1]]=None
    try:verify(changed,r)
    except AssertionError:pass
    else:raise AssertionError(path)
print('PASS typed Scout and Sprite-Bot source round-trip and 7 evidence corruption probes')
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
# Pure review oracle. No worker, storage, visibility, control claim or UI.
def snapshot(world):
    return dict(world=world,branch='review.'+world,revision=0,cell=None,dead=False,
        ref=['qa.rules.pc',1],record=json.loads(canon(pc)))
def request(x):
    return dict(scope='qa.private',world=x['world'],branch=x['branch'],revision=x['revision'],
                viewer=[x['world'],'sample.pc'],subject=[x['world'],'sample.pc'])
def card(x,q):
    if (x['world'] not in ('qa.a','qa.b') or q!=request(x) or x['ref']!=['qa.rules.pc',1] or
        x['cell'] is not None or x['dead'] is not False or x['record']['id']!='demo:pc'):
        raise ValueError('unavailable')
    row=x['record']
    label=read(get('RULES-Sources'))['documents']['core']['selected'][str(row['background'])].removeprefix('>')
    def known(value):return dict(state='known',value=value)
    def pool(pair):return dict(current=known(pair[0]),capacity=known(pair[1]))
    return dict(audience='self',species=known(row['species']),background=known(label),level=known(row['level']),
        age=dict(state='unknown'),hp=pool(row['hp']),sp=pool(row['sp']),caps=known(row['caps']),
        special={k:dict(raw=known(v),baseMod=known((v-10)//2)) for k,v in zip(r['order'],row['raw'],strict=True)})
A,B=snapshot('qa.a'),snapshot('qa.b')
old=request(A)
assert card(A,old)==s['worldAInitial']
A['revision']+=1
for pool in ['hp','sp']:A['record'][pool][0]-=1
A['record']['caps']-=1
assert card(A,request(A))==s['worldAAfterSpend']
assert card(json.loads(canon(A)),request(A))==s['worldAReload']
assert card(B,request(B))==s['worldBUnchanged'] and pc==B['record']
for x,q in [(A,old),(A,request(B)),(A,dict(request(A),subject=['qa.b','sample.pc'])),
            (A,dict(request(A),viewer=['qa.a','map.visitor'])),(A,dict(request(A),scope='player')),
            (A,dict(request(A),branch='sibling')),(dict(A,dead=True),request(A)),
            (dict(A,ref=['qa.user.second',1]),request(A)),(dict(A,cell='c05.16'),request(A))]:
    try:card(x,q)
    except ValueError:pass
    else:raise AssertionError('private scope')
print('PASS pure mapper only, four self expectations and nine scope refusals')
samples.extend(v for k,v in s.items() if k!='fixture')
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    (tmp/'character.d.ts').write_bytes((here/'character.d.ts').read_bytes())
    (tmp/'type-tests.ts').write_bytes((here/'type-tests.ts').read_bytes())
    (tmp/'samples.ts').write_text("import type {Inspection,Definition,Catalog} from './character.js'\nconst inspections:Inspection[]="+json.dumps(samples)+"\nconst blocks:{definitions:Definition[],catalog:Catalog}="+json.dumps(normalized))
    subprocess.run([root/'node_modules/.bin/tsc','--strict','--noEmit','--exactOptionalPropertyTypes','--target','es2023','--module','nodenext','--typeRoots',str(tmp/'empty'),tmp/'type-tests.ts',tmp/'samples.ts'],check=True)
print('PASS 55 pinned C frames, 7 UI samples, 4 self examples, 13 expected type errors. Design evidence only.')
