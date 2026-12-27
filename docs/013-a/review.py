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
assert r['version']=='013-A-RULES/0.3' and w['rulesVersion']==r['version']
assert sha(root/'sandbox012/frozen/ww12.locale.1.json')==w['pins']['locale']
assert '012-C v0.1' in read(get('RULES-Sources'))['documents']['reg']['selected']['233']
subprocess.run(['python3',get('RULES-Check')],check=True)
from hashlib import sha256
import zipfile
archive=inputs.parent/'historical'/'WWTRPG-013-A-TECH-Review-v0.1.zip'
assert sha(archive)=='956789a1c535e7fc6e9f27c9704bf4457c9efa5f3706f8794cdf56ce9b22f089'
with zipfile.ZipFile(archive) as old:
    assert sha256(old.read('docs/013-a/matrix.json')).hexdigest()==w['pins']['comparisonMatrix']
    assert json.loads(old.read('docs/013-a/frames.json'))==read(here/'frames.json')
for key,name in [('rules','RULES-Vectors'),('sources','RULES-Sources'),('authority','RULES-Authority'),('comparisonUI','UI-Examples')]:
    assert sha(get(name))==w['pins'][key]
projections=[d['projection'] for d in w['definitions'] if d['source']=='rules']
assert len(projections)==len(r['records'])==len({x['id'] for x in projections})==3
assert {x['id']:x for x in projections}=={x['id']:x for x in r['records']}
subprocess.run(['python3',get('UI-Check'),archive,get('RULES-Vectors')],check=True)
subprocess.run(['node',get('WORLD-Check'),root,get('RULES-Vectors'),get('RULES-Authority'),get('RULES-Sources'),get('UI-Examples')],check=True)
m=read(here/'matrix.json')
assert len(m['gates'])==8 and all(g['status']=='not-run' for g in m['gates'])
for gate in u['matrix']:
    assert len([g for g in m['gates'] if gate.items()<=g.items()])==1
for k in ['snapshotInputs','privateContext','browserExclusions']:assert m[k]==u[k]
for k in ['paperweight','links']:assert m[k]==w[k]
priv=w['privateReview']
assert m['selfDenials']==priv['reject']
assert priv['cards']=={k:v for k,v in u['proposedSelfExamples'].items() if k!='fixture'}
assert w['paperweight']==dict(slots=['map.'+x['actor'] for x in m['bindings']],main='map.visitor',allowedSyntheticSlots=[])
ctx=u['privateContext']
assert {ctx['links'][k]:v for k,v in ctx['placements'].items()}==dict(priv['placements'])
assert ctx['links'][ctx['main']]==priv['main']=='sample.pc'
assert set(ctx['visible'])==set(priv['cells']) and priv['footprint']==1
assert len(m['slots'])==5 and len(m['bindings'])==4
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
# Static coordinates only. These detached copies are never loaded into the C runtime.
def snapshot(world):
    return dict(world=world,branch='review.'+world,revision=0,main='map.visitor',
        rows={slot:dict(world=world,slot=slot,ref=[key,edition],cell=None,dead=False)
              for key,edition,slot in m['slots']},record=json.loads(canon(pc)))
def detach(x,generation,main='pc'):
    assert x['world'] in priv['campaigns'] and x['main']=='map.visitor'
    assert all(row['cell'] is None for row in x['rows'].values())
    rows=json.loads(canon(x['rows']))
    actors={}
    for who,key in [('pc','qa.rules.pc'),('other','qa.user.second')]:
        row=rows[ctx['links'][who]]
        assert row['ref']==[key,1] and row['world']==x['world']
        row['cell']=ctx['placements'][who]
        actors[who]=row
    return dict(scope='test-only',world=x['world'],branch=x['branch'],head=sha256(canon(x)).hexdigest(),
        revision=x['revision'],generation=generation,session=object(),viewer=main,main=main,controlled=[main],
        actor=main,actors=actors,visible=priv['cells'][:],handles={object():k for k in actors})
def ask(view,who):
    return dict(**{k:view[k] for k in ('world','branch','session','head','revision','generation')},
      handle=next((token for token,label in view['handles'].items() if label==who),None))
