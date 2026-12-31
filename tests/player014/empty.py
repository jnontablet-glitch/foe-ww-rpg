"""Reuse 02's temporary source-only build procedure with an empty basic spell pool."""
from pathlib import Path
source=Path('tests/014/variants.py').read_text()
setup,runner=source.rsplit('\nfor k in ',1)
assert "if key=='bonus':" in setup
# Use the same source and manifest repinning path as the price mutation.
setup=setup.replace("elif key=='price':c['items']['2695']['capsPerPrintedLot']+=1",
                    "elif key=='price':c['magic']['basic']=[]")
assert "['basic']=[]" in setup
exec(compile(setup,'tests/014/variants.py','exec'))
build('base')
build('price')
destination=dest/'empty'
(dest/'price').rename(destination)
for name in ('index.html','range.svg','terminal.css','terminal.mjs','views.mjs'):
 shutil.copyfile(origin/'player014'/name,destination/name)
