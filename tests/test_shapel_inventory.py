"""Checks the local audit parser; does not assess the artistic quality of assets."""
import importlib.util
import json
import struct
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('shapel_inventory', ROOT / 'scripts/audit_shapel_assets.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class InventoryTests(unittest.TestCase):
    def test_actual_user_model_has_no_skin(self):
        model = audit.inspect_glb('shapel-3d/assets/shapel_character.glb')
        self.assertEqual(model['meshes'], 116)
        self.assertEqual(model['skins'], 0)
        self.assertEqual(model['animations'], [])
        self.assertEqual(len(model['sha256']), 64)

    def test_supporting_cast_has_animation(self):
        for name in ('manager', 'shop', 'dj', 'host', 'collector'):
            with self.subTest(name=name):
                model = audit.inspect_glb(f'shapel-3d/assets/characters/{name}.glb')
                self.assertEqual(model['skins'], 1)
                self.assertIn('Idle', model['animations'])
                self.assertIn('Walk', model['animations'])

    def test_actual_archives(self):
        for path in audit.ARCHIVES:
            self.assertEqual(audit.inspect_archive(path)['files'], 8)

    def test_header_validation(self):
        original_root = audit.ROOT
        with tempfile.TemporaryDirectory() as tmp:
            try:
                audit.ROOT = Path(tmp)
                (audit.ROOT / 'bad.glb').write_bytes(b'bad')
                with self.assertRaises(ValueError):
                    audit.inspect_glb('bad.glb')
                payload = json.dumps({'meshes': [{}], 'skins': [{}]}).encode()
                data = struct.pack('<4sIIII', b'glTF', 2, 20 + len(payload), len(payload), 0x4E4F534A) + payload
                (audit.ROOT / 'good.glb').write_bytes(data)
                self.assertEqual(audit.inspect_glb('good.glb')['skins'], 1)
                (audit.ROOT / 'good.glb').write_bytes(data[:-1])
                with self.assertRaises(ValueError):
                    audit.inspect_glb('good.glb')
            finally:
                audit.ROOT = original_root


if __name__ == '__main__':
    unittest.main()
