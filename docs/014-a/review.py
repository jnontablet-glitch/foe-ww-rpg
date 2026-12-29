from examples import *
import hashlib,sys,subprocess,tempfile,re
here=Path(__file__).resolve().parent
root=here.parents[1]
inputs=Path(sys.argv[1]).resolve()
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def one(s):return next(inputs.glob('*RULES-'+s+'*'))
def read(s):return json.loads(one(s).read_bytes())
assert sys.flags.optimize==0
history=inputs.parent/'history'
old=next(history.glob('*WORLD-Vectors-v0.3.1.json'))
assert sha(old)=='ae65c133c9b56150d51d38fdaf01f1109cb118d96ad0a7d95d9fd2a388d75abc'
assert sha(next(inputs.glob('*TECH-Types-v0.3.2*')))==sha(here/'creator.d.ts')
assert sha(next(inputs.glob('*TECH-Coordination-v0.3.2*')))==sha(next(here.glob('*Coordination-v0.3.2*')))
pins=json.loads((here/'inputs.json').read_bytes())
assert pins=={f.name:sha(f) for f in [*inputs.iterdir(),old,here/'creator.d.ts',inputs.parent/'sources.json']}
pairs=re.findall(r'^([a-f0-9]{64})  (WWTRPG-.*)$',one('Handoff').read_text(),re.M)
assert len(pairs)==6 and all(pins[n]==d for d,n in pairs)
assert sha(next(inputs.glob('*Mountainhoof*')))=='69de61408fa6db417c0dd99018bd40a4367a3602eea3145d9282c8ba34cb740b'
subprocess.run([sys.executable,'-B',one('Check')],cwd=inputs,check=True)
g,v,c=map(read,['Graph','Vectors','Catalog'])
seen=set()
for n in g['nodes']:
    assert set(n['parents'])<=seen and n['id'] not in seen
    seen.add(n['id'])
