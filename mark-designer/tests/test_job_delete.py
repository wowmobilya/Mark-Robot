from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock
import json
import sys
import tempfile
import threading
import types
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
try:
    import engine.ocp_writer  # noqa: F401
except ImportError:
    # Deleting a job never exports. The OCP kernel is only needed by the STEP writer.
    sys.modules["engine.ocp_writer"] = types.SimpleNamespace(step=None)
import workshop


class JobDeleteTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)
        for name, value in {"DATA": self.data, "DB": self.data / "workshop.sqlite"}.items():
            patch = mock.patch.object(workshop, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        workshop.init()
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), workshop.Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def add(self, number, status):
        job = f"{number:08d}-1111-4111-8111-111111111111"
        workshop.sql("INSERT INTO jobs VALUES(?,?,?,?,?,?)", (job, "Table", status, '{"parts":[1]}', "2026-01-01T00:00:00+00:00", ""))
        workshop.sql("INSERT INTO job_progress VALUES(?,?,?)", (job, 50, 1.0))
        (self.data / (job + ".zip")).write_bytes(b"package")
        return job

    def post(self, path, origin=None, host=None):
        port = self.server.server_port
        connection = HTTPConnection("127.0.0.1", port, timeout=5)
        self.addCleanup(connection.close)
        headers = {"Content-Type": "application/json", "Origin": origin or f"http://127.0.0.1:{port}"}
        if host:
            headers["Host"] = host
        connection.request("POST", path, "{}", headers)
        response = connection.getresponse()
        return response.status, json.loads(response.read())

    def ids(self):
        return {row["id"] for row in workshop.sql("SELECT id FROM jobs", rows=True)}

    def test_finished_jobs_leave_with_their_package(self):
        keep = self.add(9, "succeeded")
        for number, status in enumerate(("succeeded", "failed", "cancelled"), 1):
            job = self.add(number, status)
            self.assertEqual(self.post(f"/api/jobs/{job}/delete"), (200, {"deleted": True}))
            self.assertFalse((self.data / (job + ".zip")).exists())
            self.assertFalse(workshop.sql("SELECT 1 FROM job_progress WHERE id=?", (job,), True))
            self.assertEqual(self.post(f"/api/jobs/{job}/delete")[0], 404)
        self.assertEqual(self.ids(), {keep})
        self.assertTrue((self.data / (keep + ".zip")).exists())

    def test_active_jobs_are_refused(self):
        for number, status in enumerate(("queued", "running"), 1):
            job = self.add(number, status)
            self.assertEqual(self.post(f"/api/jobs/{job}/delete")[0], 409)
            self.assertIn(job, self.ids())
            self.assertTrue((self.data / (job + ".zip")).exists())

    def test_foreign_origin_host_and_invalid_id_are_refused(self):
        job = self.add(1, "succeeded")
        self.assertEqual(self.post(f"/api/jobs/{job}/delete", origin="https://example.com")[0], 403)
        self.assertEqual(self.post(f"/api/jobs/{job}/delete", host="example.com")[0], 403)
        outside = self.data.parent / "outside.zip"
        for bad in ("..%2Foutside", "../outside", "short", "x" * 36):
            self.assertEqual(self.post(f"/api/jobs/{bad}/delete")[0], 400, bad)
        self.assertFalse(outside.exists())
        self.assertEqual(self.ids(), {job})

    def test_a_package_that_cannot_be_removed_keeps_the_job(self):
        job = self.add(1, "succeeded")
        with mock.patch.object(Path, "unlink", side_effect=PermissionError):
            self.assertEqual(self.post(f"/api/jobs/{job}/delete")[0], 500)
        self.assertEqual(self.ids(), {job})


if __name__ == "__main__":
    unittest.main()
