import io
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import local_qwen


class LocalWorkshopVisionTests(unittest.TestCase):
    def test_explicit_loopback_only(self):
        for url in ("", "http://example.com:9000", "https://127.0.0.1:9000", "http://user@127.0.0.1:9000",
                    "http://127.0.0.1:9000/remote", "http://127.0.0.1:9000?token=unused"):
            with self.subTest(url=url), patch.dict(os.environ, MARK_DESIGNER_QWEN_URL=url):
                self.assertIsNone(local_qwen.endpoint())
        with patch.dict(os.environ, MARK_DESIGNER_QWEN_URL="http://127.0.0.1:9000"):
            self.assertEqual(local_qwen.endpoint(), ("127.0.0.1", 9000))

    def test_http_contract_and_response_bound(self):
        bodies = []
        class LocalModel(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass
            def do_POST(self):
                bodies.append((self.path, json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
                self.send_response(200);self.end_headers()
                self.wfile.write(json.dumps({"choices":[{"message":{"content":"{}" if len(bodies)==1 else "x"*36000}}]}).encode())
        with ThreadingHTTPServer(("127.0.0.1",0), LocalModel) as http:
            worker=threading.Thread(target=http.serve_forever,daemon=True);worker.start()
            try:
                with patch.dict(os.environ, MARK_DESIGNER_QWEN_URL="http://127.0.0.1:"+str(http.server_port)):
                    self.assertEqual(local_qwen.completion([],schema=local_qwen.VISION_SCHEMA),"{}")
                    self.assertIsNone(local_qwen.completion([]))
            finally:
                http.shutdown();worker.join()
        self.assertEqual(bodies[0][0],"/v1/chat/completions")
        self.assertEqual(bodies[0][1]["response_format"]["json_schema"]["schema"],local_qwen.VISION_SCHEMA)

    def test_strong_clip_and_verified_reference_bypass_second_opinion(self):
        with patch.object(local_qwen,"endpoint",return_value=("127.0.0.1",9000)), patch.object(local_qwen,"completion") as model:
            self.assertIsNone(local_qwen.photo_review(b"",{"family":"armchair_frame","score":.7},[]))
            self.assertIsNone(local_qwen.photo_review(b"",{"family":"unknown"},[{"similarity":1}]))
            model.assert_not_called()

    def test_cues_are_allowlisted_and_partial_view_never_promotes_family(self):
        try:
            from PIL import Image
        except ImportError:
            self.skipTest("Pillow is optional")
        image=io.BytesIO();Image.new("RGB",(45,25),"brown").save(image,format="PNG")
        cases=[
            ({"family":"armchair_frame","view":"recognizable","features":["seat","armrests"]},"armchair_frame"),
            ({"family":"armchair_frame","view":"partial","features":["seat_webbing","armrests"]},"unknown"),
            ({"family":"armchair_frame","view":"recognizable","features":["seat_webbing","exposed_frame"]},"unknown"),
            ({"family":"unknown","view":"partial","features":["invented internal mechanism"]},None),
            ({"family":"unknown","view":"unclear","features":[],"width":700},None),
        ]
        for result,expected in cases:
            with self.subTest(result=result), patch.object(local_qwen,"endpoint",return_value=("127.0.0.1",9000)), patch.object(local_qwen,"completion",return_value=json.dumps(result)):
                review=local_qwen.photo_review(image.getvalue(),{"family":"unknown"},[])
                self.assertEqual(review["family"] if review else None,expected)

    @unittest.skipUnless(os.getenv("MARK_DESIGNER_TEST_QWEN_IMAGE") and os.getenv("MARK_DESIGNER_QWEN_URL"), "optional local model and test image")
    def test_real_workshop_upload(self):
        import workshop
        image=Path(os.environ["MARK_DESIGNER_TEST_QWEN_IMAGE"]).read_bytes()
        with tempfile.TemporaryDirectory() as folder, patch.object(workshop,"DB",Path(folder)/"workshop.sqlite"), patch.object(workshop,"DATA",Path(folder)):
            workshop.init()
            with ThreadingHTTPServer(("127.0.0.1",0),workshop.Handler) as http:
                worker=threading.Thread(target=http.serve_forever,daemon=True);worker.start()
                try:
                    boundary=b"workshop-photo-test";origin="http://127.0.0.1:"+str(http.server_port)
                    body=b"--"+boundary+b'\r\nContent-Disposition: form-data; name="image"; filename="sample.png"\r\nContent-Type: image/png\r\n\r\n'+image+b"\r\n--"+boundary+b"--\r\n"
                    request=Request(origin+"/api/analyze",data=body,headers={"Origin":origin,"Content-Type":"multipart/form-data; boundary="+boundary.decode()})
                    with urlopen(request,timeout=75) as response:
                        analysis=json.load(response)["analysis"]
                finally:
                    http.shutdown();worker.join()
        self.assertLess(analysis["score"],.5)
        self.assertEqual(analysis["visual_review"]["source"],"local_qwen")
        self.assertIn("seat_webbing",analysis["visual_review"]["features"])
        self.assertEqual(analysis["visual_review"]["family"],"unknown")

if __name__=="__main__":
    unittest.main()
