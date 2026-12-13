#!/usr/bin/env python3
"""Inspect local game archives and GLB metadata; no files are modified."""
import hashlib
import json
import struct
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
MODELS = [
    'shapel-3d/assets/shapel_character.glb',
    'shapel-3d/assets/shapel_character_skinned.glb',
    'shapel-3d/assets/shapel_character_optimized.glb',
    'shapel-3d/assets/characters/masha.glb',
    'shapel-3d/assets/characters/artem.glb',
    'shapel-3d/assets/characters/manager.glb',
    'shapel-3d/assets/characters/shop.glb',
    'shapel-3d/assets/characters/dj.glb',
    'shapel-3d/assets/characters/host.glb',
    'shapel-3d/assets/characters/collector.glb',
    'shapel-3d/assets/kenney/sedan.glb',
]
ARCHIVES = ['shapel-operation-gryaznulka-MVP.zip', 'shapel-operation-gryaznulka.zip']


def inspect_glb(relative):
    path = ROOT / relative
    data = path.read_bytes()
    if len(data) < 20:
        raise ValueError(f'{relative}: truncated GLB')
    magic, version, length, chunk_size, chunk_type = struct.unpack_from('<4sIIII', data)
    if magic != b'glTF' or version != 2 or length != len(data) or chunk_type != 0x4E4F534A:
        raise ValueError(f'{relative}: invalid GLB 2 header or JSON chunk')
    if chunk_size > len(data) - 20:
        raise ValueError(f'{relative}: truncated JSON chunk')
    document = json.loads(data[20:20 + chunk_size])
    return {
        'path': relative, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
        'meshes': len(document.get('meshes', [])), 'skins': len(document.get('skins', [])),
        'animations': [item.get('name', '') for item in document.get('animations', [])],
    }


def inspect_archive(relative):
    path = ROOT / relative
    with ZipFile(path) as archive:
        bad = archive.testzip()
        if bad is not None:
            raise ValueError(f'{relative}: corrupt entry {bad}')
        return {'path': relative, 'bytes': path.stat().st_size,
                'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                'files': sum(not x.is_dir() for x in archive.infolist())}


def main():
    print(json.dumps({'models': [inspect_glb(p) for p in MODELS],
                      'archives': [inspect_archive(p) for p in ARCHIVES]},
                     ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
