"""Bounded single-image reconstruction, local to the loopback workshop."""
import io
import math
import os
from pathlib import Path
import subprocess
import tempfile
import threading

from PIL import Image

ROOT = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "MarkDesigner" / "TripoSR"
PYTHON = Path(os.environ.get("MARK_DESIGNER_SHAPE_PYTHON", Path.home() / "Documents/Codex/tools/development-kit/python-hunyuan/Scripts/python.exe"))
SLOT = threading.BoundedSemaphore(1)
MAX_IMAGE_BYTES = 4 * 1024 * 1024


def available():
    try:
        return (PYTHON.is_file() and (ROOT / "ready-v1").is_file()
                and (ROOT / "model.ckpt").stat().st_size == 1677246742
                and all((ROOT / f).is_file() for f in ("config.yaml", "dino.json", "source/tsr/system.py", "deps/transformers/__init__.py")))
    except OSError:
        return False


def reconstruct(payload, width_cm):
    if not available():
        raise RuntimeError("local_shape_unavailable")
    if not math.isfinite(width_cm) or not 1 <= width_cm <= 1500:
        raise ValueError("حدّد العرض الحقيقي بالسنتيمتر.")
    if not 0 < len(payload) <= MAX_IMAGE_BYTES:
        raise ValueError("حجم الصورة يتجاوز الحد.")
    if not SLOT.acquire(blocking=False):
        raise BlockingIOError("معالجة صورة أخرى جارية في الورشة.")
    try:
        with tempfile.TemporaryDirectory(prefix="mark-photo-shape-") as folder:
            source, result = Path(folder) / "cutout.png", Path(folder) / "shape.glb"
            try:
                with Image.open(io.BytesIO(payload)) as image:
                    if image.format != "PNG" or image.mode != "RGBA" or min(image.size) < 32 or max(image.size) > 2048:
                        raise ValueError("يلزم قصّ PNG شفاف للمقعد ضمن حد ٢٠٤٨ بكسل.")
                    alpha = image.getchannel("A")
                    low, high = alpha.getextrema()
                    if low > 32 or high < 200 or alpha.getbbox() is None:
                        raise ValueError("حدّد الأريكة داخل الصورة مع ترك محيط شفاف.")
                    image.save(source)
            except (OSError, Image.DecompressionBombError) as exc:
                raise ValueError("تعذّر قراءة صورة القص.") from exc
            subprocess.run([str(PYTHON), "-I", str(Path(__file__).with_name("photo_shape_worker.py")),
                            str(ROOT), str(source), str(result), str(width_cm/100)],
                           cwd=folder, timeout=120, check=True, stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            if not 20 <= result.stat().st_size <= 32 * 1024 * 1024:
                raise RuntimeError("local_shape_failed")
            return result.read_bytes()
    finally:
        SLOT.release()
