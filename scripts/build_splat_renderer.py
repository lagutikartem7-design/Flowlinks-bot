#!/usr/bin/env python3
"""Rebuild the shared Three.js / splat engine after npm ci in tools/splat-renderer."""
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
tool = root / 'tools/splat-renderer'
out = root / 'shapel-3d/vendor/engine.js'
esbuild = tool / 'node_modules/.bin/esbuild'
if not esbuild.exists():
    raise SystemExit('Run: npm ci --prefix tools/splat-renderer')
subprocess.run([str(esbuild), str(tool / 'engine.js'), '--bundle', '--minify',
                '--legal-comments=inline', '--format=iife', '--outfile=' + str(out)], check=True)
# Harmless GLSL whitespace normalization keeps generated vendor diffs readable.
lines = out.read_text(encoding='utf-8').split('\n')
out.write_text('\n'.join(line.rstrip().lstrip(' ') if line.lstrip(' ').startswith('\t')
                         else line.rstrip() for line in lines), encoding='utf-8')
