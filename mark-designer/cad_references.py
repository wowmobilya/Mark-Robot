"""Serve the workshop's user-selected original CAD files on its loopback service."""
import json,re
from pathlib import Path
def catalog(data_dir):
    path=data_dir/"cad-references.json"
    if not path.is_file():return []
    rows=json.loads(path.read_text("utf-8-sig"));items=[]
    for row in rows:
        file=Path(row["path"])
        if file.suffix.lower() not in (".step",".stp") or not file.is_file():continue
        if not re.fullmatch("[A-Za-z0-9_-]{1,64}",row["id"]):continue
        items.append(dict(id=row["id"],label=row["label"],filename=file.name,
                          bytes=file.stat().st_size,detail=row.get("detail",""),file=file))
    return items
