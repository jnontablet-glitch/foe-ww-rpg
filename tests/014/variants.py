"""Test-only scratch builds. Repin an isolated copy of exactly one source at a time."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import json,shutil,sys,subprocess
origin=Path.cwd()
dest=Path(sys.argv[1]).resolve()
dest.mkdir(parents=True,exist_ok=True)
def sha(p):return sha256(p.read_bytes()).hexdigest()
def replace(p,a,b):
 text=p.read_text()
 assert a in text
 p.write_text(text.replace(a,b))
def build(key):
 with TemporaryDirectory(dir=origin.parent) as temp:
  tree=Path(temp)
  for name in ['core012c','docs/012-c','core014','player014','packages/characters014','packages/characters013','content/014','content/015','docs/014-a']:
   shutil.copytree(origin/name,tree/name)
  (tree/'sandbox012/dist').mkdir(parents=True)
  shutil.copyfile(origin/'sandbox012/dist/locale.json',tree/'sandbox012/dist/locale.json')
  (tree/'core013').mkdir()
  shutil.copyfile(origin/'core013/codec.mjs',tree/'core013/codec.mjs')
  (tree/'node_modules').symlink_to(origin/'node_modules',target_is_directory=True)
  folder=tree/'content/014'
  compiler=folder/'compile.mjs'
  manifest=tree/'docs/014-a/inputs.json'
  source=next(folder.glob('*RULES-Catalog*'))
  delta=next(folder.glob('*Addendum*'))
  manifest0,source0,delta0=map(sha,[manifest,source,delta])
  c=json.loads(source.read_text())
  a=json.loads(delta.read_text())
  if key=='bonus':a['hoarder']['bonusEach']+=1
  elif key=='check':a['stableBred']['carefulTraining']['effect']['add']+=1
  elif key=='debtor':
   b=c['backgrounds']['457']
   assert b['goods']['maxCaps']==b['goodsLimitCaps']==75
   b['goods']['maxCaps']=b['goodsLimitCaps']=50
   b['kit']['rule']=b['kit']['rule'].replace('75','50')
  elif key=='price':c['items']['2695']['capsPerPrintedLot']+=1
  elif key=='threshold':c['tiers'][1][2]=4
  elif key=='raw':c['traits']['526']['raw']['END']=-4
  elif key=='feed':
   c['ammo']['feedRules']['1445']['capacity']+=1
   inventory=tree/'content/015/catalog.json'
   old=sha(inventory)
   sku=json.loads(inventory.read_text())
   sku['magazines'][sku['feeds']['1445']['defaultMagazine']]['capacity']+=1
   inventory.write_text(json.dumps(sku))
   replace(inventory.with_suffix('.mjs'),old,sha(inventory))
  elif key=='talk':c['formulas']['start']['talkSeconds']+=10
  elif key=='cadence':replace(compiler,'cadence:600','cadence:620')
  elif key=='load':replace(compiler,'haulerDivisor:4','haulerDivisor:5')
  if key in ['debtor','price','threshold','raw','feed','talk']:
   source.write_text(json.dumps(c,ensure_ascii=False,indent=2)+'\n')
   replace(manifest,source0,sha(source))
   replace(compiler,manifest0,sha(manifest))
   a['basis']['sha256'][source.name]=sha(source)
  if key in ['debtor','price','threshold','raw','feed','talk','bonus','check']:
   delta.write_text(json.dumps(a,ensure_ascii=False,indent=2)+'\n')
   replace(compiler,delta0,sha(delta))
  for consumer in ['core014/worker.mjs','core014/site.mjs','packages/characters014/draft.mjs','player014/transport.mjs']:
   assert sha(tree/consumer)==sha(origin/consumer)
  subprocess.run(['node','core014/build.mjs',dest/key],cwd=tree,check=True)
  assert sha(dest/key/'transport.mjs')==sha(dest/'base/transport.mjs')
for k in 'base bonus check price threshold raw feed talk cadence load debtor'.split():build(k)
