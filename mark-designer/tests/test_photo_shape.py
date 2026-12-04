import io
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import photo_shape


class LocalPhotoShape(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(photo_shape, "available", return_value=True))
        self.worker = self.enterContext(patch.object(photo_shape.subprocess, "run"))
        self.picture = Image.new("RGBA", (48, 48), (12, 32, 54, 0))
        self.picture.paste((16, 64, 96, 255), (12, 14, 30, 32))

    def png(self):
        stream = io.BytesIO()
        self.picture.save(stream, format="PNG")
        return stream.getvalue()

    def test_rejects_invalid_images_and_measurement_before_invoking_gpu(self):
        for payload, width in [(b"", 300), (b"wrong", 300), (self.png(), float("nan")), (self.png(), 1501)]:
            with self.assertRaises(ValueError):
                photo_shape.reconstruct(payload, width)
        self.picture.putalpha(255)
        with self.assertRaises(ValueError):
            photo_shape.reconstruct(self.png(), 300)
        self.worker.assert_not_called()

    def test_busy_rejects_second_job_and_failure_releases_slot(self):
        with photo_shape.SLOT:
            with self.assertRaises(BlockingIOError):
                photo_shape.reconstruct(self.png(), 300)
        self.worker.side_effect = RuntimeError("fixture")
        with self.assertRaisesRegex(RuntimeError, "fixture"):
            photo_shape.reconstruct(self.png(), 300)
        self.assertTrue(photo_shape.SLOT.acquire(blocking=False))
        photo_shape.SLOT.release()

    def test_worker_uses_local_isolated_folder_and_measured_scale(self):
        def run(command, **kwargs):
            self.assertEqual(command[1], "-I")
            self.assertEqual(command[-1], "3.0")
            self.assertEqual(Path(kwargs["cwd"]), Path(command[-3]).parent)
            self.assertTrue(Path(command[-3]).is_file())
            Path(command[-2]).write_bytes(b"glTF" + bytes(28))
        self.worker.side_effect = run
        self.assertEqual(len(photo_shape.reconstruct(self.png(), 300)), 32)
        self.assertFalse(Path(self.worker.call_args.args[0][-2]).exists())
