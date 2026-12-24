"""Offline editorial checks + sample slices. No session, commands, persistence or runtime."""
from collections import deque
from copy import deepcopy
import json, re, sys
from pathlib import Path
if not __debug__: raise SystemExit('Enable assertions')
root=Path(__file__).parent
def file(k):return root/f'WWTRPG-012-A2-WORLD-{k}-v0.1.json'
def encode(x):return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
def cell(x,y):return f'c{x:02}.{y:02}'
def pair(a,b):return tuple(sorted((a,b)))
def coords(k):return [int(n) for n in k[1:].split('.')]
def adjacent(a):
 x,y=coords(a)
 return [cell(x,y-1),cell(x+1,y),cell(x,y+1),cell(x-1,y)]
def flood(g,a):
 paths={a:[a]};q=deque([a])
 while q:
  k=q.popleft()
  for b in g[k]:
   if b not in paths:paths[b]=paths[k]+[b];q.append(b)
 return paths
def verify(d):
 rows=sum([d[k] for k in ['cells','edges','actors','objects','doors']],[])
 ids=[r['id'] for r in rows]
 assert len(ids)==len(set(ids)) and all(re.fullmatch('[A-Za-z][A-Za-z0-9._-]{0,63}',k) for k in ids),'identity'
 assert len(encode(d))<=8388608 and len(d['areas'])<=32 and len(d['actors'])<=64 and len(d['objects'])<=256
 assert d['clock']==dict(yearAEW=299,originDay=1,originSecond=28800,elapsedSeconds=0,roundOrdinal=0)
 C={r['id']:r for r in d['cells']};E={r['id']:r for r in d['edges']}
 assert len(C)==768 and all(0<=c['x']<32 and 0<=c['y']<24 and c['id']==cell(c['x'],c['y']) and c['area'] in d['areas'] for c in C.values()),'coordinate'
 links={}
 for r in E.values():
  a,b=r['ends']
  assert a in C and b in C and b in adjacent(a),'endpoint'
  assert pair(a,b) not in links,'duplicate edge'
  links[pair(a,b)]=r
  t=r['kind']
  assert t in ['solid','passage','counter','wall','door'] and r['sight']==(t in ['counter','passage']) and r['interaction']==(t=='passage'),'barrier'
  assert (t=='solid')==(not C[a]['walkable'] or not C[b]['walkable']),'solid'
 assert len(links)==1480
 assert len(d['doors'])==len([e for e in E.values() if e['kind']=='door'])==2
 for door in d['doors']:
  r=E[door['edge']]
  assert r['kind']=='door' and r['door']==door['id'] and door['approaches']==r['ends']
  assert all(door[k] is True for k in ['operable','openedPreviously','cleared','knownOnSight']) and not door['locked'] and not door['open'],'history'
  assert door['whenOpen']==dict(sight=True,interaction=True,passage=True)
 actors=d['actors'];player,=[a for a in actors if a['controlled']]
 assert player['cell']==d['grid']['entry']
 occupied=set()
 for o in actors+d['objects']:
  k=o['cell']
  assert k in C and C[k]['walkable'],'position'
  if o is not player and o.get('blocks',True):
   assert k not in occupied,'overlap'
   occupied.add(k)
 assert player['cell'] not in occupied,'spawn'
 floor={k for k in C if C[k]['walkable']}-occupied
 G={k:[b for b in adjacent(k) if b in floor and links[pair(k,b)]['kind']=='passage'] for k in floor}
 assert all(G.values()) and set(flood(G,player['cell']))==floor,'stranded'
 facts=set(ids)
 for a in actors:
  assert a['template'] in d['templates'] and a['footprint']==1 and not a['state']['earnedReplies']
  assert len(a['name'].encode())<=96 and 0<len(a['description'].encode())<=2048
  assert a['controlled'] or 1<=len(a['topics'])<=16
  for q in a['topics']:
   for k in [q['id'],q['replyKey']]:
    assert k not in facts and k.startswith(a['id']+'.'),'topic'
    facts.add(k)
   assert 0<len(q['question'].encode())<=96 and 0<len(q['answer'].encode())<=2048 and len(q['answer'].splitlines())<=16
 for o in actors+d['objects']:
  if o is player:continue
  k=o['cell']; origins=[p['cell'] for p in o['approaches']]
  assert 1<=len(origins)<=4 and len(origins)==len(set(origins))
  for p in o['approaches']:
   a=p['cell']
   assert a in floor and a in adjacent(k),'range'
   edge=links[pair(a,k)]
   assert p['edge']==edge['id'] and edge['interaction'] and edge['sight'],'obstruction'
 rays={k:[] for k in C if C[k]['walkable']}
 for line in d['visibility']['lines']:
  a=line['origin'];k=a;path=[]
  assert 1<=len(line['edges'])<=8
  for i,id in enumerate(line['edges']):
   assert id in E and k in E[id]['ends'],'sight'
   r=E[id];b=next(v for v in r['ends'] if v!=k)
   if not i:direction=adjacent(k).index(b)
   assert adjacent(k)[direction]==b,'sight'
   path.append((id,b));k=b
   if r['kind'] in ('solid','wall'):assert i==len(line['edges'])-1,'sight'
  rays[a].append(path)
 assert all(len(v)==4 and len({p[0][0] for p in v})==4 for v in rays.values())
 near={k:[] for k in rays}
 for a,b,ids in d['visibility']['nearAllEdges']:
  assert a in rays and b in rays and 1<=len(ids)<=128
  x,y=coords(a);u,v=coords(b)
  # Ordered grid boundary times, scaled to a common denominator.
  w,h=abs(u-x),abs(v-y)
  assert w*h and w+h<=6
  sx=1 if x<u else -1;sy=1 if y<v else -1
  xs={(2*i+1)*h for i in range(w)};ys={(2*j+1)*w for j in range(h)}
  want=[]
  for t in sorted(xs|ys):
   z=cell(x,y);east=cell(x+sx,y);south=cell(x,y+sy)
   if t in xs:want.append(pair(z,east))
   if t in ys:want.append(pair(z,south))
   if t in xs:x+=sx
   if t in ys:y+=sy
   if t in xs&ys:want.extend([pair(east,cell(x,y)),pair(south,cell(x,y))])
  assert [pair(*E[id]['ends']) for id in ids]==want
  assert all(E[id]['kind'] not in ('wall','solid') for id in ids)
  near[a].append((b,ids))
 assert sum(map(len,rays.values()))+sum(map(len,near.values()))<=65536
 return C,E,G,rays,near
