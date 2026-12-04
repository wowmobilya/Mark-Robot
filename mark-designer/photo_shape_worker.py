"""Offline TripoSR geometry worker. Arguments and input are supplied by the workshop."""
import argparse
import os
from pathlib import Path
import sys


def generate(root, filename, output, width_m):
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
    sys.path[:0] = [str(root / "deps"), str(root / "source")]
    import numpy as np
    import torch
    from omegaconf import OmegaConf
    from PIL import Image
    from tsr.system import TSR

    if not torch.cuda.is_available():
        raise RuntimeError("A CUDA-capable local GPU is required")
    cfg = OmegaConf.load(root / "config.yaml")
    OmegaConf.resolve(cfg)
    model = TSR(cfg)
    model.load_state_dict(torch.load(root / "model.ckpt", map_location="cpu", weights_only=True, mmap=True))
    model.eval().to("cuda")
    model.renderer.set_chunk_size(32768)
    with Image.open(filename) as source:
        rgba = source.convert("RGBA")
        box = rgba.getchannel("A").getbbox()
        if not box:
            raise ValueError("Empty cutout")
        rgba = rgba.crop(box)
        rgba.thumbnail((436, 436), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (512, 512), (127, 127, 127))
        canvas.paste(rgba, ((512-rgba.width)//2, (512-rgba.height)//2), rgba)
    with torch.inference_mode():
        latent = model([canvas], "cuda")
        mesh = model.extract_mesh(latent, has_vertex_color=True, resolution=192)[0]
    if mesh.is_empty or len(mesh.faces) < 40 or len(mesh.faces) > 400000:
        raise ValueError("No usable surface")
    vertices = np.asarray(mesh.vertices)
    if not np.isfinite(vertices).all():
        raise ValueError("Invalid surface")
    # The learned model uses Z up. Align the long horizontal axis with X and
    # scale from the operator's measured width before exporting glTF Y up.
    xy = vertices[:, :2] - np.mean(vertices[:, :2], axis=0)
    _, basis = np.linalg.eigh(np.cov(xy.T))
    along = basis[:, -1]
    if along[0] < 0:
        along = -along
    across = np.array([-along[1], along[0]])
    x, depth = xy @ along, xy @ across
    span = np.ptp(x)
    if span < 1e-5:
        raise ValueError("Invalid width")
    mesh.vertices = np.column_stack((
        x-(x.max()+x.min())/2, vertices[:, 2]-vertices[:, 2].min(), -depth+(depth.max()+depth.min())/2
    )) * (width_m / span)
    if mesh.is_watertight and mesh.volume < 0:
        mesh.invert()
    mesh.metadata.update(source="TripoSR image estimate", measured_width_m=width_m)
    mesh.export(output, file_type="glb")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", type=Path)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("width_m", type=float)
    args = parser.parse_args()
    if not .01 <= args.width_m <= 15:
        raise ValueError("Width out of range")
    generate(args.runtime, args.input, args.output, args.width_m)
