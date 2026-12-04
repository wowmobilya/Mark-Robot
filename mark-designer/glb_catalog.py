"""Private, bounded GLB-to-JPEG render for the local Designer workshop."""
import base64
import io
import json
import math
from pathlib import Path
import struct
import subprocess
import tempfile
import time

from catalog_render import external_render_slot

LIMIT = 64 * 1024 * 1024
DECODED_LIMIT = 192 * 1024 * 1024
TIMEOUT = 150
_driver = Path(__file__).resolve().parent / "engine" / "blender_glb_catalog.py"
_components = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}
_sizes = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
_extensions = {"KHR_materials_unlit", "KHR_texture_transform", "KHR_mesh_quantization",
               "KHR_materials_clearcoat", "KHR_materials_sheen", "KHR_materials_specular",
               "KHR_materials_ior", "KHR_materials_transmission", "KHR_materials_volume",
               "KHR_materials_emissive_strength", "KHR_materials_iridescence",
               "KHR_materials_anisotropy", "KHR_materials_variants", "EXT_texture_webp",
               "KHR_materials_dispersion", "KHR_lights_punctual"}
_mimes = {"image/png", "image/jpeg", "image/webp"}


class RenderError(Exception):
    def __init__(self, text, status=422):
        super().__init__(text)
        self.status = status


def require(condition, text="تعذّرت قراءة بنية مجسّم GLB."):
    if not condition:
        raise RenderError(text)


def count(value, maximum):
    require(type(value) is int and 0 <= value <= maximum)
    return value


def embedded(uri, mimes):
    require(isinstance(uri, str) and uri.startswith("data:"), "ضمّن الخامات والملفات داخل GLB قبل التصيير.")
    header, separator, payload = uri.partition(",")
    require(separator and header[5:] in {mime + ";base64" for mime in mimes})
    try:
        return base64.b64decode(payload, validate=True)
    except ValueError as error:
        raise RenderError("تعذّرت قراءة المورد المضمّن.") from error


def image_area(payload):
    # Read metadata without allocating image planes. The workshop already uses Pillow for photos.
    try:
        from PIL import Image
    except ImportError as error:
        raise RenderError("مكتبة صور الورشة غير متاحة لتصيير الخامات.", 503) from error
    try:
        with Image.open(io.BytesIO(payload)) as image:
            require(image.format in {"PNG", "JPEG", "WEBP"} and getattr(image, "n_frames", 1) == 1)
            area = image.width * image.height
            require(0 < area <= 16777216, "خفّض دقة صور الخامات ثم أعد التصدير.")
            return area
    except (OSError, Image.DecompressionBombError) as error:
        raise RenderError("تعذّرت قراءة صورة الخامة.") from error


def clean_tree(obj, depth=0):
    require(depth <= 64)
    if isinstance(obj, list):
        for value in obj:
            clean_tree(value, depth + 1)
    elif isinstance(obj, dict):
        obj.pop("extras", None)
        if "extensions" in obj:
            require(isinstance(obj["extensions"], dict) and set(obj["extensions"]) <= _extensions,
                    "يستخدم الملف امتدادًا غير مدعوم في تصيير الورشة. صدّر نسخة GLB بخامات PNG أو JPEG وهندسة غير مضغوطة.")
        if "uri" in obj:
            require(isinstance(obj["uri"], str) and obj["uri"].startswith("data:"), "ضمّن الخامات داخل GLB.")
        if "name" in obj and isinstance(obj["name"], str):
            obj["name"] = "".join(c if c.isalnum() or c in " -_." else "_" for c in obj["name"][:128]).strip(". ")
        for value in obj.values():
            clean_tree(value, depth + 1)
    elif isinstance(obj, float):
        require(math.isfinite(obj))


def array(model, key):
    value = model.get(key, [])
    require(isinstance(value, list) and len(value) <= 30000)
    return value


