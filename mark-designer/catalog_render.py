"""Own one headless Blender process at a time. SQLite preserves request identity across restarts."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile
import threading
import time
import uuid
from contextlib import closing, contextmanager

from engine.export import validate

_driver = Path(__file__).resolve().parent / "engine" / "blender_catalog.py"
_lock = threading.RLock()
_active = {}
_roots = set()
_deadline = 300
_limit = 16 * 1024 * 1024

def _renderer_busy():
    return any(process is None or process.poll() is None for process in _active.values())


@contextmanager
def external_render_slot():
    """Coordinate the synchronous private GLB renderer with the catalogue job queue."""
    key = object()
    with _lock:
        reserved = not _renderer_busy()
        if reserved:
            _active[key] = None
    try:
        yield reserved
    finally:
        if reserved:
            with _lock:
                _active.pop(key, None)


def executable():
    configured = os.environ.get("MARK_BLENDER_PATH") or shutil.which("blender")
    base = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
    paths = ([Path(configured)] if configured else []) + sorted(base.glob("Blender */blender.exe"), reverse=True)
    return next((p for p in paths if p.is_file()), None)

def request_id(value):
    try: return uuid.UUID(str(value)).hex
    except (TypeError, ValueError) as exc: raise ValueError("Invalid render request id") from exc

def database(root):
    db = sqlite3.connect(root / "catalog-jobs.sqlite3")
    db.row_factory = sqlite3.Row
    if root not in _roots:
        db.execute("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, digest TEXT, status TEXT, stage TEXT, progress INTEGER, updated REAL)")
        db.execute("UPDATE jobs SET status='failed',stage='interrupted' WHERE status IN ('accepted','running')")
        db.commit()
        _roots.add(root)
    return db

def update(db, id, state, stage, pct=None):
    db.execute("UPDATE jobs SET status=?,stage=?,progress=?,updated=? WHERE id=?", (state,stage,pct,time.time(),id))
    db.commit()

def row(db,id):
    result=db.execute("SELECT id,status,stage,progress FROM jobs WHERE id=?",(id,)).fetchone()
    return dict(result) if result else None

def result_file(root,id,extension=".png"):
    return root / ("catalog-"+id+extension)

def remove_artifacts(root,id):
    for extension in (".png",".blend",".mp4"):
        result_file(root,id,extension).unlink(missing_ok=True)

def sweep(root,db):
    records=db.execute("SELECT id,updated FROM jobs WHERE status='succeeded' ORDER BY updated DESC").fetchall()
    for i,record in enumerate(records):
        if i>=8 or record["updated"]<time.time()-900:
            remove_artifacts(root,record["id"])
            update(db,record["id"],"expired","expired")

def start(spec, ident, root, *, video=False):
    if not isinstance(video,bool):raise ValueError("Invalid video option")
    id=request_id(ident)
    payload=json.dumps(spec,ensure_ascii=False,allow_nan=False,sort_keys=True,separators=(",",":")).encode()
    digest=hashlib.sha256((b"video:" if video else b"")+payload).hexdigest()
    with _lock, closing(database(root)) as db:
        sweep(root,db)
        existing=row(db,id)
        if existing:
            old=db.execute("SELECT digest FROM jobs WHERE id=?",(id,)).fetchone()[0]
            if old and old!=digest:raise ValueError("Request id already belongs to another model")
            return status(id,root) if existing["status"]=="succeeded" else existing
        binary=executable()
        if not binary:raise ValueError("Blender is unavailable")
        if _renderer_busy():
            raise ValueError("Another catalogue render is still running")
        validate(spec)
        db.execute("INSERT INTO jobs VALUES(?,?,'accepted','accepted',NULL,?)",(id,digest,time.time()))
        db.commit()
        accepted=row(db,id)
        _active[id]=None
        threading.Thread(target=_work,args=(id,root,binary,payload,video),daemon=True).start()
        return accepted

def status(id,root):
    with _lock,closing(database(root)) as db:
        sweep(root,db)
        job=row(db,request_id(id))
        if job and job["status"]=="succeeded":
            job["scene_available"]=result_file(root,job["id"],".blend").is_file()
            job["video_available"]=result_file(root,job["id"],".mp4").is_file()
        return job

def cancel(id,root):
    id=request_id(id)
    with _lock,closing(database(root)) as db:
        existing=row(db,id)
        if existing and existing["status"] in ("succeeded","expired","failed"):return existing
        if not existing:
            db.execute("INSERT INTO jobs VALUES(?,'','cancelled','cancelled',NULL,?)",(id,time.time()))
            db.commit()
        else:update(db,id,"cancelled","cancelled")
        child=_active.get(id)
        if child and child.poll() is None:
            child.kill()
            child.wait(timeout=8)
        remove_artifacts(root,id)
        return row(db,id)

def _work(id,root,binary,payload,video):
    proc=None
    try:
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            folder=Path(tmp)
            source=folder/"model.json"; output=folder/"catalog.png"; marker=folder/"stage"
            editable=folder/"catalog.blend"
            movie=folder/"turntable.mp4"
            video_args=["--video",str(movie)] if video else []
            source.write_bytes(payload)
            with _lock,closing(database(root)) as db:
                if row(db,id)["status"]=="cancelled":return
                proc=subprocess.Popen([str(binary),"-b","-noaudio","--factory-startup","--disable-autoexec","--python-exit-code","3","--python",str(_driver),"--",str(source),str(output),"--scene",str(editable),*video_args],env={**os.environ,"MARK_CATALOG_STAGE":str(marker)},stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
                _active[id]=proc
                update(db,id,"running","process_started")
            deadline=time.monotonic()+(900 if video else _deadline)
            previous=None
            while proc.poll() is None:
                if time.monotonic()>deadline:
                    proc.kill()
                    proc.wait()
                    raise ValueError("timeout")
                try:stage=marker.read_text("ascii").strip()
                except OSError:stage=""
                frame=None
                if video and stage.startswith("frame:") and stage[6:].isdigit():
                    frame=min(99,int(stage[6:])*100//96)
                if stage!=previous and (frame is not None or stage in ("geometry","lighting","rendering","image_written")):
                    with _lock,closing(database(root)) as db:
                        if row(db,id)["status"]=="running":update(db,id,"running","animation" if frame is not None else stage,frame)
                    previous=stage
                time.sleep(.12)
            with _lock,closing(database(root)) as db:
                if row(db,id)["status"]=="cancelled":return
                if proc.returncode or not output.is_file() or not 8<output.stat().st_size<=_limit:raise ValueError("render_failed")
                with output.open("rb") as src:
                    if src.read(8)!=b"\x89PNG\r\n\x1a\n":raise ValueError("invalid_image")
                if not editable.is_file() or not 12<editable.stat().st_size<=64*1024*1024:raise ValueError("invalid_scene")
                with editable.open("rb") as src:
                    if src.read(7)!=b"BLENDER":raise ValueError("invalid_scene")
                if video:
                    if not movie.is_file() or not 24<movie.stat().st_size<=64*1024*1024:raise ValueError("invalid_video")
                    with movie.open("rb") as src:
                        if src.read(8)[4:8]!=b"ftyp":raise ValueError("invalid_video")
                    movie.replace(result_file(root,id,".mp4"))
                editable.replace(result_file(root,id,".blend"))
                output.replace(result_file(root,id))
                update(db,id,"succeeded","complete",100)
                sweep(root,db)
    except Exception as exc:
        with _lock,closing(database(root)) as db:
            remove_artifacts(root,id)
            if row(db,id)["status"]!="cancelled":update(db,id,"failed","timeout" if str(exc)=="timeout" else "render_failed")
    finally:
        if proc and proc.poll() is None:
            proc.kill()
            proc.wait()
        with _lock:_active.pop(id,None)

def image(id,root):
    with _lock:
        state=status(id,root)
        if not state or state["status"]!="succeeded":raise ValueError("Image unavailable")
        return result_file(root,request_id(id)).read_bytes()

def scene(id,root):
    return _artifact(id,root,"scene_available",".blend")

def video(id,root):
    return _artifact(id,root,"video_available",".mp4")

def _artifact(id,root,flag,extension):
    with _lock:
        job=status(id,root)
        if not job or not job.get(flag):raise ValueError("Render file unavailable")
        return result_file(root,job["id"],extension).read_bytes()

def render(spec,work_dir=None):
    root=Path(work_dir or tempfile.gettempdir())
    id=uuid.uuid4().hex
    start(spec,id,root)
    while True:
        state=status(id,root)
        if state["status"]=="succeeded":return image(id,root)
        if state["status"] not in ("accepted","running"):raise ValueError("Could not render this model")
        time.sleep(.25)
