"""Build the static 013-B artifact in an unused directory and test the extracted bytes."""
import hashlib,sys,zipfile,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
dest=Path(sys.argv[1]).resolve()
dest.mkdir()
site=dest/'site'
subprocess.run(['node','core013/build.mjs',str(site)],cwd=root,check=True)
files={p.relative_to(site).as_posix():p.read_bytes() for p in sorted(site.rglob('*')) if p.is_file()}
assert len(files)==30 and not any('test' in k for k in files)
with zipfile.ZipFile(dest/'player.zip','w') as z:
    for name,data in files.items():
        z.writestr(zipfile.ZipInfo(name,(2026,12,27,0,0,0)),data,compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(dest/'player.zip') as z:
    assert z.testzip() is None
    z.extractall(dest/'extracted')
manifest=''
for name,data in files.items():
    assert (dest/'extracted'/name).read_bytes()==data
    manifest+=hashlib.sha256(data).hexdigest()+'  '+name+'\n'
(dest/'ASSETS.sha256').write_text(manifest)
print(hashlib.sha256((dest/'player.zip').read_bytes()).hexdigest(),'player.zip')