D=json.loads(file('Draft').read_text())
C,E,G,rays,near=verify(D)
def mutate(d,n):
 a=d['actors'];e=d['edges'];b=a[2]
 if n==0:a[2]['id']=a[1]['id']
 if n==1:d['cells'][1]['x']=2
 if n==2:e[0]['ends'][0]='missing'
 if n==3:e[1]['ends']=e[0]['ends'][::-1]
 if n==4:d['doors'][0]['cleared']=False
 if n==5:b['cell']=a[1]['cell']
 if n==6:b['cell']=cell(2,4)
 if n==7:b['cell']=a[0]['cell']
 if n==8:b['topics'][0]['replyKey']=a[1]['topics'][0]['replyKey']
 if n==9:b['approaches'][0]['cell']=cell(15,7)
 if n==10:b['approaches'][0].update(cell=cell(15,6),edge='e15.05-15.06')
 if n==11:d['visibility']['lines'][0]['edges'][0]='missing'
 if n==12:
  for r in e:
   if cell(5,16) in r['ends']:r.update(kind='wall',sight=False,interaction=False)
 if n==13:next(r for r in e if r['kind']=='counter')['interaction']=True
negatives=[]
for n,reason in enumerate('identity coordinate endpoint duplicate_edge history overlap position spawn topic range obstruction sight stranded barrier'.split()):
 bad=deepcopy(D);mutate(bad,n)
 try:verify(bad)
 except AssertionError as exc:assert str(exc)==reason.replace('_',' '),(n,str(exc))
 else:raise AssertionError(n)
 negatives.append(reason)
