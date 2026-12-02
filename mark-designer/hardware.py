"""Account-scoped, revisioned catalogue of workshop-approved hardware measurements."""
import json
import math
import sqlite3
from pathlib import Path
from uuid import uuid4

def connect(dbpath):
    conn = sqlite3.connect(str(dbpath), timeout=8)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS designer_hardware (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, label TEXT NOT NULL,
        manufacturer TEXT NOT NULL, reference TEXT NOT NULL, kind TEXT NOT NULL,
        measurements TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    return conn

def as_item(row):
    return {k:row[k] for k in ("id","label","manufacturer","reference","kind","created_at")} | {
        "measurements_mm":json.loads(row["measurements"]), "approved":True}

def list_hardware(dbpath,owner):
    conn=connect(dbpath)
    try:
        own = [as_item(row) for row in conn.execute("SELECT * FROM designer_hardware WHERE owner=? ORDER BY rowid DESC",(owner,))]
        return own + manufacturer_catalogue()
    finally:
        conn.close()

def manufacturer_catalogue():
    """Product reference data is shared. A catalogue lookup never approves a toolpath."""
    path = Path(__file__).with_name("web") / "technical-hardware.json"
    with path.open(encoding="utf-8") as file:
        return json.load(file)["items"]

def save_hardware(dbpath,owner,body):
    if not owner or body.get("approved") is not True:
        raise ValueError("اعتمد القياسات قبل حفظ الملزمة")
    fields={}
    for key in ("label","kind","manufacturer","reference"):
        value=body.get(key,"")
        if not isinstance(value,str) or len(value)>500: raise ValueError("بيانات المرجع غير صالحة")
        fields[key]=value.strip()
    if not all(fields[k] for k in ("label","kind","reference")):
        raise ValueError("أدخل اسم الملزمة ونوعها ومصدر اعتماد القياسات")
    dims=body.get("measurements_mm")
    if not isinstance(dims,dict) or not 1<=len(dims)<=60: raise ValueError("سجّل القياسات بالملّيمتر")
    for k,v in dims.items():
        if (not isinstance(k,str) or not 1<=len(k.strip())<=100 or isinstance(v,bool)
            or not isinstance(v,(int,float)) or not math.isfinite(v) or not 0<v<=10000):
            raise ValueError("كل قياس يحتاج اسماً وقيمة موجبة بالملّيمتر")
    item_id=str(uuid4()); conn=connect(dbpath)
    try:
        with conn:
            conn.execute("INSERT INTO designer_hardware(id,owner,label,manufacturer,reference,kind,measurements) VALUES(?,?,?,?,?,?,?)",
                (item_id,owner,fields["label"],fields["manufacturer"],fields["reference"],fields["kind"],json.dumps(dims,ensure_ascii=False)))
            return as_item(conn.execute("SELECT * FROM designer_hardware WHERE id=?",(item_id,)).fetchone())
    finally:
        conn.close()
