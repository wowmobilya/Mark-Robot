"""Exercise the real subprocess pipes with no inference dependencies."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


WORKER = Path(__file__).with_name("stdio_engine.py").resolve()
FIXTURE = r"""
import os, runpy, sys, types
from unittest.mock import patch

class Engine:
    def __init__(self, path):
        print('private initialization message', flush=True)
        os.write(2, b'private initialization error')

    def status(self):
        return {'translation': True, 'search': False, 'private': 'unwanted metadata'}

    def run(self, req):
        print('private Python message', flush=True)
        os.write(1, b'private library message')
        if req['op'] == 'rank':
            return {'order': [1, 0]}
        if req['text'] == 'fail':
            raise RuntimeError('private exception')
        if req['text'] == 'memory':
            raise RuntimeError('translation_memory')
        return {'text': 'Çalışma masası\n' + req['text'], 'path': 'unwanted metadata'}

sys.modules['engine'] = types.SimpleNamespace(Engine=Engine)
sys.argv = sys.argv[1:]
with patch('socket.socket.connect', side_effect=AssertionError('unexpected connection')) as network:
    runpy.run_path(sys.argv[0], run_name='__main__')
    network.assert_not_called()
"""
STATUS = b'{"op":"status"}'
AVAILABLE = {"translation": True, "search": False}


class StdioTests(unittest.TestCase):
    def invoke(self, data, fixture=True):
        with tempfile.TemporaryDirectory() as folder:
            command = [sys.executable, "-B", "-X", "utf8"]
            if fixture:
                command.extend(["-c", FIXTURE])
            command.extend([str(WORKER), "--models", folder])
            result = subprocess.run(command, input=data, capture_output=True, timeout=10, check=True)
        self.assertEqual(result.stderr, b"")
        self.assertTrue(not result.stdout or result.stdout.endswith(b"\n"))
        return [json.loads(value) for value in result.stdout.splitlines()]

    def test_empty_model_directory_and_eof(self):
        self.assertEqual(self.invoke(b""), [])
        self.assertEqual(self.invoke(STATUS + b"\n", fixture=False), [{"translation": False, "search": False}])

    def test_sequential_replies_and_no_library_chatter(self):
        request = {"op": "translate", "target": "tr", "text": "مكتب\nخشبي"}
        rank = {"op": "rank", "query": "desk", "items": ["table", "desk"]}
        records = [json.dumps(req, ensure_ascii=False).encode() for req in (request, rank)]
        self.assertEqual(self.invoke(b"\r\n".join([STATUS, *records, STATUS])),
                         [AVAILABLE, {"text": "Çalışma masası\nمكتب\nخشبي"}, {"order": [1, 0]}, AVAILABLE])

    def test_bad_requests_do_not_desynchronize(self):
        invalid = [b"{", b"\xff", b"[]", b"", b'{"op":"status","nonce":"x"}',
                   b'{"op":"status","op":"status"}', b'{"op":"rank","query":"x","items":[1]}',
                   b'{"op":"translate","target":"fr","text":"hello"}']
        self.assertEqual(self.invoke(b"\n".join(invalid + [STATUS])),
                         [{"error": "invalid_request"}] * len(invalid) + [AVAILABLE])

    def test_sanitized_errors(self):
        requests = [{"op": "translate", "target": "en", "text": value} for value in ("fail", "memory")]
        self.assertEqual(self.invoke(b"\n".join(json.dumps(r).encode() for r in requests)),
                         [{"error": "unavailable"}, {"error": "translation_memory"}])

    def test_exact_byte_limit_and_draining(self):
        maximum = STATUS.ljust(384 * 1024)
        data = b"\r\n".join([maximum, maximum + b" ", maximum * 3 + STATUS, STATUS])
        too_long = {"error": "input_too_long"}
        self.assertEqual(self.invoke(data), [AVAILABLE, too_long, too_long, AVAILABLE])


if __name__ == "__main__":
    unittest.main()
