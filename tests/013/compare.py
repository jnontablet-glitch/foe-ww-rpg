import json,sys,re,hashlib
from pathlib import Path
folder=Path(sys.argv[1])
count=0
def clean(x):
    global count
    if isinstance(x,list):return [clean(i) for i in x]
    if not isinstance(x,dict):return x
    if 'actors' in x:
        count+=1
        assert sum(bool(a['controlled']) for a in x['actors'])==1
        for a in x['actors']:
            assert a['controlled']==(x['actor']==a['handle'])
            assert a.pop('inspection')=={'audience':'self' if a['controlled'] else 'observed'}
    return {k:clean(v) for k,v in x.items()}
def norm(x):
    m={}
    return re.sub('[0-9a-f]{32}',lambda q:str(m.setdefault(q[0],len(m))),json.dumps(x,sort_keys=True))
for name,h in json.load(open('docs/013-a/frames.json')).items():
    b=(Path('tests/013/frames')/name).read_bytes()
    assert hashlib.sha256(b).hexdigest()==h
    live=clean(json.loads((folder/name).read_bytes()))
    if 'retry' in live:live['retry']['version']='ww12.wire.2'
    assert norm(json.loads(b))==norm(live),name
assert count==55,count
print('PASS 55 complete public frame comparisons with C after inspection, wire version and consistent opaque handle normalization')
