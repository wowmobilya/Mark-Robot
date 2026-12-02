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
import cad_references
import shutil
import workshop_push
import logging
import argparse,json,os,sqlite3,tempfile,uuid,time
from engine import export as cad
from engine.ocp_writer import step as verified_step
from design_tools import render_svg
from local_brief import interpret_brief
from hardware import list_hardware,save_hardware
from local_classifier import classify_image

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
def init():
    DATA.mkdir(parents=True,exist_ok=True)
    sql("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,name TEXT,status TEXT,model TEXT,created_at TEXT,error TEXT)")
    sql("CREATE TABLE IF NOT EXISTS examples(id TEXT PRIMARY KEY,label TEXT,model TEXT,fingerprint TEXT)")
    sql("CREATE TABLE IF NOT EXISTS completed_timings(job TEXT PRIMARY KEY,seconds REAL,parts INTEGER)")
    for j in sql("SELECT id FROM jobs WHERE status IN ('queued','running')",rows=True): POOL.submit(run,j['id'])
def run(id):
    try:
        sql("UPDATE jobs SET status='running' WHERE id=?",(id,))
        spec=json.loads(sql("SELECT model FROM jobs WHERE id=?",(id,),True)[0]["model"])
        started=time.monotonic()
        cad.export_bundle(spec,DATA/(id+".zip"))
        sql("INSERT OR REPLACE INTO completed_timings VALUES(?,?,?)",(id,time.monotonic()-started,len(spec["parts"])))
        sql("UPDATE jobs SET status='succeeded' WHERE id=?",(id,))
        NOTIFICATIONS.submit(send_finished,id)
    except Exception as e:sql("UPDATE jobs SET status='failed',error=? WHERE id=?",(str(e)[:300],id))
def jobs(where="",params=()):
    output=sql("SELECT id,name,status,created_at,error FROM jobs "+where+" ORDER BY rowid DESC LIMIT 100",params,True)
    for j in output:
        j["progress"]=100 if j["status"]=="succeeded" else None
        if j["status"] in ("queued","running"):
            timings=sql("SELECT seconds,parts FROM completed_timings ORDER BY rowid DESC LIMIT 12",rows=True)
            if timings:
                model=json.loads(sql("SELECT model FROM jobs WHERE id=?",(j["id"],),True)[0]["model"])
                j["eta_seconds"]=max(1,round(len(model["parts"])*sum(x["seconds"] for x in timings)/sum(x["parts"] for x in timings)))
    return output
def examples():
    rows=sql("SELECT * FROM examples ORDER BY rowid DESC LIMIT 100",rows=True)
    for row in rows:row["model"]=json.loads(row["model"])
    return rows
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,fmt,*args):
        logging.info(fmt,*args)
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(APP/"web"),**kwargs)
    def reply(self,value,mime="application/json",code=200):
        data=value if isinstance(value,bytes) else json.dumps(value,ensure_ascii=False).encode()
        self.send_response(code);self.send_header("Content-Type",mime);self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
    def allowed(self):
        hosts={f"127.0.0.1:{self.server.server_port}",f"localhost:{self.server.server_port}"}
        return self.headers.get("Host") in hosts and (not self.headers.get("Origin") or self.headers.get("Origin") in {"http://"+x for x in hosts})
    def do_GET(self):
        if not self.allowed():return self.reply({"error":"Invalid host"},code=403)
        path=urlsplit(self.path).path
        if not path.startswith("/api/"):return super().do_GET()
        parts=path.strip("/").split("/")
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
        if parts==["api","catalog-renderer"]:return self.reply({"available":bool(catalog_render.executable())})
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
            n=int(self.headers.get("Content-Length","0"))
            if not 0<n<=20*1024*1024:return self.reply({"error":"Request size"},code=413)
            data=self.rfile.read(n);path=urlsplit(self.path).path
            if path=="/api/analyze":
                header=self.headers.get("Content-Type","")
                msg=BytesParser(policy=default).parsebytes(("Content-Type: "+header+"\r\n\r\n").encode()+data)
                image=next((p.get_payload(decode=True) for p in msg.iter_parts() if p.get_filename()),None)
                if not image:raise ValueError("أرفق صورة")
                found=classify_image(image) or {"family":"unknown","source":"manual"}
                fingerprint=sha256(image).hexdigest()
                matches=[{"id":x["id"],"label":x["label"],"similarity":1} for x in examples() if x["fingerprint"]==fingerprint]
                found.update(fingerprint=fingerprint,shape="unknown",reference_matches=matches,notes=["راجع نوع الأثاث وحدّد أبعاده الفعلية."])
                return self.reply({"analysis":found})
            body=json.loads(data)
            if path in ("/api/push/subscribe","/api/push/unsubscribe"):
                workshop_push.subscribe(DB,body,remove=path.endswith("/unsubscribe"));return self.reply({"ok":True})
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
                spec=body.get("model",body);cad.validate(spec);id=uuid.uuid4().hex
                sql("INSERT INTO jobs VALUES(?,?,?,?,?,?)",(id,spec["name"],"queued",json.dumps(spec),datetime.now(timezone.utc).isoformat(),""))
                POOL.submit(run,id);return self.reply({"job":jobs("WHERE id=?",(id,))[0]},code=202)
            if path=="/api/export":
                with tempfile.TemporaryDirectory() as d:
                    f=Path(d)/"result.zip";cad.export_bundle(body,f);return self.reply(f.read_bytes(),"application/zip")
            return self.reply({"error":"Unknown route"},code=404)
        except (ValueError,KeyError,IndexError,TypeError) as e:return self.reply({"error":str(e)[:300]},code=400)
        except Exception:return self.reply({"error":"تعذر إكمال العملية"},code=500)
    def list_directory(self,path):return self.send_error(404)
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8768);args=parser.parse_args()
    init();ThreadingHTTPServer(("127.0.0.1",args.port),Handler).serve_forever()





