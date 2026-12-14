#!/usr/bin/env python3
"""Conservative GLB skeletal-animation preflight; does not perform retargeting.

Usage: python scripts/check_motion_compatibility.py motion.glb character.glb
A matching name is only a prerequisite, never proof of a correct bind pose.
"""
import argparse
import json
import struct
import sys
from pathlib import Path


def load_glb(path):
    data = Path(path).read_bytes()
    if len(data) < 20:
        raise ValueError('file too short for a GLB header')
    magic, version, length = struct.unpack_from('<4sII', data)
    if magic != b'glTF' or version != 2 or length != len(data):
        raise ValueError('invalid GLB 2 header or file length')
    offset = 12
    document = None
    while offset < length:
        if offset + 8 > length:
            raise ValueError('truncated GLB chunk header')
        size, kind = struct.unpack_from('<I4s', data, offset)
        offset += 8
        if size % 4 or offset + size > length:
            raise ValueError('invalid GLB chunk length')
        if kind == b'JSON':
            if document is not None or offset != 20:
                raise ValueError('JSON must be the first and only JSON chunk')
            document = json.loads(data[offset:offset + size])
        offset += size
    if not isinstance(document, dict):
        raise ValueError('missing GLB JSON')
    return document


def joint_names(doc):
    nodes = doc.get('nodes', [])
    indices = {i for skin in doc.get('skins', []) for i in skin.get('joints', [])}
    if any(not isinstance(i, int) or i < 0 or i >= len(nodes) for i in indices):
        raise ValueError('skin joint index out of range')
    return [nodes[i].get('name', '') for i in sorted(indices)]


def analyze(motion, target):
    nodes = motion.get('nodes', [])
    target_names = joint_names(target)
    nonempty = [name for name in target_names if name]
    duplicates = sorted({name for name in nonempty if nonempty.count(name) > 1})
    clips = []
    for animation in motion.get('animations', []):
        tracked = set()
        unnamed = 0
        for channel in animation.get('channels', []):
            destination = channel.get('target', {})
            if destination.get('path') not in ('rotation', 'translation', 'scale'):
                continue
            i = destination.get('node')
            if not isinstance(i, int) or i < 0 or i >= len(nodes):
                raise ValueError('animation target node index out of range')
            name = nodes[i].get('name', '')
            if name:
                tracked.add(name)
            else:
                unnamed += 1
        missing = sorted(tracked - set(nonempty))
        clips.append({'name': animation.get('name', ''), 'tracked_nodes': len(tracked),
                      'missing_nodes': missing, 'unnamed_targets': unnamed,
                      'direct_name_match': bool(tracked) and not missing and not unnamed and not duplicates})
    return {'target_joint_count': len(target_names), 'unnamed_target_joints': len(target_names) - len(nonempty),
            'duplicate_target_joint_names': duplicates, 'clips': clips,
            'note': 'Name matching does not validate bind poses, axes, root motion, deformation, visual quality or licensing.'}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('motion', help='GLB containing motion')
    parser.add_argument('character', help='GLB containing the target skin')
    args = parser.parse_args(argv)
    try:
        result = analyze(load_glb(args.motion), load_glb(args.character))
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(f'Cannot inspect GLB: {exc}', file=sys.stderr)
        return 2
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['clips'] and all(c['direct_name_match'] for c in result['clips']) else 1


if __name__ == '__main__':
    sys.exit(main())
