"""Prepare the optional TripoSR worker from pinned public files; no image is sent."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.request
import zipfile

ROOT = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "MarkDesigner" / "TripoSR"
REV = "107cefdc244c39106fa830359024f6a2f1c78871"
MODEL = "https://huggingface.co/stabilityai/TripoSR/resolve/5b521936b01fbe1890f6f9baed0254ab6351c04a/"
WEIGHT_HASH = "429e2c6b22a0923967459de24d67f05962b235f79cde6b032aa7ed2ffcd970ee"


def ensure(name, url, digest):
    path = ROOT / name
    if not path.exists():
        part = path.with_name(name + ".download")
        with urllib.request.urlopen(url, timeout=120) as src, part.open("wb") as dest:
            shutil.copyfileobj(src, dest, length=1024 * 1024)
        with part.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                raise ValueError("Unexpected downloaded digest: " + name)
        part.replace(path)
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError("Unexpected digest: " + name)
    return path


def prepare(skip_weights=False):
    ROOT.mkdir(parents=True, exist_ok=True)
    archive = ensure("source.zip", "https://api.github.com/repos/VAST-AI-Research/TripoSR/zipball/" + REV,
                     "a3db2d0d01c543611395a290029de1984b1cc6694f75440617bb87a7da1395d8")
    ensure("config.yaml", MODEL + "config.yaml", "74ca708ce086bf68e97709ea6b3d91f14717921c04691e84043f0eb8fcc68e62")
    ensure("dino.json", "https://huggingface.co/facebook/dino-vitb16/resolve/main/config.json",
           "b87c0270b97db085fd82cf114a761fd0f62ae7914fbd407c752a2260646b689c")
    if not skip_weights:
        ensure("model.ckpt", MODEL + "model.ckpt", WEIGHT_HASH)
    src = ROOT / "source"
    with zipfile.ZipFile(archive) as zipped:
        for item in zipped.infolist():
            rel = Path(*Path(item.filename).parts[1:])
            if rel == Path("LICENSE") or (rel.parts and rel.parts[0] == "tsr" and rel.suffix == ".py"):
                target = src / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(zipped.read(item))
    def adapt(rel, old, new):
        target = src / rel
        body = target.read_text(encoding="utf-8")
        if body.count(old) != 1:
            raise ValueError("Unexpected upstream source: " + rel)
        target.write_text(body.replace(old, new), encoding="utf-8")
    # Mark uses the scanner's manually editable foreground mask. This keeps
    # background removal optional and prevents downloads in the worker.
    adapt("tsr/utils.py", "import rembg\n", "")
    adapt("tsr/utils.py", "        image = rembg.remove", "        import rembg\n        image = rembg.remove")
    adapt("tsr/models/tokenizers/image.py",
          'hf_hub_download(\n                    repo_id=self.cfg.pretrained_model_name_or_path,\n                    filename="config.json",\n                )',
          repr(str(ROOT / "dino.json")))
    adapt("tsr/models/isosurface.py", "from torchmcubes import marching_cubes", """from skimage.measure import marching_cubes as sk_marching_cubes

def marching_cubes(volume, level):
    verts, faces, _, _ = sk_marching_cubes(volume.detach().cpu().numpy(), level=level)
    # torchmcubes reports ZYX; the upstream caller flips them back to XYZ.
    return torch.from_numpy(verts[:, ::-1].copy()), torch.from_numpy(faces.copy()).long()
""")
    if not (ROOT / "deps" / "transformers-4.48.3.dist-info").is_dir():
        subprocess.run([sys.executable, "-m", "pip", "install", "--no-deps", "--target", str(ROOT / "deps"),
                        "transformers==4.48.3", "tokenizers==0.21.4", "huggingface-hub==0.29.3"], check=True)
    if not skip_weights:
        subprocess.run([sys.executable, "-I", "-c", "import torch; assert torch.cuda.is_available()"], check=True)
        (ROOT / "ready-v1").write_text(WEIGHT_HASH, encoding="ascii")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prepare-code-only", action="store_true")
    prepare(parser.parse_args().prepare_code_only)
