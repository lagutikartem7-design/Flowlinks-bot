import importlib.util
import json
import struct
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('motion_preflight', ROOT / 'scripts/check_motion_compatibility.py')
preflight = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preflight)


def glb(doc):
    raw = json.dumps(doc).encode()
    raw += b' ' * (-len(raw) % 4)
    return struct.pack('<4sIII4s', b'glTF', 2, 20 + len(raw), len(raw), b'JSON') + raw


class MotionPreflightTest(unittest.TestCase):
    def setUp(self):
        self.motion = {'nodes': [{'name': 'hips'}, {'name': 'leg'}], 'animations': [{'name': 'walk', 'channels': [
            {'target': {'node': 0, 'path': 'translation'}}, {'target': {'node': 1, 'path': 'rotation'}}]}]}
        self.target = {'nodes': [{'name': 'hips'}, {'name': 'leg'}], 'skins': [{'joints': [0, 1]}]}

    def test_match_is_only_preflight(self):
        result = preflight.analyze(self.motion, self.target)
        self.assertTrue(result['clips'][0]['direct_name_match'])
        self.assertIn('does not validate', result['note'])

    def test_unmatched_and_duplicate_joint_names_are_rejected(self):
        self.target['nodes'][1]['name'] = 'hips'
        result = preflight.analyze(self.motion, self.target)
        self.assertFalse(result['clips'][0]['direct_name_match'])
        self.assertEqual(result['clips'][0]['missing_nodes'], ['leg'])
        self.assertEqual(result['duplicate_target_joint_names'], ['hips'])

    def test_empty_animation_does_not_match(self):
        self.motion['animations'][0]['channels'] = []
        self.assertFalse(preflight.analyze(self.motion, self.target)['clips'][0]['direct_name_match'])

    def test_bad_indices(self):
        self.motion['animations'][0]['channels'][0]['target']['node'] = 42
        with self.assertRaises(ValueError):
            preflight.analyze(self.motion, self.target)
        self.target['skins'][0]['joints'] = [3]
        with self.assertRaises(ValueError):
            preflight.joint_names(self.target)

    def test_read_and_reject_corrupt_glb(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'model.glb'
            raw = glb(self.target)
            path.write_bytes(raw)
            self.assertEqual(preflight.load_glb(path), self.target)
            path.write_bytes(raw[:-1])
            with self.assertRaises(ValueError):
                preflight.load_glb(path)
            path.write_bytes(b'VIGGCHAR' + b'\0' * 40)
            with self.assertRaises(ValueError):
                preflight.load_glb(path)


if __name__ == '__main__':
    unittest.main()
