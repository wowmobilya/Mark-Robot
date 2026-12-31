"""Standalone, loopback-only Mark Designer workshop with durable job history."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timezone
from email.parser import BytesParser
from email.policy import default
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import catalog_render
import glb_catalog
import cad_references
import shutil
import workshop_push
import logging
import multiprocessing
import re
import argparse,json,os,sqlite3,tempfile,uuid,time
from engine import export as cad
from engine.ocp_writer import step as verified_step
from design_tools import render_svg
from local_brief import interpret_brief
import photo_shape
from hardware import list_hardware,save_hardware
from local_classifier import classify_image
from local_qwen import endpoint as qwen_endpoint, photo_review
from photo_vision import analyze_photo, VisionError

APP=Path(__file__).resolve().parent
DATA=Path(os.getenv("MARK_DESIGNER_DATA_DIR",Path.home()/".mark-designer"/"workshop"))
DB=DATA/"workshop.sqlite"
OWNER="local-workshop"
NOTIFICATIONS=ThreadPoolExecutor(max_workers=1)
def send_finished(id):
    try:workshop_push.notify(DB,DATA,id)
    except Exception:logging.exception("Unable to deliver design completion notification")
POOL=ThreadPoolExecutor(max_workers=1)
cad.step=verified_step

def sql(query,args=(),rows=False):
    with closing(sqlite3.connect(DB,timeout=10)) as db, db:
        db.row_factory=sqlite3.Row
        result=db.execute(query,args)
        if rows:return [dict(r) for r in result.fetchall()]
        return result.rowcount
def init():
    DATA.mkdir(parents=True,exist_ok=True)
    sql("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,name TEXT,status TEXT,model TEXT,created_at TEXT,error TEXT)")
    sql("CREATE TABLE IF NOT EXISTS examples(id TEXT PRIMARY KEY,label TEXT,model TEXT,fingerprint TEXT)")
    sql("CREATE TABLE IF NOT EXISTS completed_timings(job TEXT PRIMARY KEY,seconds REAL,parts INTEGER)")
    sql("CREATE TABLE IF NOT EXISTS job_progress(id TEXT PRIMARY KEY,pct INTEGER,started REAL)")
    sql("CREATE TABLE IF NOT EXISTS cancelled_requests(id TEXT PRIMARY KEY)")
    sql("UPDATE jobs SET status='queued' WHERE status='running'")
    for j in sql("SELECT id FROM jobs WHERE status='queued'",rows=True): POOL.submit(run,j['id'])
def worker_export(spec, path, stage):
    cad.export_bundle(spec,Path(path),lambda pct:setattr(stage,"value",pct))

def job_id(value):
    if not isinstance(value,str) or not re.fullmatch(r"[a-fA-F0-9-]{32,36}",value):
        raise ValueError("Invalid job id")
    return value

def enqueue(spec,id):
    cad.validate(spec)
    payload=json.dumps(spec,ensure_ascii=False,separators=(",",":"),sort_keys=True)
    with closing(sqlite3.connect(DB,timeout=10)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        existing=db.execute("SELECT model FROM jobs WHERE id=?",(id,)).fetchone()
        if existing and json.loads(existing[0])!=spec:raise ValueError("Job id already belongs to another design")
        if db.execute("SELECT 1 FROM cancelled_requests WHERE id=?",(id,)).fetchone():
            return {"id":id,"status":"cancelled","name":spec["name"]}
        if not existing:db.execute("INSERT INTO jobs VALUES(?,?,?,?,?,?)",(id,spec["name"],"queued",payload,datetime.now(timezone.utc).isoformat(),""))
    if not existing:POOL.submit(run,id)
    return jobs("WHERE id=?",(id,))[0]

def cancel_job(id):
    with closing(sqlite3.connect(DB,timeout=10)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        existing=db.execute("SELECT status FROM jobs WHERE id=?",(id,)).fetchone()
        if existing is None:db.execute("INSERT OR IGNORE INTO cancelled_requests(id) VALUES(?)",(id,))
        else:db.execute("UPDATE jobs SET status='cancelled',error='' WHERE id=? AND status IN ('queued','running')",(id,))
    rows=jobs("WHERE id=?",(id,))
    return rows[0] if rows else {"id":id,"status":"cancelled","name":""}

class JobDeleteError(Exception):
    def __init__(self,message,status):super().__init__(message);self.status=status

def delete_job(id):
    """Remove one finished job and its package. The package goes first, so a failure keeps the row."""
    with closing(sqlite3.connect(DB,timeout=10)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        row=db.execute("SELECT status FROM jobs WHERE id=?",(id,)).fetchone()
        if row is None:raise JobDeleteError("لم يُعثر على العمل.",404)
        if row[0] not in ("succeeded","failed","cancelled"):raise JobDeleteError("لا يمكن حذف عمل قيد التجهيز.",409)
        (DATA/(id+".zip")).unlink(missing_ok=True)
        db.execute("DELETE FROM job_progress WHERE id=?",(id,))
        db.execute("DELETE FROM jobs WHERE id=?",(id,))

def run(id):
    if sql("UPDATE jobs SET status='running' WHERE id=? AND status='queued'",(id,))!=1:return
    try:
        spec=json.loads(sql("SELECT model FROM jobs WHERE id=?",(id,),True)[0]["model"]);started=time.monotonic()
        with tempfile.TemporaryDirectory(dir=DATA) as tmp:
            scratch=Path(tmp)/"export.zip"
            ctx=multiprocessing.get_context("spawn");stage=ctx.Value("i",5);last=5
            sql("INSERT OR REPLACE INTO job_progress VALUES(?,?,?)",(id,last,time.time()))
            proc=ctx.Process(target=worker_export,args=(spec,str(scratch),stage),daemon=True)
            proc.start()
            try:
                while proc.is_alive():
                    proc.join(.15)
                    if stage.value!=last:
                        last=stage.value;sql("UPDATE job_progress SET pct=? WHERE id=?",(last,id))
                    if not sql("SELECT 1 FROM jobs WHERE id=? AND status='running'",(id,),True):return
                if proc.exitcode!=0 or not scratch.exists():raise ValueError("تعذّر إنشاء ملف التصنيع.")
                with closing(sqlite3.connect(DB,timeout=10)) as db,db:
                    db.execute("BEGIN IMMEDIATE")
                    if not db.execute("SELECT 1 FROM jobs WHERE id=? AND status='running'",(id,)).fetchone():return
                    scratch.replace(DATA/(id+".zip"))
                    db.execute("UPDATE jobs SET status='succeeded' WHERE id=?",(id,))
                    db.execute("INSERT OR REPLACE INTO completed_timings VALUES(?,?,?)",(id,time.monotonic()-started,len(spec["parts"])))
            finally:
                if proc.is_alive():proc.terminate();proc.join()
                proc.close()
        NOTIFICATIONS.submit(send_finished,id)
    except Exception as e:sql("UPDATE jobs SET status='failed',error=? WHERE id=? AND status='running'",(str(e)[:300],id))
def jobs(where="",params=()):
    output=sql("SELECT id,name,status,created_at,error FROM jobs "+where+" ORDER BY rowid DESC LIMIT 100",params,True)
    for j in output:
        j["progress"]=100 if j["status"]=="succeeded" else None
        if j["status"] in ("queued","running"):
            progress=sql("SELECT pct,started FROM job_progress WHERE id=?",(j["id"],),True)
            elapsed=0
            if progress:
                info=progress[0];j["progress"]=info["pct"];j["started_at"]=info["started"];elapsed=time.time()-info["started"]
            else:j["progress"]=0
            timings=sql("SELECT seconds,parts FROM completed_timings ORDER BY rowid DESC LIMIT 12",rows=True)
            if timings:
                model=json.loads(sql("SELECT model FROM jobs WHERE id=?",(j["id"],),True)[0]["model"])
                j["eta_seconds"]=max(1,round(len(model["parts"])*sum(x["seconds"] for x in timings)/sum(x["parts"] for x in timings)-elapsed))
    return output
def examples():
    rows=sql("SELECT * FROM examples ORDER BY rowid DESC LIMIT 100",rows=True)
    for row in rows:row["model"]=json.loads(row["model"])
    return rows
class Handler(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        local=super().translate_path(path)
        relative=Path(local).relative_to(APP/"web")
        if relative.as_posix() in {"cad-model-studio.mjs","cad-arc01-sizes.mjs","cad-room-ar.mjs","cad-face-sketch.mjs","cad-core.js","mark-night.css"}:
            return str(APP.parent / relative)
        if len(relative.parts)>=2 and relative.parts[0]=="vendor" and relative.parts[1] in {"pdfjs","opencv-4.10"}:
            root=(APP.parent/"vendor"/relative.parts[1]).resolve()
            candidate=(root.joinpath(*relative.parts[2:])).resolve()
            if candidate.is_relative_to(root):return str(candidate)
        return local
    def log_message(self,fmt,*args):
        logging.info(fmt,*args)
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(APP/"web"),**kwargs)
    def reply(self,value,mime="application/json",code=200):
        data=value if isinstance(value,bytes) else json.dumps(value,ensure_ascii=False).encode()
        self.send_response(code);self.send_header("Content-Type",mime);self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
    def reply_video(self, data):
        size=len(data);first,last=0,size-1;header=self.headers.get("Range")
        if header is not None:
            match=re.fullmatch(r"bytes=(\d*)-(\d*)",header)
            if match and any(match.groups()):
                start,end=match.groups()
                if start:
                    first=int(start);last=min(last,int(end)) if end else last
                else:first=max(0,size-int(end))
            else:first=size
            if first>last:
                self.send_response(416);self.send_header("Content-Range",f"bytes */{size}")
                self.send_header("Content-Length","0");self.end_headers();return
        self.send_response(206 if header else 200)
        self.send_header("Accept-Ranges","bytes");self.send_header("Content-Type","video/mp4")
        if header:self.send_header("Content-Range",f"bytes {first}-{last}/{size}")
        self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(last-first+1))
        self.end_headers();self.wfile.write(memoryview(data)[first:last+1])
    def allowed(self):
        hosts={f"127.0.0.1:{self.server.server_port}",f"localhost:{self.server.server_port}"}
        return self.headers.get("Host") in hosts and (not self.headers.get("Origin") or self.headers.get("Origin") in {"http://"+x for x in hosts})
    def do_GET(self):
        if not self.allowed():return self.reply({"error":"Invalid host"},code=403)
        path=urlsplit(self.path).path
        if not path.startswith("/api/"):return super().do_GET()
        parts=path.strip("/").split("/")
        if parts==["api","local-inference"]:return self.reply({"qwen_configured":bool(qwen_endpoint())})
        if parts==["api","photo-shape"]:return self.reply({"available":photo_shape.available(),"engine":"TripoSR"})
        if parts[:2]==["api","cad-references"]:
            entries=cad_references.catalog(DATA)
            if len(parts)==2:return self.reply({"items":[{k:v for k,v in row.items() if k!="file"} for row in entries]})
            if len(parts)==4 and parts[3]=="download":
                row=next((row for row in entries if row["id"]==parts[2]),None)
                if row:
                    self.send_response(200);self.send_header("Content-Type","application/octet-stream")
                    self.send_header("Content-Disposition","attachment; filename="+row["id"]+".step")
                    self.send_header("Content-Length",str(row["bytes"]));self.send_header("Cache-Control","no-store");self.end_headers()
                    with row["file"].open("rb") as src:shutil.copyfileobj(src,self.wfile)
                    return
            return self.reply({"error":"Unknown reference"},code=404)
        if parts==["api","push","key"]:
            try:
                import pywebpush
                return self.reply({"public_key":workshop_push.public_key(DATA)})
            except ImportError:return self.reply({"public_key":None})
        if len(parts) in (3,4) and parts[:2]==["api","catalog-jobs"]:
            try:
                if len(parts)==4 and parts[3]=="image":return self.reply(catalog_render.image(parts[2], DATA),"image/png")
                if len(parts)==4 and parts[3]=="scene":return self.reply(catalog_render.scene(parts[2], DATA),"application/octet-stream")
                if len(parts)==4 and parts[3]=="video":return self.reply_video(catalog_render.video(parts[2], DATA))
                found=catalog_render.status(parts[2],DATA) if len(parts)==3 else None
                return self.reply({"job":found} if found else {"error":"Unknown render"},code=200 if found else 404)
            except ValueError as e:return self.reply({"error":str(e)},code=400)
        if parts==["api","catalog-renderer"]:return self.reply({"available":bool(catalog_render.executable()),"turntable":True,"glb":True})
        if parts==["api","hardware"]:return self.reply({"items":list_hardware(DB,OWNER)})
        if parts==["api","examples"]:return self.reply({"examples":examples()})
        if parts==["api","jobs"]:return self.reply({"jobs":jobs()})
        if len(parts) in (3,4) and parts[1]=="jobs":
            match=jobs("WHERE id=?",(parts[2],))
            if match:
                if len(parts)==3:return self.reply({"job":match[0]})
                if parts[3]=="download" and match[0]["status"]=="succeeded":return self.reply((DATA/(match[0]["id"]+".zip")).read_bytes(),"application/zip")
        return self.reply({"error":"Unknown route"},code=404)
    def do_POST(self):
        if not self.allowed():return self.reply({"error":"Invalid origin"},code=403)
        try:
            path=urlsplit(self.path).path
            n=int(self.headers.get("Content-Length","0"))
            if path=="/api/glb-catalog":
                expected="http://"+self.headers.get("Host","")
                if self.headers.get("Origin")!=expected or self.headers.get("X-Mark-Workshop")!="glb-render":
                    return self.reply({"error":"Invalid render origin"},code=403)
                if self.headers.get_content_type()!="model/gltf-binary":
                    return self.reply({"error":"GLB content required"},code=415)
                self.connection.settimeout(30)
                return self.reply(glb_catalog.render(self.rfile,n,catalog_render.executable()),"image/jpeg")
            if path=="/api/photo-shape":
                if self.headers.get_content_type()!="image/png":
                    return self.reply({"error":"أرسل قصّ الصورة بصيغة PNG."},code=415)
                if not 0<n<=photo_shape.MAX_IMAGE_BYTES:return self.reply({"error":"تجاوزت الصورة الحد المسموح."},code=413)
                try:
                    width=float(self.headers.get("X-Mark-Width-Cm",""))
                    return self.reply(photo_shape.reconstruct(self.rfile.read(n),width),"model/gltf-binary")
                except BlockingIOError as e:return self.reply({"error":str(e)},code=429)
                except RuntimeError:return self.reply({"error":"محرك التقدير المحلي غير متاح لهذه الصورة."},code=503)
            if path=="/api/photo-vision" and n>20*1024*1024:
                raise VisionError("image_too_large",413,"الحد الأقصى للصور المرفوعة هو 20 ميبيبايت.")
            if path=="/api/photo-vision" and n<=0:
                raise VisionError("image_required",400,"أرفق صورة واحدة للقطعة.")
            if not 0<n<=20*1024*1024:return self.reply({"error":"Request size"},code=413)
            data=self.rfile.read(n)
            if path in ("/api/analyze","/api/photo-vision"):
                header=self.headers.get("Content-Type","")
                msg=BytesParser(policy=default).parsebytes(("Content-Type: "+header+"\r\n\r\n").encode()+data)
                if path=="/api/photo-vision":
                    files=[p for p in msg.iter_parts() if p.get_filename()]
                    if msg.get_content_type()!="multipart/form-data" or len(files)!=1:
                        raise VisionError("image_required",400,"أرفق صورة واحدة للقطعة.")
                    return self.reply({"analysis":analyze_photo(files[0].get_payload(decode=True))})
                image=next((p.get_payload(decode=True) for p in msg.iter_parts() if p.get_filename()),None)
                if not image:raise ValueError("أرفق صورة")
                found=classify_image(image) or {"family":"unknown","source":"manual"}
                fingerprint=sha256(image).hexdigest()
                matches=[{"id":x["id"],"label":x["label"],"similarity":1} for x in examples() if x["fingerprint"]==fingerprint]
                review=photo_review(image,found,matches)
                if review:found["visual_review"]=review
                found.update(fingerprint=fingerprint,shape="unknown",reference_matches=matches,notes=["راجع نوع الأثاث وحدّد أبعاده الفعلية."])
                return self.reply({"analysis":found})
            body=json.loads(data)
            if path in ("/api/push/subscribe","/api/push/unsubscribe"):
                workshop_push.subscribe(DB,body,remove=path.endswith("/unsubscribe"));return self.reply({"ok":True})
            if path=="/api/catalog-jobs":
                return self.reply({"job":catalog_render.start(body["model"],body["request_id"],DATA,video=body.get("video",False))},code=202)
            if path.startswith("/api/catalog-jobs/") and path.endswith("/cancel"):
                return self.reply({"job":catalog_render.cancel(path.removeprefix("/api/catalog-jobs/").removesuffix("/cancel"),DATA)})
            if path=="/api/catalog-still":return self.reply(catalog_render.render(body, DATA),"image/png")
            if path=="/api/brief":return self.reply(interpret_brief(body["text"]))
            if path=="/api/hardware":return self.reply({"item":save_hardware(DB,OWNER,body)})
            if path=="/api/render":
                cad.validate(body);return self.reply(render_svg(body),"image/svg+xml")
            if path=="/api/learn":
                if body.get("approved") is not True:raise ValueError("اعتمد التصميم أولاً")
                cad.validate(body["model"]);id=uuid.uuid4().hex
                sql("INSERT INTO examples VALUES(?,?,?,?)",(id,str(body["label"])[:200],json.dumps(body["model"]),str(body.get("fingerprint",""))[:256]))
                return self.reply({"id":id})
            if path=="/api/jobs":
                return self.reply({"job":enqueue(body.get("model",body),job_id(body.get("request_id",uuid.uuid4().hex)))},code=202)
            if path.startswith("/api/jobs/") and path.endswith("/cancel"):
                return self.reply({"job":cancel_job(job_id(path.removeprefix("/api/jobs/").removesuffix("/cancel")))})
            if path.startswith("/api/jobs/") and path.endswith("/delete"):
                delete_job(job_id(path.removeprefix("/api/jobs/").removesuffix("/delete")))
                return self.reply({"deleted":True})
            if path=="/api/export":
                with tempfile.TemporaryDirectory() as d:
                    f=Path(d)/"result.zip";cad.export_bundle(body,f);return self.reply(f.read_bytes(),"application/zip")
            return self.reply({"error":"Unknown route"},code=404)
        except JobDeleteError as e:return self.reply({"error":str(e)},code=e.status)
        except glb_catalog.RenderError as e:return self.reply({"error":str(e)},code=e.status)
        except VisionError as e:return self.reply({"error":str(e),"code":e.code},code=e.status)
        except (ValueError,KeyError,IndexError,TypeError) as e:return self.reply({"error":str(e)[:300]},code=400)
        except Exception:return self.reply({"error":"تعذر إكمال العملية"},code=500)
    def list_directory(self,path):return self.send_error(404)
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8768);args=parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",args.port),Handler) as server:
        init();server.serve_forever()





