import base64
import io
import json
from pathlib import Path
import struct
import sys
import unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import glb_catalog as catalog

def fixture(*,change=None):
    vertices=struct.pack("<9f",0,0,0,1,0,0,0,1,0)
    model={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0]}],
           "nodes":[{"mesh":0,"name":"local/item"}],"meshes":[{"primitives":[{"attributes":{"POSITION":0}}]}],
           "accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3","min":[0,0,0],"max":[1,1,0]}],
           "bufferViews":[{"buffer":0,"byteLength":len(vertices)}],"buffers":[{"byteLength":len(vertices)}]}
    if change:change(model)
    b=json.dumps(model,separators=(",",":")).encode(); b+=b" "*(-len(b)%4)
    return struct.pack("<4sIIII",b"glTF",2,28+len(b)+len(vertices),len(b),0x4e4f534a)+b+struct.pack("<II",len(vertices),0x004e4942)+vertices

class TestGLBCatalog(unittest.TestCase):
    def test_valid_geometry_preserved_and_names_sanitized(self):
        plain=fixture()
        result=catalog.validate(plain)
        self.assertEqual(plain[-36:],result[-36:])
        self.assertIn(b"local_item",result)

    def test_file_size_and_uri_checked_before_launch(self):
        with patch.object(catalog.subprocess,"run") as run:
            with self.assertRaises(catalog.RenderError):catalog.render(io.BytesIO(),catalog.LIMIT+1,"blender")
            for changer in (lambda m:m["buffers"][0].update(uri="https://example.invalid/texture.bin"),
                            lambda m:m.update(images=[{"uri":"file:///private.png"}]),
                            lambda m:m["accessors"][0].update(count=99999999),
                            lambda m:m["bufferViews"][0].update(byteOffset=80),
                            lambda m:m["nodes"][0].update(children=[0])):
                raw=fixture(change=changer)
                with self.assertRaises(catalog.RenderError):catalog.render(io.BytesIO(raw),len(raw),"blender")
            run.assert_not_called()

    def test_timeout_cleans_temp_job(self):
        import subprocess
        dirs=[]
        def slow(*args,cwd,**kwargs):
            dirs.append(Path(cwd))
            raise subprocess.TimeoutExpired("blender",150)
        raw=fixture()
        with patch.object(catalog.subprocess,"run",side_effect=slow):
            with self.assertRaises(catalog.RenderError) as raised:catalog.render(io.BytesIO(raw),len(raw),"blender")
        self.assertEqual(raised.exception.status,504)
        self.assertFalse(dirs[0].exists())

    def test_existing_catalog_slot_blocks_new_render_then_releases(self):
        from catalog_render import external_render_slot
        raw=fixture()
        with external_render_slot() as reserved:
            self.assertTrue(reserved)
            with self.assertRaises(catalog.RenderError) as error:catalog.render(io.BytesIO(raw),len(raw),"blender")
            self.assertEqual(error.exception.status,429)
        with external_render_slot() as available:self.assertTrue(available)

    def test_texture_stays_embedded(self):
        try:from PIL import Image
        except ImportError:self.skipTest("Pillow is required for textured GLBs")
        pixels=io.BytesIO()
        Image.new("RGB",(4,4),(170,60,40)).save(pixels,format="PNG")
        uri="data:image/png;base64,"+base64.b64encode(pixels.getvalue()).decode()
        raw=fixture(change=lambda m:m.update(images=[{"uri":uri}]))
        self.assertIn(uri.encode(),catalog.validate(raw))

if __name__=="__main__":unittest.main()
