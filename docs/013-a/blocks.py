"""Offline review of two trusted source fixtures only. Never parse imports with this tool."""
import json,hashlib
from pathlib import Path
here=Path(__file__).resolve().parent
def canon(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def normalize(r,w,hashes):
    def input_hash(t):return hashes['WWTRPG-013-A-'+t+'-v0.3.'+('md' if t.endswith('Authority') else 'json')]
    pins=dict(rules=input_hash('RULES-Authority'),sources=input_hash('RULES-Sources'),
              world=hashes['WWTRPG-013-A-WORLD-Vectors-v0.2.json'],locale=w['pins']['locale'],profile=w['pins']['profile'],
              policy=sha((here/'character.d.ts').read_bytes()+next(here.glob('*Contract*.md')).read_bytes()))
    catalog={'schema':'ww13.catalog.1','entries':[]}
    defs=[]
    for idx,d in enumerate(r['records'][1:],1):
        row=next(a for a in w['definitions'] if a['record']==d['id'])
        source=dict(artifact=pins['sources'],selector=d['source'])
        dependencies=[]
        def ref(kind,label,ptr,payload):
            key=row['key']+'.'+kind+'.'+label.lower().replace(' ','-')
            target=[key,1,sha(canon(payload))]
            catalog['entries'].append(dict(kind=kind,label=label,ref=target,
               source=dict(artifact=input_hash('RULES-Vectors'),selector=f'/records/{idx}/'+ptr)))
            dependencies.append(target)
            return target
        def fact(v='unknown'):
            if v in ('unknown','na'):
                return dict(state='unknown' if v=='unknown' else 'inapplicable',reason='not supplied' if v=='unknown' else 'source N/A',source=source)
            return dict(state='known',value=v,source=source)
        def listed(entries):return fact(dict(coverage='partial',entries=entries))
        def pool(v):return dict(current=fact(v[0]),capacity=fact(v[1])) if isinstance(v,list) else dict(current=fact(),capacity=fact())
        seed={k:fact() for k in 'body culture years occupation adjustments grants tempHP otherPools attacks effects injuries addictions exposures dead'.split()}
        for k in ('size','level','actions','dt','background','age','xp','caps'):seed[k]=fact(d[k])
        seed.update(hp=pool(d['hp']),sp=pool(d['sp']),dodge=fact(d['dc']),perception=fact(d['printedSkills']['Perception']))
        species=d['species']
        seed['species']=fact(species if species=='unknown' else ref('species',species,'species',species))
        seed['special']={k:dict(raw=fact(x),printedMod=fact(y)) for k,x,y in zip(r['order'],d['raw'],d['printedMods'],strict=True)}
        seed['skills']=listed([dict(skill=ref('skill',k,'printedSkills/'+k,v),printedTotal=fact(v),points=fact(),grant=fact(),specialty=fact())
                             for k,v in d['printedSkills'].items() if k!='Perception'])
        seed['movement']=listed([dict(mode=k,baseFeet=fact(),effectiveFeet=fact(d[k]),restriction=fact()) for k in ('ground','flight')])
        seed['defenses']=listed([dict(kind='resist',type=ref('defense',a['type'],f'resistances/{i}/type',a['type']),
                                 amount=fact(a['magnitude'])) for i,a in enumerate(d['resistances'])])
        block={k:d[k] for k in ('abilities','abilityExecution','lootResolution','lootEvidence')}
        block.update(source=source,attacks=fact(d.get('attacks','unknown')))
        origin=dict(kind='authored',package=ref('package','npc','source',d['source']),record=d['id'])
        defs.append(dict(schema='ww13.definition.1',key=row['key'],version=1,previous=None,kind='template',
                         name=d['name'],origin=origin,source=source,pins=pins,dependencies=sorted(dependencies),
                         block=block,seed=seed,items=fact()))
    catalog['entries'].sort(key=lambda e:e['ref'])
    pins['catalog']=sha(canon(catalog))
    return dict(catalog=catalog,definitions=defs)

def verify(doc,r):
    cat={tuple(e['ref']):e for e in doc['catalog']['entries']}
    def label(ref,kind):
        entry=cat[tuple(ref)]
        assert entry['kind']==kind
        return entry['label']
    for e in cat.values():
        node=r
        for k in e['source']['selector'].split('/')[1:]:
            node=node[int(k)] if isinstance(node,list) else node[k]
        assert sha(canon(node))==e['ref'][2]
    def val(f):return f['value'] if f['state']=='known' else ('na' if f['state']=='inapplicable' else 'unknown')
    def rows(f):return val(f)['entries']
    for d in doc['definitions']:
        s,b=d['seed'],d['block']
        a={k:val(s[k]) for k in ('size','level','actions','dt','background','age','xp','caps')}
        a.update(id=d['origin']['record'],name=d['name'],origin=d['origin']['kind'],source=b['source']['selector'],
                 raw=[val(s['special'][k]['raw']) for k in r['order']],printedMods=[val(s['special'][k]['printedMod']) for k in r['order']],
                 dc=val(s['dodge']),items=val(d['items']),conditions=val(s['effects']))
        a['species']=label(val(s['species']),'species') if s['species']['state']=='known' else val(s['species'])
        for k in ('traits','perks','spells'):a[k]=val(s['grants'])
        a['printedSkills']={label(t['skill'],'skill'):val(t['printedTotal']) for t in rows(s['skills'])}
        a['printedSkills']['Perception']=val(s['perception'])
        for k in ('specialty','points'):
            values={val(t[k]) for t in rows(s['skills'])}
            assert len(values)==1
            a[k]=values.pop()
        for k in ('hp','sp'):
            pool=[val(s[k][p]) for p in ('current','capacity')]
            a[k]='unknown' if pool==['unknown','unknown'] else pool
        for rate in rows(s['movement']):a[rate['mode']]=val(rate['effectiveFeet'])
        a['resistances']=[dict(type=label(x['type'],'defense'),magnitude=val(x['amount'])) for x in rows(s['defenses'])]
        for k in ('abilities','abilityExecution','lootResolution','lootEvidence'):a[k]=b[k]
        if b['attacks']['state']=='known':a['attacks']=val(b['attacks'])
        original=next(o for o in r['records'] if o['id']==a['id'])
        assert canon(a)==canon({k:v for k,v in original.items() if k!='expect'}),a['id']