def sight(a,opened=()):
 seen={a};edges=set()
 for ray in rays[a]:
  for k,b in ray:
   edges.add(k);r=E[k]
   if r['kind']=='solid':seen.add(b);break
   if not r['sight'] and r.get('door') not in opened:break
   seen.add(b)
 for b,required in near[a]:
  if all(E[k]['sight'] or E[k].get('door') in opened for k in required):seen.add(b)
 edges.update(k for k,e in E.items() if set(e['ends'])<=seen)
 return seen,edges
def sample(x,y,opened=(),prior=()):
 a=cell(x,y);seen,edges=sight(a,opened)
 live=[o for o in D['actors'][1:]+D['objects'] if o['cell'] in seen]
 blocked={o['cell'] for o in live if o.get('blocks',True)}
 return dict(at=[x,y],surfaces=[[ *coords(k),C[k]['surface']] for k in sorted(seen)],remembered=[coords(k) for k in sorted(set(prior)-seen)],barriers=[dict(near=[coords(k) for k in E[id]['ends'] if k in seen],kind='open' if E[id].get('door') in opened else E[id]['kind']) for id in sorted(edges) if E[id]['kind'] not in ('solid','passage')],targets=[dict(label=o.get('name',o.get('label')),at=coords(o['cell']),inReach=a in [p['cell'] for p in o['approaches']]) for o in live],floor=[coords(k) for k in sorted(seen-blocked) if C[k]['walkable']])
views={name:sample(x,y) for name,x,y in [('start',5,16),('west',8,16),('north',9,15),('counter',15,6),('printWest',14,5),('printEast',16,5),('blind',26,5),('bindNorth',25,4),('bindSouth',25,6),('sign',7,16),('outside',15,10)]}
views['opened']=sample(15,10,['door.loading'])
views['away']=sample(5,9,prior=set().union(*(sight(cell(x,16))[0] for x in range(5,9)),*(sight(cell(5,y))[0] for y in range(10,16))))
assert all(t['label']!='Fair Weight' for t in views['away']['targets']) and all(t['label']!='Line Feed' for t in views['blind']['targets'])
def target(k,n):return next(t for t in views[k]['targets'] if t['label']==n)
for name,keys in [('Fair Weight',['west','north']),('Blue Carbon',['printWest','printEast']),('Line Feed',['bindNorth','bindSouth'])]:
 assert all(target(k,name)['inReach'] for k in keys)
assert all(p in views['counter']['floor'] for p in [[16,6],[16,5],[14,6],[14,5]])
assert not target('counter','Blue Carbon')['inReach'] and not target('start','Fair Weight')['inReach']
assert [15,9] not in views['outside']['floor'] and [15,9] in views['opened']['floor']
routes={}
for name,points in dict(west=[(5,16),(8,16)],alternate=[(5,16),(5,15),(9,15)],tour=[(5,16),(8,16),(14,5),(25,4),(5,16)],reverse=[(5,16),(25,4),(14,5),(8,16),(5,16)]).items():
 path=[cell(*points[0])]
 for p in points[1:]:path+=flood(G,path[-1])[cell(*p)][1:]
 chunks=[];i=0
 while i<len(path)-1:
  j=i+1
  while j<len(path) and j-i<=8 and (coords(path[j])[0]==coords(path[i])[0] or coords(path[j])[1]==coords(path[i])[1]) and path[j] in sight(path[i])[0]:j+=1
  assert j>i+1
  chunks.append([coords(k) for k in path[i:j]]);i=j-1
 routes[name]=dict(feet=5*(len(path)-1),sightLimitedLegs=chunks)
