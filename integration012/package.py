"""Build frozen dependencies and assemble a reviewed UI. Preflight cannot emit a player."""
from pathlib import Path
from hashlib import sha256
from subprocess import run,check_output
import argparse, json, zipfile

ROOT=Path(__file__).resolve().parents[1]
HERE=ROOT/'integration012'
BASE='a6832a6fd303840ec136b5033e53387447bd0a5d'
TREE='3094e427e609b6cb3ca6ee70e211d413bcba7654'

def require(condition, detail):
    if not condition:
        raise ValueError(detail)

def git(*args):
    return check_output(['git',*args],cwd=ROOT,text=True).strip()

def verify(base,manifest):
    files={}
    for line in manifest.read_text().splitlines():
        digest,name=line.split('  ',1)
        data=(base/name).read_bytes()
        require(sha256(data).hexdigest()==digest, 'pin drift '+name)
        files[name]=data
    return files

def assemble():
    require(git('rev-parse',BASE+'^{tree}')==TREE,'wrong B1 tree')
    git('merge-base','--is-ancestor',BASE,'HEAD')
    git('merge-base','--is-ancestor','cd8901090a3d5566692ab0a3f5ac2df92179d482',BASE)
    git('merge-base','--is-ancestor','1d98d6910296b4faded7b543c4d2c90296827d3c',BASE)
    require(not git('diff','--name-only',BASE,'--','sandbox012','apps','packages','content','package.json','package-lock.json'),'frozen path changed')
    require(not git('status','--porcelain','--untracked-files=all'),'dirty checkout')
    verify(ROOT/'sandbox012/frozen',ROOT/'sandbox012/frozen/SOURCES.sha256')
    for script in ['sandbox012/build.mjs','apps/dispatch/build.mjs']:
        run(['node',script],cwd=ROOT,check=True)
    worker=verify(ROOT/'sandbox012/dist',HERE/'worker.sha256')
    legacy=verify(ROOT/'dist/dispatch',HERE/'legacy.sha256')
    data={k:worker[k] for k in ('entry.mjs','worker.mjs','locale.json','client.mjs')}
    data.update({'last-dispatch/'+k:v for k,v in legacy.items()})
    return data

def reviewed(ui,tip,allow):
    require(tip=='2b083527c9bfbe8f41f530e369d44252c038cd77','04 tip mismatch')
    require(git('rev-parse',tip+'^{tree}')=='bef246c5ef88e7873a6f5ddc393b33b8a44e8277','04 tree mismatch')
    require(git('rev-parse',tip+'^')=='7947de8a7201b4c84549d063288ac6b8ff353fa5' and git('rev-parse',tip+'^^')==BASE,'04 parent mismatch')
    require(set(allow)=={'player012','tests/012-ui'},'unreviewed scope')
    verify(ROOT,HERE/'ui.sha256')
    git('merge-base','--is-ancestor',BASE,tip)
    git('merge-base','--is-ancestor',tip,'HEAD')
    require(git('merge-base',BASE,tip)==BASE,'unrelated UI')
    scope=git('diff','--name-only',BASE,tip).splitlines()
    roots={s.strip('/')+'/' for s in allow}
    require(all(p.startswith(tuple(roots)) and not p.startswith(('integration012/','sandbox012/','apps/dispatch/','packages/','content/')) for p in scope),'review UI scope')
    require(all(p.startswith(tuple(roots|{'integration012/'})) for p in git('diff','--name-only',BASE,'HEAD').splitlines()),'review combined scope')
    require(not git('diff','--name-only',tip,'HEAD','--',*allow),'UI changed since specialist handoff')
    require((ui/'index.html').is_file(),'missing Paperweight index')
    result={}
    for p in ui.rglob('*'):
        require(not p.is_symlink(),'symlink')
        if p.is_dir(): continue
        name=p.relative_to(ui).as_posix()
        require(not name.startswith('last-dispatch/') and not name.startswith('.') and not any(t in name.lower().split('/') for t in ['test','tests','fixtures','inspector','evidence']),'unexpected presentation path '+name)
        require(p.suffix.lower() in {'.html','.js','.mjs','.css','.woff2','.png','.svg','.ico'},'unreviewed asset type '+name)
        data=p.read_bytes()
        if p.suffix in {'.html','.js','.mjs'}:
            for marker in [b'worker inspector',b'ww12.locale.1',b'locale.json',b'ww12.save.1',b'fault.mjs']:
                require(marker not in data,'private or test reference in '+name)
        result[name]=data
    require(result=={Path(k).name:v for k,v in verify(ROOT,HERE/'ui.sha256').items()},'wrong presentation bytes')
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('out',type=Path)
    parser.add_argument('--preflight',action='store_true')
    parser.add_argument('--ui',type=Path)
    parser.add_argument('--tip')
    parser.add_argument('--allow',action='append')
    args=parser.parse_args()
    require(not args.out.exists(),'use a fresh output path')
    require((args.preflight and not any([args.ui,args.tip,args.allow])) or (not args.preflight and all([args.ui,args.tip,args.allow])),'choose preflight or complete candidate')
    files=assemble()
    if not args.preflight:
        del files["client.mjs"]
        ui=reviewed(args.ui,args.tip,args.allow)
        for name,data in ui.items():
            require(name not in files or files[name]==data,'asset collision '+name)
            files[name]=data
    require(len({n.casefold() for n in files})==len(files),'duplicate path')
    require(('index.html' in files)!=args.preflight,'wrong entry family')
    args.out.mkdir(parents=True)
    target=args.out/'site'
    for name,data in sorted(files.items()):
        p=target/name
        p.parent.mkdir(exist_ok=True,parents=True)
        p.write_bytes(data)
    (args.out/'ASSETS.sha256').write_text(''.join(sha256(v).hexdigest()+'  '+n+'\n' for n,v in sorted(files.items())))
    if not args.preflight:
        with zipfile.ZipFile(args.out/'player.zip','w') as z:
            for name,data in sorted(files.items()):
                z.writestr(zipfile.ZipInfo(name,(2026,12,24,0,0,0)),data,compress_type=zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(args.out/'player.zip') as z:
            require(z.testzip() is None and {k:z.read(k) for k in z.namelist()}==files,'archive mismatch')
            z.extractall(args.out/'extracted')
    meta={'preflight':args.preflight,'commit':git('rev-parse','HEAD'),'tree':git('rev-parse','HEAD^{tree}'),'ui':args.tip,'files':len(files)}
    (args.out/'build.json').write_text(json.dumps(meta,indent=2)+'\n')
    print(meta)

if __name__=='__main__': main()
