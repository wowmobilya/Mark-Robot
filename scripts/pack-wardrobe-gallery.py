"""Prepare responsive WebP gallery assets from finished Cycles renders."""

import argparse
from pathlib import Path
from shutil import copyfile

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("renders", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--replace-from", type=Path)
    args = parser.parse_args()
    renders = {file.name: file for file in args.renders.glob("gallery-*.webp")}
    if args.replace_from:
        overrides = {file.name: file for file in args.replace_from.glob("gallery-*.webp")}
        if not overrides or not overrides.keys() <= renders.keys():
            raise ValueError("Replacement render names must match the main collection")
        renders.update(overrides)
    if not renders:
        raise ValueError("No finished studio renders were found")

    hd = args.output / "hd"
    hd.mkdir(parents=True, exist_ok=True)
    for name, file in sorted(renders.items()):
        with Image.open(file) as image:
            if image.format != "WEBP" or image.size != (1600, 1120):
                raise ValueError(f"Render has unexpected format or resolution: {file}")
            thumb = image.convert("RGB").resize((800, 560), Image.Resampling.LANCZOS)
            thumb.save(args.output / name, "WEBP", quality=89, method=6)
        copyfile(file, hd / name)
    print(f"Packaged {len(renders)} renders at 800 and 1600 pixels.")


if __name__ == "__main__":
    main()
