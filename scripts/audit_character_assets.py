#!/usr/bin/env python3
"""Read-only GLB structural audit for NIGHTSHIFT character assets."""
import json, struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "Shapel source": ROOT / "shapel-3d/assets/shapel_character.glb",
    "Shapel skinned": ROOT / "shapel-3d/assets/shapel_character_skinned.glb",
     "Shapel optimized": ROOT / "shapel-3d/assets/shapel_character_optimized.glb",
    "Shapel skinned with normals": ROOT / "shapel-3d/assets/shapel_character_skinned_normals.glb",
    "Shapel optimized with normals": ROOT / "shapel-3d/assets/shapel_character_optimized_normals.glb",
    "Masha stock": ROOT / "shapel-3d/assets/characters/masha.glb",
    "Artem stock": ROOT / "shapel-3d/assets/characters/artem.glb",
}

def inspect(path):
    data = path.read_bytes()
    if len(data) < 20:
        raise ValueError("too short")
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2 or length != len(data):
        raise ValueError("invalid GLB 2.0 header/length")
    offset, doc = 12, None
    while offset < len(data):
        size, kind = struct.unpack_from("<I4s", data, offset); offset += 8
        chunk = data[offset:offset+size]; offset += size
        if kind == b"JSON":
            doc = json.loads(chunk.decode("utf-8").rstrip(" \\x00"))
    if doc is None:
        raise ValueError("missing JSON chunk")
    primitives = [p for mesh in doc.get("meshes", []) for p in mesh.get("primitives", [])]
    return {
        "file": path.name, "bytes": len(data),
        "nodes": len(doc.get("nodes", [])), "meshes": len(doc.get("meshes", [])),
        "primitives": len(primitives), "materials": len(doc.get("materials", [])),
        "skins": len(doc.get("skins", [])),
        "animations": [a.get("name", "") for a in doc.get("animations", [])],
        "missing_position": sum("POSITION" not in p.get("attributes", {}) for p in primitives),
        "missing_normal": sum("NORMAL" not in p.get("attributes", {}) for p in primitives),
        "missing_uv0": sum("TEXCOORD_0" not in p.get("attributes", {}) for p in primitives),
    }

if __name__ == "__main__":
    report, failed = {}, False
    for label, path in FILES.items():
        try:
            if not path.exists():
                raise FileNotFoundError(path)
            report[label] = inspect(path)
            report[label]["status"] = "STRUCTURAL_PASS"
        except Exception as exc:
            report[label] = {"status": "FAIL", "error": str(exc)}
            failed = True
    out = ROOT / "shapel-3d/qa/CHARACTER_ASSET_AUDIT.json"
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(1 if failed else 0)
