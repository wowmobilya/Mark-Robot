"""Install pinned, optional local CLIP model weights for furniture image suggestions."""
import os
import hashlib
from pathlib import Path
import tempfile
from urllib.request import urlopen
from shutil import copyfileobj
REVISION="6b7c523703ae26e39be4b03774966f8571c7f523"
def model_dir():
    return Path(os.environ.get("MARK_DESIGNER_CLIP_DIR",Path.home()/".mark-designer"/"clip"/REVISION))
def install():
    dest=model_dir();dest.mkdir(parents=True,exist_ok=True)
    for name in ("tokenizer.json","onnx/model_quantized.onnx"):
        target=dest/Path(name).name
        if target.exists(): continue
        with tempfile.NamedTemporaryFile(dir=dest,delete=False) as f:
            tmp=Path(f.name)
            try:
                with urlopen(f"https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/{REVISION}/{name}?download=true",timeout=120) as src:
                    copyfileobj(src,f)
            except Exception:
                f.close();tmp.unlink(missing_ok=True);raise
        if name.endswith(".onnx"):
            with tmp.open("rb") as stream:
                digest=hashlib.file_digest(stream,"sha256").hexdigest()
            if digest!="0898a3facfdb27f0a041e57649b4989cfd094e4a0040d6ae75ed69917dfc7328":
                tmp.unlink(missing_ok=True)
                raise ValueError("CLIP model checksum mismatch")
        os.replace(tmp,target)
    print(dest)
if __name__=="__main__": install()

