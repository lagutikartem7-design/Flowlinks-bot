#!/usr/bin/env python3
"""Recreate the second, byte-identical FBX file that was deduplicated for size."""
from pathlib import Path
import hashlib
import shutil

root = Path(__file__).resolve().parent
src = root / 'USER_ANIMATIONS' / 'Defeat Fall (1).fbx'
dst = root / 'USER_ANIMATIONS' / 'Defeat Fall (1) (1).fbx'
expected = 'bf1888a509863671570fc6756c482982f0655f391fd9a3e6ee89055a5cd5ad74'
if hashlib.sha256(src.read_bytes()).hexdigest() != expected:
    raise SystemExit('Исходный FBX отсутствует или повреждён; копия не создана')
if dst.exists() and hashlib.sha256(dst.read_bytes()).hexdigest() != expected:
    raise SystemExit('Второй файл уже существует и отличается; он не перезаписан')
if not dst.exists():
    shutil.copyfile(src, dst)
print('OK:', dst)
