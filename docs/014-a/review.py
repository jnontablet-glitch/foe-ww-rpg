"""Run from checkout root with the exact adjacent review inputs directory."""
from pathlib import Path
import hashlib,json,subprocess,sys,tempfile,os
sys.dont_write_bytecode=True
from examples import examples
here=Path(__file__).resolve().parent
root=here.parents[1]
inputs=Path(sys.argv[1]).resolve()
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def get(k):return next(inputs.glob('*'+k+'*'))
def dump(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,indent=2)+'\n'
def read(k):return json.loads(get(k).read_bytes())
pins={p.name:sha(p) for p in sorted(inputs.glob('WWTRPG*'))}
assert len(pins)==19
assert pins==json.loads((here/'inputs.json').read_bytes())
for name,h in pins.items():
 if '-RULES-' in name and 'Handoff' not in name:assert h+'  '+name in get('RULES-Handoff').read_text()
 if '-WORLD-' in name and 'Handoff' not in name:assert h+'  '+name in get('WORLD-Handoff').read_text()
 if '-UI-' in name and 'Handoff' not in name:
  if name.endswith('.pdf'):
   raw=(inputs/name).read_bytes()
   assert len(raw)==309771 and raw[284794:284800]==b'%%EOF\n' and b'/C2PA_Manifest' in raw[284800:]
   h=hashlib.sha256(raw[:284800]).hexdigest()
   print('PASS stored PDF and original pre-credential revision',h,flush=True)
  assert h+'  '+name in get('UI-Handoff').read_text()
assert get('TECH-Types').read_bytes()==(here/'creator.d.ts').read_bytes()
subprocess.run([sys.executable,'-B',get('UI-Check'),inputs],cwd=inputs,check=True)
ui=read('UI-Examples')
world=read('WORLD-Vectors')
assert world['productionStarts']==0 and world['tip']=='ece5caba17c4d0e5bf198bbbef55e47d78b6f788'
with tempfile.TemporaryDirectory() as td:
 tmp=Path(td)
 (tmp/'TIP').write_text(world['tip']+'\n')
 (tmp/'source').symlink_to(root,target_is_directory=True)
 subprocess.run([sys.executable,'-B',get('WORLD-Check'),inputs,tmp],cwd=inputs,check=True)
subprocess.run([sys.executable,'-B',get('RULES-Check')],cwd=inputs,check=True)
c,v,g=map(read,['Catalog','Vectors','Graph'])
seen=set()
for n in g['nodes']:
 assert n['id'] not in seen and set(n['parents'])<=seen
 seen.add(n['id'])
assert len(seen)==13 and all(t['expected']['decisionPending'] for t in v['positive'].values())
pairs=examples(c,v,g,sha(get('Catalog')))
def result(k):return pairs[k]['response']['result']
for name,speed,hp,sp,caps in [('doctor',25,7,8,25),('veteran',30,10,1,0)]:
 d=result(name);s=d['sheet'];e=v['positive'][name]['expected']
 assert [(x['quantity'],x['origin'],x['rounds'].get('value',{}).get('current',{}).get('value')) for x in s['items']]==[(y['quantity'],y['source'],y.get('rounds')) for y in ui['pair'][name]['items']]
 assert not d['ready'] and d['review'] is None and d['rollStatus']=='verified'
 assert [sum(t) for t in d['roll']['faces']]==d['roll']['base']
 assert [z['raw']['value'] for z in s['scores']]==e['final']
 assert [z['baseMod']['value'] for z in s['scores']]==[(x-10)//2 for x in e['final']]
 assert len(s['skills'])==27 and {r['label']:r['baseline']['value'] for r in s['skills']}==e['skillBase']
 assert s['rates'][0]['feet']['value']==speed and s['caps']['value']==caps
 for k,x in [('hp',hp),('sp',sp)]:assert [s[k][t]['value'] for t in ('current','capacity')]==[x,x]
 assert all(b['available']['value']['numerator']==b['remaining']['value']['numerator']+b['used']['value']['numerator'] for b in d['budgets'])
 assert sum(t['quantity'] for t in s['items'] if t['label']=='Travel Rations')==e['inventoryTotals']['1228']
items=result('veteran')['sheet']['items']
assert sum(t['quantity'] for t in items if t['label']=='9mm')+sum(t['rounds']['value']['current']['value'] for t in items if t['rounds']['state']=='known')==90
change=result('change')
assert change['before']['roll']==change['after']['roll']
assert [r['label'] for r in change['after']['sheet']['spells']]==['Telekinesis']
assert all(x['request']['command']['op']==x['response'].get('op',x['request']['command']['op']) for x in pairs.values())
assert not any(k in json.dumps(pairs) for k in ['artifact','sample.pc','qa.rules','headDigest','"source"','"ledger"','"actorId"'])
assert sha(here/'creator.d.ts') in get('UI-Delta').read_text()
assert sha(get('WORLD-Vectors')) in get('UI-Delta').read_text()
assert {x['label']:x['baseline']['value'] for x in change['after']['sheet']['skills']}==ui['correction']['expected']['skillBase']
assert result('reverse')['after']['sheet']==change['before']['sheet']
assert pairs['apply']==pairs['retryAfterLostReply']
assert result('roll')['roll']==change['before']['roll']
twins=result('sameNameDisplayOnly')['entries']
assert twins[0]['name']==twins[1]['name'] and twins[0]['entry']!=twins[1]['entry'] and twins[0]['displayCode']!=twins[1]['displayCode']
for key in ['duplicate','feed']:
 view=result(key)['after']
 assert any(x['slot']==view['issues'][0]['slot'] for x in view['slots'])
matrix=json.loads((here/'matrix.json').read_bytes())
assert set(row['gate'] for row in matrix)==set(range(1,8)) and len({row['id'] for row in matrix})==len(matrix)
for name,record in pairs.items():
 if record['response']['ok'] and 'ready' in record['response']['result']:assert not result(name)['ready']
assert (here/'examples.json').read_text()==dump(pairs)
with tempfile.TemporaryDirectory(dir=here) as tmp:
 f=Path(tmp)/'examples.ts'
 src="import type {Request,Response,Inspection,Replies,Command} from '../creator'\n"
 src+="type Same<T extends never> = T\ntype Check=Same<Exclude<keyof Replies, Command['op']>|Exclude<Command['op'],keyof Replies>>\n"
 src+='const cases = '+dump(pairs).strip()+' satisfies Record<string,{request:Request,response:Response}>\n'
 src+=(here/'negative.ts.txt').read_text()
 f.write_text(src)
 subprocess.run([root/'node_modules/.bin/tsc','--noEmit','--strict','--skipLibCheck','--target','es2023','--moduleResolution','node',f],cwd=root,check=True)
print('PASS 19 file identities, 13-node DAG,',len(pairs),'typed exchanges, 2 conditional sheets, retained dice, skill branch, lot conservation,',len(matrix),'planned cases. Planning only.')