longest=max((len(path)-1,a,b) for a in G for b,path in flood(G,a).items())
report=dict(status='Editorial coordinate examples only. No engine frames or handles.',freeCells=len(G),longestShortestClosed=list(longest),lines=len(D['visibility']['lines'])+len(D['visibility']['nearAllEdges']),negativeEdits=negatives,routes=routes,views=views)
# Standalone size specimen. Handles are placeholders and cannot be used for play.
def specimen(name):
 v=views[name];at=v['at'];positions={cell(x,y):[x,y] for x,y,_ in v['surfaces']}
 refs={}
 def ref(k):
  if k not in refs:refs[k]=format(len(refs)+1,'032x')
  return refs[k]
 frame=dict(session=ref('session'),revision=0,context='settlement',actor=ref('player'),clock=D['clock']|dict(day=1,time='08:00:00'),primary=1,usedFt=0,remainingFt=3000,closeEligible=False,pending=False,terrain=[],actors=[dict(handle=ref('player'),at=at,name='Brass Key',controlled=True)],objects=[],edges=[],remembered=v['remembered'])
 for k,p in positions.items():
  frame['terrain'].append(dict(handle=ref(k),at=p,surface=C[k]['surface'],walkable=p in v['floor']))
 for k,r in E.items():
  a,b=r['ends']
  if a not in positions or b not in positions:continue
  frame['edges'].append(dict(handle=ref(k),ends=[ref(a),ref(b)],kind=r['kind'],passable=r['kind']=='passage',sight=r['sight']))
 for o in D['actors'][1:]+D['objects']:
  if o['cell'] not in positions:continue
  reach=any(coords(p['cell'])==at for p in o['approaches'])
  row=dict(handle=ref(o['id']),at=positions[o['cell']],label=o.get('name',o.get('label')),inReach=reach,description=o.get('description',o.get('text')),actions=['Select','Read'])
  if 'topics' in o:
   if reach:
    row['actions'].append('Talk')
    row['topics']=[dict(handle=ref(q['id']),label=q['question']) for q in o['topics']]
   else:row['actions'].append('Preview')
   frame['actors'].append(row)
  else:
   if reach:row['actions'].append('Inspect')
   frame['objects'].append(row)
 return frame
frames={k:specimen(k) for k in ['start','west','north','counter','printEast','blind','bindNorth']}
assert not any('replyKey' in str(f) for f in frames.values())
assert [a['label'] for a in frames['start']['actors'][1:]]==['Fair Weight']
assert not frames['blind']['actors'][1:]
sizes={k:len(encode(v)) for k,v in frames.items()}
assert max(sizes.values())<2097152
report.update(sampleBytes=sizes,independentFreshPositionSpecimens=frames)
def shape(o):
 values=list(o.values()) if isinstance(o,dict) else o if isinstance(o,list) else []
 if isinstance(o,dict):assert len(o)<=64
 if isinstance(o,list):assert len(o)<=65536
 z=[shape(v) for v in values]
 return 1+sum(n for n,h in z),1+max([h for n,h in z],default=0)
n,h=shape(D)
assert n<=1048576 and h<=16
report.update(localeBytes=len(encode(D)),values=n,depth=h)
print(n,h,sizes)
# Editorial rejection and disclosure probes, independent of dialogue and job state.
for a in D['actors'][1:]:
 assert a['cell'] not in G and C[a['cell']]['walkable']
 for p in a['approaches']:
  assert a['cell'] in sight(p['cell'])[0]
for door in D['doors']:
 a,b=door['approaches']
 assert b not in G[a] and a not in G[b] and G[a] and G[b]
 assert b not in sight(a)[0] and a not in sight(b)[0]
 assert b in sight(a,[door['id']])[0] and a in sight(b,[door['id']])[0]
for a,b in [((15,6),(15,5)),((26,5),(25,5))]:
 assert cell(*a) not in [p['cell'] for o in D['actors'] if o['cell']==cell(*b) for p in o['approaches']]
assert cell(15,15) not in G and C[cell(15,15)]['walkable']
assert cell(7,17) in G
assert cell(9,16) not in G[cell(8,16)]
assert set(G[cell(5,16)])==set(adjacent(cell(5,16)))
# Compare a concealed resident and ordinary detail before/after omission in a disposable copy.
original=D
D=deepcopy(D)
D['actors'].pop()
D['objects'].pop(2)
assert specimen('start')==frames['start']
assert sample(5,16)==views['start']
D=original
if '--write' in sys.argv:file('Evidence').write_bytes(encode(report))
assert json.loads(file('Evidence').read_text())==report
print('PASS',len(G),longest,report['lines'],len(negatives),{k:v['feet'] for k,v in routes.items()},max(len(encode(x)) for x in views.values()))
