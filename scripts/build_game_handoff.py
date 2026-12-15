#!/usr/bin/env python3
"""Build two self-contained development handoff ZIPs; never package credentials."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import io
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
REV = 'b10da9c24d8b3f486f5f6e9c4ec4f51de50c604a'
LIMIT = 24_000_000

def digest(data): return hashlib.sha256(data).hexdigest()
def local(name): return (ROOT / name).read_bytes()
def git_blob(name):
    return subprocess.check_output(['git', 'show', REV + ':' + name], cwd=ROOT)
def files_from_zip(data):
    with ZipFile(io.BytesIO(data)) as z:
        return {i.filename:z.read(i) for i in z.infolist() if not i.is_dir()}

def build_history(current, opening, snapshots):
    known = {digest(data) for data in files_from_zip(current).values()}
    blobs, versions, skipped = {}, {}, {}
    for name, data, filtering in snapshots:
        versions[name] = {}; skipped[name] = []
        for path, content in files_from_zip(data).items():
            # Nested archives and very large generated HTML are provided via the
            # original download links, not silently presented as included files.
            omit = filtering and (path.lower().endswith(('.zip', '.pyc')) or
                                  (path.lower().endswith('.html') and len(content) > 1_000_000))
            if omit:
                skipped[name].append({'path':path, 'bytes':len(content), 'sha256':digest(content)})
                continue
            h = digest(content); versions[name][path] = h
            if h not in known:
                blobs[h] = content; known.add(h)
    manifest = {'format':'shapel-historical-files-v1', 'versions':versions,
                'excluded_nested_or_generated':skipped}
    return manifest, blobs

def add(z, name, data): z.writestr(name, data, compress_type=ZIP_DEFLATED, compresslevel=9)
def make_zip(path, files, sums_name):
    sums = ''.join(digest(data) + '  ' + name + '\n' for name, data in sorted(files.items()))
    with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for name, data in sorted(files.items()): add(z, name, data)
        add(z, sums_name, sums.encode('utf-8'))
    with ZipFile(path) as z:
        if z.testzip() is not None: raise RuntimeError('CRC mismatch in ' + str(path))
    size = path.stat().st_size
    print(path.name, size, 'bytes; SHA-256', digest(path.read_bytes()))
    if size > LIMIT: raise RuntimeError(f'{path.name} exceeds {LIMIT} bytes')

current = local('shapel-3d-source.zip')
html = local('shapel-3d-html.zip')
opening_raw = git_blob('SHAPEL-NIGHTSHIFT-OPENING-UPDATE.zip')
opening = files_from_zip(opening_raw)
update08 = files_from_zip(local('NIGHTSHIFT_UPDATE_08_DISTRICT_REBORN_ANDROID.zip'))['NIGHTSHIFT_UPDATE_08_SOURCE.zip']
update08_complete = files_from_zip(local('NIGHTSHIFT_UPDATE_08_COMPLETE.zip'))['02_SOURCE_CODE/shapel-3d-source.zip']
old_update = files_from_zip(git_blob('NIGHTSHIFT_PART1_PART2_UPDATE.zip'))['shapel-3d-source.zip']
part1, part2 = git_blob('NIGHTSHIFT_GAME_PART1_OF_2.zip'), git_blob('NIGHTSHIFT_GAME_PART2_OF_2.zip')
manifest, blobs = build_history(current, opening, [
    ('OPENING_SOURCE', opening['shapel-3d-source.zip'], False), ('UPDATE08_SOURCE', update08, False),
    ('UPDATE08_COMPLETE_SOURCE', update08_complete, False),
    ('ORIGINAL_PART1_SOURCE', files_from_zip(part1)['01_GAME_SOURCE/shapel-3d-source.zip'], False),
    ('NIGHTSHIFT_PARTS_UPDATE_SOURCE', old_update, False),
    ('ORIGINAL_PART1_FILES', part1, True), ('ORIGINAL_PART2_FILES', part2, True)])
readme = local('handoff/НАЧНИТЕ-ЗДЕСЬ.md')
report = local('handoff/ОТЧЕТ-И-ЗАПРОС-ПОМОЩИ.md')
A = {'НАЧНИТЕ-ЗДЕСЬ.md':readme, 'ОТЧЕТ-И-ЗАПРОС-ПОМОЩИ.md':report,
     'CURRENT/shapel-3d-source.zip':current, 'CURRENT/shapel-3d-html.zip':html,
     'EXTRA_SOURCE/scripts/check_motion_compatibility.py':local('scripts/check_motion_compatibility.py'),
     'EXTRA_SOURCE/tests/test_motion_compatibility.py':local('tests/test_motion_compatibility.py')}
for name in ['Walk-To-Run-Jump-1.glb','Vehicle-Crash-Recovery-1.glb']:
    A['USER_ANIMATIONS/'+name] = git_blob(name)
B = {'НАЧНИТЕ-ЗДЕСЬ.md':readme, 'ОТЧЕТ-И-ЗАПРОС-ПОМОЩИ.md':report,
     'UPDATES/OPENING/shapel-3d-html.zip':opening['shapel-3d-html.zip'],
     'UPDATES/ORIGINAL_PART2/shapel-3d-html.zip':files_from_zip(part2)['01_GAME_SOURCE/shapel-3d-html.zip'],
     'UPDATES/UPDATE08_DISTRICT/shapel-3d-html.zip':files_from_zip(local('NIGHTSHIFT_UPDATE_08_DISTRICT_REBORN_ANDROID.zip'))['NIGHTSHIFT_UPDATE_08_HTML.zip'],
     'LEGACY_2D/shapel-operation-android-project.zip':local('shapel-operation-android-project.zip'),
     'restore_duplicate.py':local('handoff/restore_duplicate.py'),
     'restore_historical.py':local('handoff/restore_historical.py'),
     'TOOLS/build_game_handoff.py':local('scripts/build_game_handoff.py'),
     'HISTORICAL/manifest.json':json.dumps(manifest,ensure_ascii=False,indent=2).encode('utf-8'),
     'HISTORICAL/README.md':('После извлечения A и B в одну папку выполните python3 restore_historical.py. '
        'Деревья восстанавливаются по SHA-256 из текущего источника и blobs. '
        'Вложенные ZIP, кэш .pyc и большие генерированные HTML из исходных PART1/PART2 '
        'перечислены в excluded_nested_or_generated в manifest.json и доступны в исходных ZIP по ссылкам в отчёте.\n').encode('utf-8')}
for name, data in opening.items():
    if name.startswith('shapel-3d/docs/'):
        B['UPDATES/OPENING/'+name] = data
for name in ['Natural Idle (1).fbx','Defeat Fall (1).fbx']:
    B['USER_ANIMATIONS/'+name] = git_blob(name)
assert git_blob('Defeat Fall (1) (1).fbx') == B['USER_ANIMATIONS/Defeat Fall (1).fbx']
for name in ['IMG_20261205_150853_161.jpg','IMG_20261205_150855_085.jpg','IMG_20261205_151007_371.jpg','shapel_character_package.zip']:
    B['REFERENCES/'+name] = git_blob(name)
tracked = subprocess.check_output(['git','ls-files','shapel-operation-gryaznulka-pro'],cwd=ROOT,text=True).splitlines()
for path in tracked:
    B['LEGACY_2D/'+path] = local(path)
for h, data in blobs.items(): B['HISTORICAL/blobs/'+h] = data
make_zip(ROOT/'SHAPEL-HANDOFF-A.zip', A, 'CHECKSUMS_A.txt')
make_zip(ROOT/'SHAPEL-HANDOFF-B.zip', B, 'CHECKSUMS_B.txt')
print('historical unique blobs:',len(blobs), 'versions:', {k:len(v) for k,v in manifest['versions'].items()})
print('original FBX duplicate restored by restore_duplicate.py')
