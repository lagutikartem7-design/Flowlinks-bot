"""Build the standalone game and a source ZIP using only Python's standard library."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
game = ROOT / 'shapel-3d'
html = (game / 'index.html').read_text(encoding='utf-8')
css = (game / 'style.css').read_text(encoding='utf-8')
photo = b64encode((game / 'assets/menu-photo.jpg').read_bytes()).decode('ascii')
assert 'assets/menu-photo.jpg' in css
css = css.replace('assets/menu-photo.jpg', 'data:image/jpeg;base64,' + photo)
engine = (game / 'vendor/engine.js').read_text(encoding='utf-8')
js = (game / 'game.js').read_text(encoding='utf-8')
license_text = (game / 'vendor/THREE-LICENSE.txt').read_text(encoding='utf-8')
model = b64encode((game / 'assets/shapel_character.glb').read_bytes()).decode('ascii')
car = b64encode((game / 'assets/kenney/sedan.glb').read_bytes()).decode('ascii')
assert '</script' not in engine.lower() and '</script' not in js.lower()
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
html = html.replace('<script src="vendor/engine.js"></script>', '<!-- Three.js MIT license:\n' + license_text + '\n--><script>' + engine + '</script>')
html = html.replace('<script src="game.js"></script>', '<script>window.SHAPEL_GLB="data:model/gltf-binary;base64,' + model + '";window.SHAPEL_CAR_GLB="data:model/gltf-binary;base64,' + car + '";</script><script>' + js + '</script>')
assert 'src="vendor/' not in html and 'src="game.js"' not in html
standalone = ROOT / 'shapel-3d-standalone.html'
standalone.write_text(html, encoding='utf-8')
with ZipFile(ROOT / 'shapel-3d-html.zip', 'w', ZIP_DEFLATED, compresslevel=9) as z:
    z.write(standalone, 'shapel-3d.html')
with ZipFile(ROOT / 'shapel-3d-source.zip', 'w', ZIP_DEFLATED, compresslevel=9) as z:
    for path in sorted(game.rglob('*')):
        if path.is_file():
            z.write(path, path.relative_to(ROOT))
    z.write(ROOT / 'scripts/build_shapel_3d.py', 'scripts/build_shapel_3d.py')
    for name in ('test_shapel_legend.cjs', 'test_shapel_glb.cjs', 'browser_smoke.cjs', 'browser_story.cjs'):
        z.write(ROOT / 'tests' / name, 'tests/' + name)
for filename in ('shapel-3d-html.zip', 'shapel-3d-source.zip'):
    with ZipFile(ROOT / filename) as z:
        assert z.testzip() is None
    print(filename, (ROOT / filename).stat().st_size, 'bytes')
