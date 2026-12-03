"""Private Docker Space adapter for Microsoft's TRELLIS.2 GPU runtime."""

import base64
from contextlib import asynccontextmanager
from concurrent.futures import ThreadPoolExecutor
import hmac
import io
import json
import logging
import os
from pathlib import Path
import threading
import time
import uuid

from fastapi import FastAPI, HTTPException, Request
from PIL import Image, ImageOps


MAX_IMAGE = 8 * 1024 * 1024
MAX_BODY = (MAX_IMAGE * 4 + 2) // 3 + 2048
MAX_MODEL = 24 * 1024 * 1024
RETENTION = 45 * 60
Image.MAX_IMAGE_PIXELS = 4096 * 4096
ROOT = Path(os.environ.get("MARK_SCANNER_DIR", "/data/mark-scanner"))
LOG = logging.getLogger("mark.scanner")
gpu = ThreadPoolExecutor(max_workers=1, thread_name_prefix="trellis2")
slots = threading.BoundedSemaphore(3)
pipeline = None


def authenticate(req):
    expected = os.environ.get("FURNITURE_PROVIDER_SECRET", "")
    supplied = req.headers.get("x-mark-scanner-key", "")
    if not (32 <= len(expected) <= 256 and len(supplied) <= 256
            and hmac.compare_digest(expected.encode(), supplied.encode())):
        raise HTTPException(401, "UNAUTHORIZED")


def expired_files():
    cutoff = time.time() - RETENTION
    for entry in ROOT.iterdir():
        if entry.is_file() and entry.suffix in {".image", ".glb", ".failed", ".tmp"}:
            try:
                if entry.stat().st_mtime < cutoff:
                    entry.unlink(missing_ok=True)
            except FileNotFoundError:
                pass


def atomic_write(destination, data):
    temporary = destination.with_suffix(destination.suffix + ".tmp")
    temporary.write_bytes(data)
    temporary.replace(destination)


def render(source, destination):
    global pipeline
    import o_voxel
    import torch
    from trellis2.pipelines import Trellis2ImageTo3DPipeline

    if pipeline is None:
        pipeline = Trellis2ImageTo3DPipeline.from_pretrained(
            os.environ.get("TRELLIS_MODEL_DIR", "microsoft/TRELLIS.2-4B")
        )
        pipeline.cuda()
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original).convert("RGBA")
    try:
        result = pipeline.run(image, pipeline_type="512")[0]
        result.simplify(16_777_216)
        model = o_voxel.postprocess.to_glb(
            vertices=result.vertices,
            faces=result.faces,
            attr_volume=result.attrs,
            coords=result.coords,
            attr_layout=result.layout,
            voxel_size=result.voxel_size,
            aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
            decimation_target=100_000,
            texture_size=1024,
            remesh=True,
            remesh_band=1,
            remesh_project=0,
        )
        model.export(str(destination), file_type="glb", extension_webp=False)
    finally:
        torch.cuda.empty_cache()


def run(uid):
    source = ROOT / f"{uid}.image"
    temporary = ROOT / f"{uid}.glb.tmp"
    try:
        render(source, temporary)
        if temporary.stat().st_size > MAX_MODEL:
            raise ValueError("GLB size limit")
        temporary.replace(ROOT / f"{uid}.glb")
    except Exception:
        LOG.warning("Generation failed for job %s", uid)
        atomic_write(ROOT / f"{uid}.failed", b"")
    finally:
        source.unlink(missing_ok=True)
        temporary.unlink(missing_ok=True)
        slots.release()


@asynccontextmanager
async def lifespan(_app):
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    expired_files()
    # A Space restart preserves bounded in-flight inputs on the mounted volume.
    for path in sorted(ROOT.glob("*.image")):
        if path.with_suffix(".glb").exists() or path.with_suffix(".failed").exists():
            path.unlink(missing_ok=True)
        elif slots.acquire(blocking=False):
            gpu.submit(run, path.stem)
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/send")
async def send(req: Request):
    authenticate(req)
    payload = bytearray()
    async for fragment in req.stream():
        if len(payload) + len(fragment) > MAX_BODY:
            raise HTTPException(413, "IMAGE_TOO_LARGE")
        payload.extend(fragment)
    try:
        parsed = json.loads(payload)
        raw = base64.b64decode(parsed["image"], validate=True)
        if len(raw) > MAX_IMAGE:
            raise ValueError("Image size limit")
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"} or max(image.size) > 4096:
                raise ValueError("Invalid image")
            image.verify()
    except (KeyError, TypeError, ValueError, OSError, Image.DecompressionBombError) as error:
        raise HTTPException(422, "INVALID_IMAGE") from error
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "SCANNER_BUSY")
    uid = uuid.uuid4()
    source = ROOT / f"{uid}.image"
    try:
        expired_files()
        atomic_write(source, raw)
        gpu.submit(run, uid)
    except Exception:
        source.unlink(missing_ok=True)
        slots.release()
        raise
    return {"uid": str(uid)}


@app.get("/status/{uid}")
def status(uid: uuid.UUID, req: Request):
    authenticate(req)
    output = ROOT / f"{uid}.glb"
    try:
        with output.open("rb") as file:
            content = file.read(MAX_MODEL + 1)
        if len(content) > MAX_MODEL:
            return {"status": "failed"}
        return {"status": "completed", "model_base64": base64.b64encode(content).decode("ascii")}
    except FileNotFoundError:
        if (ROOT / f"{uid}.failed").is_file():
            return {"status": "failed"}
        if (ROOT / f"{uid}.image").is_file():
            return {"status": "processing"}
        raise HTTPException(404, "UNKNOWN_JOB")
