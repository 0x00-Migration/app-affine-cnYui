"""Express treats absolute paths under ~/.local as hidden. Allow its two fixed page files."""
from pathlib import Path
import sys

bundle = Path(sys.argv[1])
source = bundle.read_text()
for subdirectory in ['"admin"', 'i?"mobile":""']:
    filename = '(0,tt.join)(r,' + subdirectory + ',env.selfhosted?"selfhost.html":"index.html")'
    original = 't.sendFile(' + filename + ')'
    if source.count(original) != 1:
        raise SystemExit("Pinned AFFiNE page handler has changed")
    source = source.replace(original, 't.sendFile(' + filename + ',{dotfiles:"allow"})')
bundle.write_text(source)

static = bundle.parent.parent / 'static'
worker = static / 'js' / 'nbstore-0.27.4.worker.js'
original = '"onconnect"in globalThis?globalThis.onconnect=e=>{let t=e.ports[0];zv.bindConsumer(new OpConsumer(t))}:zv.bindConsumer(new OpConsumer(globalThis))'
source = worker.read_text()
if source.count(original) != 1:
    raise SystemExit("Pinned storage consumer entry changed")
# User Timing marks can be evicted between IDB batches on libacde. Timing
# is diagnostic only; a missing mark must not abort an index transaction.
measurement = 'performance.measure(`${e}`,`${e}Start(${t})`,`${e}End(${t})`)'
if source.count(measurement) != 1:
    raise SystemExit("Pinned index timing hook changed")
source = source.replace(measurement, '(()=>{try{'+measurement+'}catch(e){if(e.name!=="SyntaxError")throw e}})()')
worker.with_suffix('.dopame.js').write_text(source.replace(original, 'globalThis.__affineConnectStorage=port=>zv.bindConsumer(new OpConsumer(port))'))
shim = Path('src/storage-worker.js').read_text().replace('export function', 'function', 1)
(static / 'dopame-window.js').write_text(Path('src/window.js').read_text())
(static / 'dopame-storage.js').write_text('(()=>{'+shim+';installStorageWorker()})()')
html = static / 'selfhost.html'
html.write_text(html.read_text().replace('<head>', '<head><script src="/dopame-storage.js"></script><script src="/dopame-window.js"></script>', 1))
