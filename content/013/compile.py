"""Compile only trusted, pinned source evidence. No external file input."""
import hashlib,json,sys
from pathlib import Path
sys.dont_write_bytecode=True
base=Path(__file__).resolve().parents[2]
docs=base/'docs/013-a'
sys.path.insert(0,str(docs))
from blocks import canon,sha,normalize,verify
hashes=json.loads((docs/'inputs.json').read_bytes())
inputs=base/'tests/013/inputs'
for k,v in hashes.items():assert sha((inputs/k).read_bytes())==v
def read(k):return json.loads(next(inputs.glob('*'+k+'*')).read_bytes())
r,w,s=map(read,['RULES-Vectors','WORLD-Vectors','RULES-Sources'])
blocks=normalize(r,w,hashes)
assert blocks==json.loads((docs/'normalized.json').read_bytes())
verify(blocks,r)
for test in (False,True):
 import copy
 data=copy.deepcopy(blocks)
 pins=data['definitions'][0]['pins']
 cat=data['catalog']['entries']
 defs=data['definitions']
 if not test:cat.clear();defs.clear()
 def make(d):
    pc=d['record']=='demo:pc'
    loc=d['source']=='locale'
    key=d['key']
    origin=d['origin']
    source=dict(artifact=pins['locale'] if loc else pins['world'],selector=d['record'] if loc else key)
    deps=[]
    def ref(kind,name,selector,artifact,target):
        uid=key+'.'+kind+'.'+name.lower().replace(' ','-')
        t=[uid,1,sha(canon(target))]
        cat.append(dict(kind=kind,ref=t,label=name,source=dict(selector=selector,artifact=artifact)))
        deps.append(t);return t
    def fact(v=None,c=source):
        return dict(state='unknown',reason='not supplied',source=c) if v is None else dict(state='known',source=c,value=v)
    def rows(entries,coverage='partial'):return fact(dict(entries=entries,coverage=coverage))
    def pool(a=None,b=None):return dict(current=fact(a),capacity=fact(b))
    values={k:fact() for k in 'species body size background culture age years occupation level xp adjustments skills grants tempHP otherPools movement actions dodge dt perception defenses attacks effects injuries addictions exposures caps dead'.split()}
    values.update(special={k:dict(raw=fact(),printedMod=fact()) for k in r['order']},hp=pool(),sp=pool())
    items=fact()
    if loc:
        raw=(base/'sandbox012/frozen/ww12.locale.1.json').read_bytes();assert sha(raw)==pins['locale']
        a=next(a for a in json.loads(raw)['actors'] if a['id']==d['record'])
        assert a['name']==d['name'] and a['description']==d['description']
        provenance=dict(kind=origin,record=d['record'],package=ref('package','locale',a['id'],pins['locale'],a))
        if a['controlled']:
            c=dict(artifact=pins['profile'],selector='speedFeet')
            values['movement']=rows([dict(mode='ground',baseFeet=fact(w['profile']['speedFeet'],c),effectiveFeet=fact(w['profile']['speedFeet'],c),restriction=fact())])
    else:provenance=dict(kind=origin,scope='qa',creation=key,snapshot=source)
    if pc:
        x=d['projection'];assert x==r['records'][0]
        def core(k,label,n):
            v=s['documents']['core']['selected'][str(n)]
            return ref(k,label,'core.'+str(n),pins['sources'],v)
        def field(k,label,path,v):return ref(k,label,'demo:pc.'+path,w['pins']['rules'],v)
        values.update(species=fact(core('species','Kirin',275)),background=fact(core('background','Roboticist',484)),
            level=fact(x['level']),xp=fact(dict(amount=x['xp'],basis='lifetime')),caps=fact(x['caps']),
            size=fact(s['species']['Kirin']['size']),hp=pool(*x['hp']),sp=pool(*x['sp']))
        for k,v in zip(r['order'],x['raw']):values['special'][k]['raw']=fact(v)
        values['skills']=rows([dict(skill=field('skill',k,'points.'+k,v),points=fact(v),grant=fact(),printedTotal=fact(),
            specialty=fact(x['specialty'] if k=='Repair' else None)) for k,v in x['points'].items()])
        values['grants']=rows([dict(kind='spell',ref=field('spell','Telekinesis','spells.0',x['spells'][0]),rank=fact(),event=source,atLevel=fact(1),prerequisites=fact(),uses=fact(),reset=fact())])
        values['movement']=rows([dict(mode='ground',baseFeet=fact(x['ground']),effectiveFeet=fact(x['ground']),restriction=fact())])
        coat=x['items'][0]
        items=rows([dict(serial=1,catalog=core('gear','Settler Clothes',coat['entry']),count=1,unit='item',source=source,
          equipped=fact(coat['equipped']),durability=pool(*coat['durability']),functional=fact(True),bulk=fact(),rarity=fact(1),container=fact(),
          ammunition=dict(state='inapplicable',reason='clothing',source=source))])
    result=dict(schema='ww13.definition.1',key=key,version=1,previous=None,kind=d['kind'],origin=provenance,name=d['name'],
      source=source,pins=pins,dependencies=sorted(deps),seed=values,items=items)
    if loc:result.update(description=d['description'])
    defs.append(result)
 for d in w['definitions']:
    if d['source']=='locale' or (test and d['kind']=='unique'):make(d)
 if test:
    for field,kind in w['links'].items():
        cat.append(dict(kind=kind,ref=['qa.link.'+kind,1,sha(canon(kind))],label=kind,source=dict(artifact=pins['world'],selector='/links/'+field)))
 cat.sort(key=lambda e:e['ref'])
 pins['catalog']=sha(canon(data['catalog']))
 defs.sort(key=lambda d:d['key'])
 data.update(pins=pins,bindings=w['bindings'],slots=w['disposable'] if test else [],tiers=s['tiers'],skillKeys=s['skills'])
 if test:data.update(character=r['records'][0],race=s['species']['Kirin'])
 p=base/('tests/013/private.json' if test else 'content/013/map.json')
 if '--check' in sys.argv:assert p.read_bytes()==canon(data)
 else:p.write_bytes(canon(data))
 print(p.name,len(defs),len(cat),sha(canon(data)))