assert len(seen)==18
out=build(v)
from corrections import check
check(inputs,v,out["projections"])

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
    q=y['afterAllocation'][:]
    bg=c['backgrounds'][str(x['background'])]
    for a in [k for k in bg['boostSlots'] if k!='*']+x['free']:q[K.index(a)]+=2
    for a in x['penalties']:q[K.index(a)]-=2
    q=[max(1,i) for i in q]
    assert [min(i,20)+max(i-20,0)//2 for i in q]==y['afterBackground']
    for a in x['gift']:q[K.index(a)]+=2
    for trait,changes in [(565,{0:2}),(511,{0:-2,2:-4,5:-2}),(526,{2:-2})]:
        if trait in x['traits']:
            for j,n in changes.items():q[j]=max(1,q[j]+n)
    for u,a,h,k in zip(q,y['raw'],y['creditHalfUnits'],K):
        assert h in (0,1) and (a>=20 or not h) and u==a+max(0,a-20)+h
        assert y['mods'][k]==(a-10)//2
    gear=y['gear'];enc=gear['chargedBulk']>gear['soft']
    assert gear['chargedBulk']<=gear['hard'] and y['clumsy']==int(enc)
    assert gear['dc']==gear['preLoadDC']-int(enc)
    assert [max(5,n-10*int(enc)) for n in y['preLoadSpeeds']]==y['speeds']
    assert gear['spent']==(gear['exactHundredths']+99)//100
    assert gear['wallet']==bg['caps']-max(gear['spent']-800,0)
    assert gear['expired']==max(0,800-gear['spent'])
    for feed in gear['feeds']:
        if 'ammo' in feed:
            assert 0<feed['loadedEach']<=feed['capacity']
            assert (feed['feeds'] or 1)*feed['loadedEach']+feed['loose']==feed['total']<=gear['ammoByFamily'][feed['ammo']]
    sp=max(1,((y['raw'][4]-10)//2)*r['raceFactor']*(2 if 520 in x['traits'] else 1))
    assert y['sp']==([sp,sp] if r['natural'] else 'inapplicable')
    for f in out['projections'][key]['sheet']['ammo']:assert f['loose']>=0 and f['loaded']+f['loose']==f['total']
for a,d,t,h in v['overflowCases']:assert t+max(t-20,0)+h==max(1,a+d) and h in (0,1)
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
type Projection=Pick<DraftView,'scores'|'afterAllocation'|'afterBackground'|'budgets'|'settlement'>&{sheet:Pick<Sheet,'name'|'age'|'sex'|'species'|'level'|'xp'|'leadership'|'hp'|'sp'|'naturalCasting'|'caps'|'load'|'ammo'|'feeds'|'clumsy'|'rates'|'preLoadDC'|'dodge'>}
"""
    src+='const nodes='+json.dumps(dict.fromkeys(sorted(seen),True))+' satisfies Record<Node,boolean>\n'
    src+='const cases='+dump(cases).strip()+' satisfies Record<string,{request:Request,response:Response}>\n'
    src+='const views='+dump(out['projections']).strip()+' satisfies Record<string,Projection>\n'
    f.write_text(src+(here/'negative.ts.txt').read_text())
    subprocess.run([root/'node_modules/.bin/tsc','--noEmit','--strict','--target','es2023','--moduleResolution','node','--skipLibCheck',f],cwd=root,check=True)
print('PASS',len(pins),'pins, 18 nodes,',len(out['projections']),'typed partial projections,',len(cases),'exchanges, 21 type refusals, draw reuse and exclusive start/release tables,',len(matrix),'prospective gates/cases. Planning only.')
assert sha(here/'creator.d.ts')==pins['WWTRPG-014-A-TECH-Types-v0.3.1.d.ts']
assert sha(next(here.glob('*Coordination-v0.3.1*')))==sha(next(inputs.glob('*Coordination-v0.3.1*')))
def verify_manifest(role):
    matches=re.findall(r'^([a-f0-9]{64})  (?:Handoffs/)?(WWTRPG-.*)$',next(inputs.glob('*-'+role+'-Handoff*')).read_text(),re.M)
    assert len(matches)>=3
    for digest,filename in matches:assert pins[filename]==digest,filename
verify_manifest('WORLD')
world=json.loads(next(inputs.glob('*WORLD-Vectors*')).read_bytes())
from fractions import Fraction
for key,trace in world['timing'].items():
    for j,(distance,n,d) in enumerate(v['route'][key]):
        elapsed,p,q=trace[j+1]
        speed=out['projections'][key]['sheet']['rates'][0]['feet']['value']
        assert Fraction(n,d)==elapsed+6*Fraction(p,q)==600+Fraction(6*distance,speed)
with tempfile.TemporaryDirectory() as tmp:
    base=Path(tmp)
    (base/'source').symlink_to(root,target_is_directory=True)
    (base/'TIP').write_bytes(subprocess.check_output(['git','rev-parse','ece5caba17c4d0e5bf198bbbef55e47d78b6f788^{commit}'],cwd=root))
    subprocess.run([sys.executable,'-B',next(inputs.glob('*WORLD-Check*')),inputs,base],cwd=inputs,check=True)
verify_manifest('UI')
import shutil
with tempfile.TemporaryDirectory() as td:
    pinned=Path(td)
    for path in [*inputs.glob('*UI-*'),*inputs.glob('*RULES-*'),*inputs.glob('*TECH-Types-v0.3.1*'),*inputs.glob('*Mountainhoof*'),old]:
        shutil.copyfile(path,pinned/path.name)
    subprocess.run([sys.executable,'-B',next(pinned.glob('*UI-Check*'))],cwd=pinned,check=True)
    print('PASS historical 04 checker using its original WORLD v0.3.1 dependency only')
assert world['examples']==json.loads(old.read_bytes())['examples']
import issuance
extra=issuance.run(inputs,world)
assert (here/'public-equipment.json').read_text()==dump(extra)
assert (here/'examples.json').read_text()==dump(dict(out,equipmentCases=extra))
with tempfile.TemporaryDirectory(dir=here) as td:
    f=Path(td)/'public.ts'
    f.write_text("import type {Sheet} from '../creator'\nconst samples="+dump(extra).strip()+" satisfies Record<string,Pick<Sheet,'items'|'ammo'|'feeds'>>\n")
    subprocess.run([root/'node_modules/.bin/tsc','--strict','--noEmit','--skipLibCheck','--target','es2023','--moduleResolution','node',f],cwd=root,check=True)
print('PASS successor 02 projection probes against WORLD v0.3.2, 16 dart pairs plus paid, dual and split')
ui=json.loads(next(inputs.glob('*UI-Examples*')).read_bytes())
assert ui['routeQA']==world['exactSeconds']==v['route']
assert set(ui['cards'])==set(out['projections'])
for k,view in out['projections'].items():
    card=ui['cards'][k];sheet=view['sheet'];inv=card['inventory']
    load=sheet['load']['value']
    assert all(load[q]==inv[q] for q in ('packHauler','soft','hard','chargedBulk'))
    row=v['positive'][k]
    if 'goodsGrant' in card:
        budget,=view['budgets']
        for a,b in [('used','value'),('remaining','unused')]:
            assert budget[a]['value']=={'numerator':card['goodsGrant'][b],'denominator':1}
    else:assert view['budgets']==[]
    if row['input']['background']==354:
        t=card['training']
        assert t['education']!=t['upbringing']
        assert [t['education'],t['upbringing'],t['independent']]==row['input']['branch']
    assert card['settlement']==view['settlement']['value']
    assert card['afterAllocation']==view['afterAllocation']['value']
    assert card['afterBackground']==view['afterBackground']['value']
    assert card['speeds']==[r['feet']['value'] for r in sheet['rates']]
    assert card['preLoadSpeeds']==[r['preLoadFeet']['value'] for r in sheet['rates']]
    assert card['clumsy']==sheet['clumsy']['value']
    assert card['sp']['state']==sheet['sp']['state']
    assert inv['dc']==sheet['dodge']['value'] and inv['preLoadDC']==sheet['preLoadDC']['value']
    assert inv['wallet']==sheet['caps']['value'] and inv['ammo']==sheet['ammo']
    assert inv['feeds']==[dict(kind=f['kind'],label=f['label'],current=f['rounds']['current']['value'],capacity=f['rounds']['capacity']['value']) for f in sheet['feeds']]
    if k in world['examples']:
        assert world['examples'][k]['expected']['raw']==card['raw']
assert len(world['timing'])==11 and set(world['timing'])==set(v['route'])<=set(world['examples'])
print('PASS TECH, UI and WORLD comparisons including all shared feed balances, prices, effects and clocks')
import zipfile
with zipfile.ZipFile(next(inputs.glob('*UI-Review*'))) as z:
    assert z.testzip() is None
    for row in z.read('SHA256SUMS').decode().splitlines():
        digest,name=row.split()
        assert pins[name]==digest==hashlib.sha256(z.read(name)).hexdigest()
for k,ex in world['examples'].items():
    y=ex['expected'];card=ui['cards'][k]
    assert card['skillStatus']==y['skillStatus']
    assert card['inventory']['chargedBulk']==y['gear']['chargedBulk']
    assert sorted(q['cost'] for q in card['quotes'])==sorted(y['learningCosts'].values())
print('PASS exact archived UI bytes and cross-specialist quote, status and load comparisons')
