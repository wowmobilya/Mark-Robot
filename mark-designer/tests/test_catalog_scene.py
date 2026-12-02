import json
import os
import sys
import subprocess
import tempfile
import threading
import time
import unittest
import uuid
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import catalog_render


class CatalogSceneTests(unittest.TestCase):
    def test_expiry_removes_both_artifacts_and_old_png_jobs_remain_readable(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            ident = uuid.uuid4().hex

            with closing(catalog_render.database(root)) as db:
                db.execute("INSERT INTO jobs VALUES(?,?,'succeeded','complete',100,?)", (ident, 'digest', time.time()))
                db.commit()
                catalog_render.result_file(root, ident).write_bytes(b"legacy image")
                self.assertEqual(catalog_render.image(ident, root), b"legacy image")
                self.assertFalse(catalog_render.status(ident, root)["scene_available"])
                with self.assertRaises(ValueError):
                    catalog_render.scene(ident, root)
                catalog_render.result_file(root, ident, ".blend").write_bytes(b"BLENDER")
                catalog_render.result_file(root, ident, ".mp4").write_bytes(b"movie")
                db.execute("UPDATE jobs SET updated=0 WHERE id=?", (ident,))
                db.commit()
                self.assertEqual(catalog_render.status(ident, root)["status"], "expired")
                self.assertFalse(any(root.glob("catalog-*.png")))
                self.assertFalse(any(root.glob("*.blend")))
                self.assertFalse(any(root.glob("*.mp4")))

    @unittest.skipUnless(os.environ.get("MARK_TEST_BLENDER")=="1" and catalog_render.executable(), "opt-in Blender integration")
    def test_catalog_http_job_returns_real_editable_source_scene(self):
        import workshop
        model = json.loads((ROOT / "web/examples/berjer-frame.mark.json").read_text(encoding="utf-8"))["model"]
        with tempfile.TemporaryDirectory() as temp, patch.object(workshop, "DATA", Path(temp)):
            server = ThreadingHTTPServer(("127.0.0.1", 0), workshop.Handler)
            self.addCleanup(server.server_close)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.shutdown)
            base = f"http://127.0.0.1:{server.server_port}/api/catalog-jobs"
            ident = uuid.uuid4().hex
            job = base + "/" + ident
            request = Request(base, data=json.dumps({"request_id":ident,"model":model}).encode(), headers={"Content-Type":"application/json"})
            with urlopen(request) as response:
                self.assertEqual(response.status, 202)
            deadline = time.monotonic()+320
            while time.monotonic()<deadline:
                with urlopen(job) as response:
                    state = json.load(response)["job"]
                if state["status"] not in ("accepted", "running"):
                    break
                time.sleep(.5)
            self.assertEqual(state["status"], "succeeded", state)
            self.assertTrue(state["scene_available"])
            self.assertFalse(state["video_available"])
            with self.assertRaises(ValueError):
                catalog_render.start(model,ident,Path(temp),video=True)
            with patch.object(catalog_render, "video", return_value=b"0123456789abcdef"):
                for requested, expected in [("bytes=0-1",b"01"),("bytes=13-",b"def"),("bytes=-2",b"ef")]:
                    with urlopen(Request(job+"/video",headers={"Range":requested})) as response:
                        self.assertEqual(response.status,206)
                        self.assertEqual(response.read(),expected)
            with urlopen(job+"/image") as response:
                self.assertEqual(response.read(8), b"\x89PNG\r\n\x1a\n")
            scene = Path(temp) / "reopened.blend"
            with urlopen(job+"/scene") as response:
                scene.write_bytes(response.read())
            probe = ("import bpy; s=bpy.context.scene; "
                     "parts=[o for o in s.objects if 'Mark part ID' in o]; "
                     f"assert set(o['Mark part ID'] for o in parts)=={set(p['id'] for p in model['parts'])!r}; "
                     "assert all(o.type=='MESH' and o.data.materials and o.modifiers for o in parts); "
                     "assert any(o.location.length>.1 for o in parts); "
                     "assert s.camera and s.render.engine=='CYCLES' and s.unit_settings.length_unit=='MILLIMETERS'; "
                     "assert s.frame_start==1 and s.frame_end==96 and s.render.fps==24; "
                     "assert s.render.ffmpeg.codec=='H264' and s.render.ffmpeg.format=='MPEG4'; "
                     "s.frame_set(1); a=s.camera.matrix_world.translation.copy(); "
                     "s.frame_set(25); b=s.camera.matrix_world.translation.copy(); "
                     "assert (a-b).length>.1; s.frame_set(97); assert (s.camera.matrix_world.translation-a).length<.0001")
            subprocess.run([str(catalog_render.executable()), "-b", "--disable-autoexec", str(scene),
                            "--python-exit-code", "2", "--python-expr", probe], check=True, timeout=60, stdout=subprocess.PIPE)


if __name__ == "__main__":
    unittest.main()
