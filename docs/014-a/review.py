from examples import *
import hashlib,sys,subprocess,tempfile,re
here=Path(__file__).resolve().parent
root=here.parents[1]
inputs=Path(sys.argv[1]).resolve()
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def one(s):return next(inputs.glob('*RULES-'+s+'*'))
def read(s):return json.loads(one(s).read_bytes())
assert sys.flags.optimize==0
pins=json.loads((here/'inputs.json').read_bytes())
assert pins=={f.name:sha(f) for f in [*inputs.iterdir(),here/'creator.d.ts',*here.glob('*Coordination*')]}
pairs=re.findall(r'^([a-f0-9]{64})  (WWTRPG-.*)$',one('Handoff').read_text(),re.M)
assert len(pairs)==6 and all(pins[n]==d for d,n in pairs)
original=next(inputs.glob('*TECH-Types*')).read_text()
new=(here/'creator.d.ts').read_text()
assert new.replace("export type SiteBinding={alias:'visitor'|'customs',id:Domain['main']}\n","").replace("'schema'|'bindings'","'schema'").replace(",bindings:readonly SiteBinding[]","")==original
for role in ['UI','WORLD']:
    handoff=next(inputs.glob('*-'+role+'-Handoff*')).read_text()
    hashes=re.findall(r'^([a-f0-9]{64})  (?:world014v02/)?(WWTRPG-.*)$',handoff,re.M)
    assert len(hashes)>=4 and all(pins[n]==d for d,n in hashes)
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        (base/'source').symlink_to(root,target_is_directory=True)
        (base/'TIP').write_text('ece5caba17c4d0e5bf198bbbef55e47d78b6f788\n')
        cmd=[sys.executable,'-B',next(inputs.glob('*-'+role+'-Check*'))]
        subprocess.run(cmd+([inputs,base] if role=='WORLD' else []),cwd=inputs,check=True)
subprocess.run([sys.executable,'-B',one('Check')],cwd=inputs,check=True)
g,v,c=map(read,['Graph','Vectors','Catalog'])
seen=set()
for n in g['nodes']:
    assert set(n['parents'])<=seen and n['id'] not in seen
    seen.add(n['id'])
assert len(seen)==18
out=build(v)
assert (here/'examples.json').read_text()==dump(out)
for key,row in v['positive'].items():
    x,y=row['input'],row['expected']
    e=x['evidence'];r=c['species'][x['species']]
    race=[2*(int(k in r['up'])-int(k in r['down'])) for k in K]
    if x['method']=='buy':
        b=[10]*7;left=10
        for a,d in e['steps']:
            i=K.index(a);left-=d;b[i]+=2*d
            assert abs(d)==1 and left>=0 and 1<=b[i]+race[i]<=20
        assert sum(b)==90-2*left
    else:
        faces=e['initial'][:];left=3-len(e['rerolls'])
        for a,t in e['rerolls']:faces[K.index(a)]=t
        b=list(map(sum,faces))
    assert left==y['remaining'] and left>=0 and b==y['base']
    assert [max(1,m+n) for m,n in zip(b,race)]==y['afterAllocation']
    assert y['slots']==max(0,(y['afterBackground'][4]-10)//2)
    assert all(1<=a<=20 and (a==20 or h==0) and h>=0 for a,h in zip(y['raw'],y['creditHalfUnits']))
    sp=max(1,((y['raw'][4]-10)//2)*r['raceFactor']*(2 if 520 in x['traits'] else 1))
    assert y['sp']==([sp,sp] if r['natural'] else 'inapplicable')
    for f in out['projections'][key]['sheet']['ammo']:assert f['loaded']+f['loose']==f['total']
for a,d,t,h in v['overflowCases']:assert (min(20,max(1,a+d)),max(0,a+d-20))==(t,h)
# Small state tables check the proposed invariants only.
history={}
for parent,index,expected in [('A',2,2),('B',3,3),('A',1,2)]:
    assert history.setdefault(('draft','slot',parent),index)==expected
assert len(history)==2
cases=out['independentExchanges']
assert cases['decline']==cases['lostAck']
def attempt(state,id_,payload,abort=False):
    if id_ in state:return 'replay' if state[id_]==payload else 'conflict'
    if state:return 'unavailable'
    if abort:return 'storage'
    state[id_]=payload
    return 'commit'
for first,other in [('start','release'),('release','start')]:
    state={}
    assert attempt(state,1,first,True)=='storage' and not state
    assert attempt(state,1,first)=='commit' and attempt(state,1,first)=='replay'
    assert attempt(state,1,other)=='conflict' and attempt(state,2,other)=='unavailable'
    assert state=={1:first}
matrix=json.loads((here/'matrix.json').read_bytes())
assert set(row['gate'] for row in matrix)==set(range(1,8)) and len({row['id'] for row in matrix})==len(matrix)
with tempfile.TemporaryDirectory(dir=here) as tmp:
    f=Path(tmp)/'examples.ts'
    src="""import type {Request,Response,Inspection,Replies,Command,Sheet,DraftView,Node} from '../creator'
type Same<T extends never> = T
type Check=Same<Exclude<keyof Replies, Command['op']>|Exclude<Command['op'],keyof Replies>>
type Projection=Pick<DraftView,'scores'|'afterAllocation'|'afterBackground'>&{sheet:Pick<Sheet,'name'|'age'|'sex'|'species'|'level'|'xp'|'leadership'|'hp'|'sp'|'naturalCasting'|'caps'|'load'|'ammo'>}
"""
    src+='const nodes='+json.dumps(dict.fromkeys(sorted(seen),True))+' satisfies Record<Node,boolean>\n'
    src+='const cases='+dump(cases).strip()+' satisfies Record<string,{request:Request,response:Response}>\n'
    src+='const views='+dump(out['projections']).strip()+' satisfies Record<string,Projection>\n'
    f.write_text(src+(here/'negative.ts.txt').read_text())
    subprocess.run([root/'node_modules/.bin/tsc','--noEmit','--strict','--target','es2023','--moduleResolution','node','--skipLibCheck',f],cwd=root,check=True)
print('PASS',len(pins),'pins, 18 nodes,',len(out['projections']),'typed partial projections,',len(cases),'exchanges, 15 type refusals, draw reuse and exclusive start/release tables,',len(matrix),'prospective gates/cases. Planning only.')