def validate(raw):
    require(20 <= len(raw) <= LIMIT)
    magic, version, length, json_size, kind = struct.unpack_from("<4sIIII", raw)
    require(magic == b"glTF" and version == 2 and length == len(raw) and kind == 0x4e4f534a)
    require(0 < json_size <= 8 * 1024 * 1024 and json_size % 4 == 0 and 20 + json_size <= length)
    model = json.loads(raw[20:20+json_size])
    require(isinstance(model, dict) and model.get("asset", {}).get("version") == "2.0")
    clean_tree(model)
    for key in ("extensionsUsed", "extensionsRequired"):
        require(set(array(model, key)) <= _extensions, "صدّر نسخة بهندسة غير مضغوطة وصور PNG أو JPEG أو WebP لتصيير الورشة.")
    offset = 20 + json_size
    binary = memoryview(raw)[length:]
    if offset < length:
        require(offset + 8 <= length)
        size, kind = struct.unpack_from("<II", raw, offset)
        require(kind == 0x004e4942 and size % 4 == 0 and offset + 8 + size == length)
        binary = memoryview(raw)[offset+8:]
    buffers = []
    for i, row in enumerate(array(model, "buffers")):
        if "uri" in row:
            data = embedded(row["uri"], {"application/octet-stream", "application/gltf-buffer"})
        else:
            require(i == 0)
            data = binary
        size = count(row["byteLength"], len(data))
        buffers.append(memoryview(data)[:size])
    views = []
    total_views = 0
    for row in array(model, "bufferViews"):
        src = buffers[count(row["buffer"], len(buffers)-1)]
        start = count(row.get("byteOffset", 0), len(src))
        size = count(row["byteLength"], len(src)-start)
        stride = count(row.get("byteStride", 0), 252)
        total_views += size
        require(total_views <= DECODED_LIMIT)
        views.append((src[start:start+size], stride))
    accessors = array(model, "accessors")
    decoded = 0
    for item in accessors:
        n = count(item["count"], 12000000)
        width = _components[item["type"]] * _sizes[item["componentType"]]
        decoded += n * width
        require(0 < n and decoded <= DECODED_LIMIT, "تفاصيل المجسّم تتجاوز حدود التصيير.")
        if "bufferView" in item:
            data, stride = views[count(item["bufferView"],len(views)-1)]
            start = count(item.get("byteOffset",0),len(data))
            require(start + (n-1)*(stride or width) + width <= len(data))
        if "sparse" in item:
            sparse = item["sparse"]
            k = count(sparse["count"], n)
            for key, step in (("indices", _sizes[sparse["indices"]["componentType"]]), ("values", width)):
                value = sparse[key]
                data = views[count(value["bufferView"],len(views)-1)][0]
                require(count(value.get("byteOffset",0),len(data)) + k*step <= len(data))
    textures = array(model, "images")
    require(len(textures)<=128)
    pixels = 0
    for image in textures:
        if "uri" in image:
            data = embedded(image["uri"], _mimes)
        else:
            require(image.get("mimeType") in _mimes)
            data = views[count(image["bufferView"],len(views)-1)][0]
        pixels += image_area(data)
        require(pixels <= 50331648, "خفّض مجموع دقة صور الخامات.")
    nodes, meshes = array(model,"nodes"), array(model,"meshes")
    require(meshes and nodes and len(nodes)<=4096)
    parent, vertices = {}, 0
    for index, node in enumerate(nodes):
        for child in node.get("children", []):
            require(count(child,len(nodes)-1) not in parent)
            parent[child] = index
        if "mesh" in node:
            mesh = meshes[count(node["mesh"],len(meshes)-1)]
            for prim in mesh["primitives"]:
                position = count(prim["attributes"]["POSITION"],len(accessors)-1)
                vertices += accessors[count(prim.get("indices",position),len(accessors)-1)]["count"]
                require(vertices <= 12000000)
    for index in parent:
        depth = 0
        while index in parent:
            depth += 1
            require(depth <= 128)
            index = parent[index]
    # Rebuild from validated/sanitized metadata, preserving original texture and geometry bytes.
    manifest = json.dumps(model,separators=(",",":"),ensure_ascii=True,allow_nan=False).encode()
    manifest += b" " * (-len(manifest)%4)
    size = 20 + len(manifest) + (8 + len(binary) if len(binary) else 0)
    return (struct.pack("<4sIIII",b"glTF",2,size,len(manifest),0x4e4f534a) + manifest +
            (struct.pack("<II",len(binary),0x004e4942)+binary if len(binary) else b""))


def render(stream, length, binary):
    if not binary:
        raise RenderError("محرك Blender غير متاح في الورشة.",503)
    if not 20 <= length <= LIMIT:
        raise RenderError("اختر ملف GLB بحجم يصل إلى 64 ميغابايت.",413)
    with external_render_slot() as available:
        if not available:
            raise RenderError("الورشة تصيّر نموذجًا آخر. انتظر اكتماله.",429)
        raw = bytearray()
        deadline = time.monotonic()+30
        while len(raw)<length:
            if time.monotonic()>deadline:
                raise RenderError("انتهت مهلة استلام الملف.",408)
            chunk=stream.read1(min(256*1024,length-len(raw)))
            require(chunk)
            raw.extend(chunk)
        try:
            model = validate(raw)
        except (ValueError,KeyError,TypeError,IndexError,AttributeError,RecursionError,struct.error) as error:
            raise RenderError("تعذّرت قراءة ملف GLB.") from error
        del raw
        with tempfile.TemporaryDirectory(prefix="mark-glb-") as temp:
            root = Path(temp)
            source, output = root/"input.glb",root/"catalog.jpg"
            source.write_bytes(model)
            del model
            try:
                result = subprocess.run([str(binary),"-b","--factory-startup","--disable-autoexec","-noaudio","-t","4","--python-exit-code","1",
                                         "--python",str(_driver),"--",str(source),str(output)],cwd=root,stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=TIMEOUT,check=False)
            except subprocess.TimeoutExpired as error:
                raise RenderError("انتهت مهلة التصيير. خفّض تفاصيل النموذج وحاول مجددًا.",504) from error
            if result.returncode or not output.is_file() or not 0 < output.stat().st_size <= 8*1024*1024:
                raise RenderError("تعذّر تصيير المجسّم داخل Blender. راجع الهندسة والخامات.")
            return output.read_bytes()
