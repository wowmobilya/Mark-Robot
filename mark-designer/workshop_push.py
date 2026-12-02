"""Web Push for the local workshop. Only permit browser-vendor push endpoints."""
import base64,json,socket,ipaddress
from contextlib import closing
from pathlib import Path
from urllib.parse import urlparse
import sqlite3,threading
lock=threading.Lock()
PUSH_HOSTS=("fcm.googleapis.com","updates.push.services.mozilla.com","push.services.mozilla.com","push.apple.com","notify.windows.com","notify.microsoft.com")
def valid_endpoint(url):
    parsed=urlparse(url)
    host=(parsed.hostname or "").lower()
    return (parsed.scheme=="https" and not parsed.username and not parsed.password and parsed.port in (None,443)
        and any(host==domain or host.endswith("."+domain) for domain in PUSH_HOSTS))
def public_key(folder):
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    with lock:
        path=folder/"webpush-private.pem"
        if not path.exists():
            key=ec.generate_private_key(ec.SECP256R1())
            with path.open("xb") as f:
                f.write(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
        else:key=serialization.load_pem_private_key(path.read_bytes(),password=None)
    return base64.urlsafe_b64encode(key.public_key().public_bytes(serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint)).decode().rstrip("=")
def subscribe(db,body,remove=False):
    url=body.get("endpoint","")
    if len(url)>4000 or not valid_endpoint(url): raise ValueError("عنوان إشعار غير مدعوم")
    with closing(sqlite3.connect(db)) as c,c:
        c.execute("CREATE TABLE IF NOT EXISTS subscriptions(endpoint TEXT PRIMARY KEY, sub TEXT)")
        if remove:c.execute("DELETE FROM subscriptions WHERE endpoint=?",(url,));return
        keys=body.get("keys",{})
        for key,length in (("p256dh",65),("auth",16)):
            value=keys.get(key,"")
            if len(value)>256 or len(base64.urlsafe_b64decode(value+"==="))!=length:raise ValueError("مفتاح إشعار غير صالح")
        c.execute("INSERT OR REPLACE INTO subscriptions VALUES(?,?)",(url,json.dumps({"endpoint":url,"keys":keys})))
def notify(db,folder,job):
    from pywebpush import webpush, WebPushException
    with closing(sqlite3.connect(db)) as c:
        if not c.execute("SELECT 1 FROM sqlite_master WHERE name='subscriptions'").fetchone():return
        subscriptions=c.execute("SELECT sub FROM subscriptions").fetchall()
    for (data,) in subscriptions:
        sub=json.loads(data)
        try:
            webpush(subscription_info=sub,data=json.dumps({"type":"designer-complete","id":job}),vapid_private_key=str(folder/"webpush-private.pem"),
                vapid_claims={"sub":"mailto:info@wowfurniture.com.tr"},timeout=10,ttl=86400)
        except WebPushException as e:
            if e.response is not None and e.response.status_code in (404,410):subscribe(db,sub,remove=True)