def project(x,v,q):
    who=v['handles'].get(q['handle'])
    if not who or q!=ask(v,who) or v['scope']!='test-only' or v['world'] not in priv['campaigns']:return None
    if v['head']!=sha256(canon(x)).hexdigest() or any(v[k]!=x[k] for k in ('world','branch','revision')):return None
    main=v['main']
    if main not in ctx['links'] or main!=v['viewer'] or main!=v['actor'] or v['controlled']!=[main]:return None
    for label,slot in ctx['links'].items():
        row=v['actors'].get(label)
        if row!=dict(x['rows'][slot],cell=ctx['placements'][label]):return None
    if any(v['actors'][k]['dead'] or v['actors'][k]['cell'] not in v['visible'] for k in (main,who)):return None
    if who!=main:return {'audience':'observed'}
    if who!='pc' or v['actors']['pc']['ref']!=['qa.rules.pc',1]:return None
    row=x['record']
    label=read(get('RULES-Sources'))['documents']['core']['selected'][str(row['background'])].removeprefix('>')
    def known(value):return dict(state='known',value=value)
    def pool(pair):return dict(current=known(pair[0]),capacity=known(pair[1]))
    return dict(audience='self',species=known(row['species']),background=known(label),level=known(row['level']),
        age=dict(state='unknown'),hp=pool(row['hp']),sp=pool(row['sp']),caps=known(row['caps']),
        special={k:dict(raw=known(v),baseMod=known((v-10)//2)) for k,v in zip(r['order'],row['raw'],strict=True)})
A,B=snapshot('qa.a'),snapshot('qa.b')
initial=json.loads(canon(A))
A['revision']+=1
for k in ['hp','sp']:A['record'][k][0]-=1
A['record']['caps']-=1
def test_copy(x,generation,name):
    before=canon(x)
    v=detach(x,generation)
    q=ask(v,'pc')
    assert project(x,v,q)==s[name]==priv['cards'][name]
    assert project(x,v,ask(v,'other'))=={'audience':'observed'}
    switched=detach(x,generation+1,'other')
    assert project(x,switched,q) is None
    assert project(x,switched,ask(switched,'pc'))=={'audience':'observed'}
    for field in ('branch','session','revision','world','generation','head','handle'):
        assert project(x,v,{**q,field:'invalid'}) is None
    assert project(x,v,ask(v,'Copper Gauge')) is None
    assert project(x,dict(v,scope='playable'),q) is None
    assert project(x,dict(v,visible=['fixture-right']),q) is None
    assert project(x,dict(v,controlled=['pc','other']),q) is None
    assert canon(x)==before
    return v,q
pairs={'worldAInitial':initial,'worldAAfterSpend':A,'worldAReload':json.loads(canon(A)),'worldBUnchanged':json.loads(canon(B))}
views={k:test_copy(x,n,k) for n,(k,x) in enumerate(pairs.items(),1)}
for k,(v,q) in views.items():
    for other,(_,stale) in views.items():
        if other!=k:assert project(pairs[k],v,stale) is None
assert B['record']==pc and canon(initial)==canon(snapshot('qa.a'))
print('PASS TECH three scopes, four detached cards, control loss, fresh and stale handles, visibility and snapshot isolation')
samples.extend(v for k,v in s.items() if k!='fixture')
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    (tmp/'character.d.ts').write_bytes((here/'character.d.ts').read_bytes())
    (tmp/'type-tests.ts').write_bytes((here/'type-tests.ts').read_bytes())
    (tmp/'samples.ts').write_text("import type {Inspection,Definition,Catalog,CatalogKind} from './character.js'\nconst inspections:Inspection[]="+json.dumps(samples)+"\nconst blocks:{definitions:Definition[],catalog:Catalog}="+json.dumps(normalized)+"\nconst kinds:CatalogKind[]="+json.dumps(list(w["links"].values())))
    subprocess.run([root/'node_modules/.bin/tsc','--strict','--noEmit','--exactOptionalPropertyTypes','--target','es2023','--module','nodenext','--typeRoots',str(tmp/'empty'),tmp/'type-tests.ts',tmp/'samples.ts'],check=True)
print('PASS 55 pinned C frames, 7 UI samples, 4 self examples, 13 expected type errors. Design evidence only.')
