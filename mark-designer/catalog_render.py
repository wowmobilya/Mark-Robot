"""Headless, fixed-script catalogue rendering on the local workshop."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

from engine.export import validate

_slot = threading.BoundedSemaphore(1)
_driver = Path(__file__).parent / "engine" / "blender_catalog.py"

def executable():
    configured = os.environ.get("MARK_BLENDER_PATH") or shutil.which("blender")
    base = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
    candidates = ([Path(configured)] if configured else []) + sorted(base.glob("Blender */blender.exe"), reverse=True)
    return next((item for item in candidates if item.is_file()), None)

def render(spec, work_dir=None):
    validate(spec)
    binary = executable()
    if not binary or not _driver.is_file():
        raise ValueError("Blender is unavailable on this workstation.")
    if not _slot.acquire(blocking=False):
        raise ValueError("A catalogue render is already running.")
    try:
        with tempfile.TemporaryDirectory(dir=work_dir) as tmp:
            root=Path(tmp)
            source=root/"model.json"
            output=root/"catalog.png"
            source.write_text(json.dumps(spec, ensure_ascii=False),"utf-8")
            result=subprocess.run([str(binary),"-b","-noaudio","--factory-startup","--disable-autoexec","--python-exit-code","3","--python",str(_driver),"--",str(source),str(output)],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=300,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            if result.returncode or not output.is_file():
                raise ValueError("Could not render this model.")
            image=output.read_bytes()
            if not image.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError("Unexpected render format.")
            return image
    except subprocess.TimeoutExpired as exc:
        raise ValueError("Render timed out.") from exc
    finally:
        _slot.release()
