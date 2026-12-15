#!/usr/bin/env python3
"""Reconstruct original historical file trees from deduplicated snapshots."""
import hashlib
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

root = Path(__file__).resolve().parent
manifest = json.loads((root / 'HISTORICAL' / 'manifest.json').read_text(encoding='utf-8'))
store = {}
def ingest(z):
    for info in z.infolist():
        if info.is_dir():
            continue
        data = z.read(info)
        store.setdefault(hashlib.sha256(data).hexdigest(), data)
with ZipFile(root / 'CURRENT' / 'shapel-3d-source.zip') as z:
    ingest(z)
for file in (root / 'HISTORICAL' / 'blobs').glob('*'):
    data = file.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != file.name:
        raise SystemExit('Повреждён файл различий: ' + file.name)
    store[digest] = data
output = root / 'HISTORICAL_RESTORED'
for version, entries in manifest['versions'].items():
    if not version or any(ch not in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_' for ch in version):
        raise SystemExit('Недопустимое имя версии в манифесте: ' + version)
    for name, digest in entries.items():
        path = PurePosixPath(name)
        if path.is_absolute() or '..' in path.parts or not path.parts:
            raise SystemExit('Недопустимый путь в манифесте: ' + name)
        if digest not in store:
            raise SystemExit('Отсутствует содержимое: ' + digest)
        dest = output / version / Path(*path.parts)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and hashlib.sha256(dest.read_bytes()).hexdigest() != digest:
            raise SystemExit('Файл существует и отличается; не перезаписан: ' + str(dest))
        if not dest.exists():
            dest.write_bytes(store[digest])
print('Восстановлены исходные файлы по проверенным SHA-256:', output)
print('Исключённые генерируемые/вложенные файлы и их оригинальные архивы: HISTORICAL/manifest.json')
