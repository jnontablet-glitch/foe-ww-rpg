"""Static planning checks only. No simulation, imports or game writes."""
import json, pathlib, collections
def read(k):
 return json.loads(pathlib.Path(__file__).with_name('WWTRPG-012-A-RULES-'+k+('-v0.3.json' if k=='Vectors' else '-v0.2.json')).read_text())
v,s=read('Vectors'),read('Sources')
def check(x,label):
 if not x: raise ValueError(label)
old={x['id']:x for x in v['legacy']['cases']}
cases={x['id']:x for x in v['tests']}
check(len(old)==42 and len(cases)==56 and not old.keys() & cases.keys(),'ids')
check(all(not c['live'] for c in old.values()),'legacy')
for i in ['D3','D4']:check(old[i]['scope']=='isolated-geometry',i)
for i in ['R5','R6']:check(old[i]['scope']=='isolated-quiet-dungeon',i)
for i in range(14,18):check(cases['D'+str(i)]['result']=='gate','mixed')
g=v['fixture']; cells=g['cells']; occ={t[1] for t in g['actors'].values()}
def dist(a,b):return sum(abs(i-j) for i,j in zip(cells[a],cells[b]))
check(len(occ)==3 and all(dist(*e)==1 for e in g['edges']),'geometry')
def edge(a,b):
 return next((e for e in g['edges'] if e in (a+b,b+a)),None)
def legal(a,b,opened):
 e=edge(a,b)
 return bool(e and e not in g['walls'] and b not in occ and b!=g['solid'] and (e!=g['door'] or opened))
for k,c in cases.items():
 check(c['ref'] in s['keys'],k)
 a=v['defaults']|c['setup']; b=a|c['delta']; op=c['action']; commit=c['result']=='commit'
 check((commit and b['revision']==a['revision']+1) or (not commit and not c['delta']),k)
 if op.startswith('walk ') and c['scope']=='settlement-candidate':
  path=op.split()[1]
  ok=path[0]==a['at'] and all(legal(u,w,a['open']) for u,w in zip(path,path[1:]))
  check(commit==ok,k)
  if ok:check(b['at']==path[-1] and b['used']==a['used']+5*(len(path)-1) and b['primary']==a['primary'],k)
 if op.startswith('talk '):
  who=op.split()[1]; target=g['actors'].get(who)
  ok=bool(target and target[2]==a['at'] and dist(a['at'],target[1])==1 and edge(a['at'],target[1]) in ['AH','JM','KO'] and a['primary'] and not any(a.get(x) for x in ['foreign','stale','movedSincePreview']))
  check(commit==ok,k)
  if ok:check(b['topics']==a['topics']+[who+'.intro'] and not b['primary'] and a['elapsed']==b['elapsed'],k)
 if op=='close':
  check(commit==bool(a['used'] or not a['primary']),k)
  if commit: check(b['elapsed']==a['elapsed']+600 and b['primary']==1 and b['used']==0,k)
 if k.startswith('C'):
  day,r=divmod(23*3600+50*60+b['elapsed'],86400)
  check(c['feedback']==f'day {day+1} {r//3600:02d}:{r//60%60:02d}:{r%60:02d}',k)
for i,j in [('I10','I11'),('T6','T7')]:
 check(all(cases[i][x]==cases[j][x] for x in ['action','feedback','delta','result']),i)
remaining=cases['P13']['setup']['edges']; used=2995; stops=[]
while remaining:
 n=min(remaining,(3000-used)//5);remaining-=n;used+=5*n
 if remaining: stops.append(602-remaining);used=0
check(stops==[1,601] and used==5,'multiple pauses')
check(cases['P9']['delta']=={'pending':None,'revision':2} and cases['P10']['result']=='retry','cancel')
def verify_chain(t,steps):
    actions=['start','talk w','continue w','walk ABA','restore','reread w','retry original w','fresh spent w','close','walk ABCKJ','talk p']
    check([x['action'] for x in steps]==actions,'S04 sequence')
    state=dict(at='A',used=0,revision=0,primary=1,elapsed=0,ordinal=0,replies=dict(w=None,p=None,s=None),draws=0,job=False)
    for op,row in zip(actions,steps):
        if op in ('talk w','talk p'):
            who=op[-1]
            check(state['at']==g['actors'][who][2] and state['primary']==1,'approach')
            if who=='p':
                pre=dict(state,topics=[x for x in state['replies'].values() if x])
                check(all(pre[k]==val for k,val in t['setup'].items()),'T18 before')
            state['replies'][who]=who+'.intro'
            state['primary']=0
            state['revision']+=1
            if who=='p':
                check(t['delta']==dict(primary=0,revision=state['revision'],topics=['w.intro','p.intro']),'T18 after')
        elif op.startswith('walk '):
            path=op.split()[1]
            check(state['at']==path[0] and all(legal(u,w,False) for u,w in zip(path,path[1:])),'route')
            state['used']+=5*(len(path)-1)
            state['at']=path[-1]
            state['revision']+=1
        elif op=='close':
            state.update(used=0,primary=1,ordinal=state['ordinal']+1,elapsed=state['elapsed']+600,revision=state['revision']+1)
        check(row==dict(state,action=op),'S04 '+op)
    check(state['revision']==5 and state['replies']['s'] is None,'S04 terminal')
chain=v['S04']
check(chain['receiptRevisionOnExactRetry']==1 and chain['freshSpentResult']=='reject','retries')
verify_chain(cases['T18'],chain['steps'])
import copy
bad=copy.deepcopy(cases['T18'])
bad['setup']['revision']=3
bad['delta']['revision']=4
try:verify_chain(bad,chain['steps'])
except ValueError as e:check(str(e)=='T18 before','witness')
else:raise ValueError('v0.2 revision error undetected')
print('PASS: 42 historical and 56 supplemental descriptions, selected static properties.')
print('PASS: 11 S04 snapshots, T18 R4 to R5, old R3 to R4 rejected. No runtime or independent QA.')
