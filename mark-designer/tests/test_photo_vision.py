import base64
import http.client
import io
import json
import os
import sys
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import local_brief
import photo_vision
import workshop
from PIL import Image


DESCRIPTION = dict(family="table", features=["tabletop"], view="recognizable", style="industrial", shape="round")


def model_reply(description):
    return {"done": True, "message": {"content": json.dumps(description)}}


def photo():
    out = io.BytesIO()
    exif = Image.Exif()
    exif[274] = 6
    exif[315] = "private photographer"
    Image.new("RGB", (1536, 512), "red").save(out, "JPEG", exif=exif)
    return out.getvalue()


class PhotoVisionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.image = photo()
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), workshop.Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def post(self, *files, origin=None):
        body = b"".join(b'--bound\r\nContent-Disposition: form-data; name="image"; filename="chosen.jpg"\r\n'
                        b'Content-Type: image/jpeg\r\n\r\n' + file + b'\r\n' for file in files) + b'--bound--\r\n'
        headers = {"Content-Type": "multipart/form-data; boundary=bound"}
        if origin:
            headers["Origin"] = origin
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        try:
            conn.request("POST", "/api/photo-vision", body, headers)
            response = conn.getresponse()
            return response.status, json.loads(response.read())
        finally:
            conn.close()

    @patch.dict(os.environ, MARK_DESIGNER_OLLAMA="auto", MARK_DESIGNER_OLLAMA_VISION_MODEL="")
    def test_selected_image_and_local_model_discovery(self):
        def discover(path, payload=None, timeout=None):
            if path == "/api/tags":
                return {"models": [{"name": n} for n in ("text", "remote", "vision")]}
            if payload["model"] == "remote":
                return {"capabilities": ["vision"], "details": {"remote_model": "remote"}}
            return {"capabilities": ["vision" if payload["model"] == "vision" else "completion"]}

        with patch.object(local_brief, "_request", side_effect=discover), patch.object(
                photo_vision, "_request", return_value=model_reply(DESCRIPTION)) as adapter:
            status, result = self.post(self.image)
        self.assertEqual((status, result), (200, {"analysis": {**DESCRIPTION, "model": "vision", "source": "ollama_local"}}))
        path, request = adapter.call_args.args
        self.assertEqual((path, request["model"], request["format"]), ("/api/chat", "vision", photo_vision.SCHEMA))
        encoded, = request["messages"][-1]["images"]
        with Image.open(io.BytesIO(base64.b64decode(encoded, validate=True))) as actual:
            self.assertEqual((actual.size, actual.format), ((256, 768), "JPEG"))
            self.assertEqual(len(actual.getexif()), 0)

    def test_partial_detail_does_not_guess_whole_item(self):
        partial = {**DESCRIPTION, "view": "partial"}
        result = photo_vision._validate(model_reply(partial))
        self.assertEqual((result["family"], result["shape"], result["style"]), ("unknown",) * 3)
        self.assertEqual(result["features"], ["tabletop"])

    def test_invalid_images_and_multipart(self):
        self.assertEqual(self.post()[1]["code"], "image_required")
        self.assertEqual(self.post(self.image, self.image)[0], 400)
        self.assertEqual(self.post(b"fake")[0], 422)
        self.assertEqual(self.post(self.image, origin="https://foreign.example")[0], 403)

    @patch.dict(os.environ, MARK_DESIGNER_OLLAMA="auto")
    @patch.object(photo_vision, "classify_image", return_value=None)
    def test_provider_failure_statuses(self, unused_classifier):
        for error, status, code in ((TimeoutError(), 504, "vision_timeout"),
                                    (OSError(), 503, "vision_unavailable")):
            with self.subTest(code=code), patch.object(photo_vision, "_installed", side_effect=error):
                actual, body = self.post(self.image)
                self.assertEqual((actual, body["code"]), (status, code))
        with patch.object(photo_vision, "_installed", return_value=None):
            self.assertEqual(self.post(self.image)[1]["code"], "vision_model_missing")
        with patch.dict(os.environ, MARK_DESIGNER_OLLAMA="off"):
            self.assertEqual(self.post(self.image)[1]["code"], "vision_disabled")
        with photo_vision.SLOTS:
            self.assertEqual(self.post(self.image)[0], 429)

    @patch.dict(os.environ, MARK_DESIGNER_OLLAMA="auto")
    def test_clip_returns_family_only_or_abstains(self):
        for score, family in ((.8, "table"), (.4, "unknown")):
            guess = {"family": "table", "model": "CLIP ViT-B/32", "score": score}
            with self.subTest(score=score), patch.object(photo_vision, "_installed", return_value=None), patch.object(
                    photo_vision, "classify_image", return_value=guess):
                status, body = self.post(self.image)
                self.assertEqual(status, 200)
                result = body["analysis"]
                self.assertEqual((result["source"], result["family"]), ("local_clip", family))
                self.assertEqual((result["shape"], result["style"], result["features"]), ("unknown", "unknown", []))

    @patch.dict(os.environ, MARK_DESIGNER_OLLAMA="auto")
    def test_invalid_model_output(self):
        for reply in ({}, {"done": True, "message": {"content": "prose"}},
                      model_reply({**DESCRIPTION, "width": 1600}), model_reply({**DESCRIPTION, "style": "anything"}),
                      model_reply({**DESCRIPTION, "features": ["hidden_material"]})):
            with self.subTest(reply=reply), patch.object(photo_vision, "_installed", return_value="vision"), patch.object(
                    photo_vision, "_request", return_value=reply):
                status, body = self.post(self.image)
                self.assertEqual((status, body["code"]), (502, "vision_invalid_response"))
