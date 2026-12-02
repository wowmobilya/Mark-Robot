"""Local zero-shot CLIP family suggestion. Geometry and calibration remain explicit."""
from functools import lru_cache
from threading import Lock
from io import BytesIO
from install_local_model import model_dir

PROMPTS = {
    "nested_tables":"a product photo of a set of nesting tables that slide inside each other",
    "coffee_table":"a product photo of a low coffee table in a living room",
    "side_table":"a product photo of a small wooden side table",
    "tv_console":"a product photo of a low TV stand or media console",
    "dresser":"a product photo of a wooden dresser with drawers",
    "wardrobe":"a product photo of a tall wardrobe or armoire",
    "bed":"a product photo of a bed frame and headboard",
    "nightstand":"a product photo of a bedside nightstand",
    "sofa_frame":"a product photo of a sofa or a couch",
    "armchair_frame":"a product photo of a lounge chair or an exposed upholstered chair frame",
    "table":"a product photo of a dining table",
    "cabinet":"a product photo of a cabinet with shelves",
    "unknown":"a photo of a scene or object unrelated to furniture",
}
# A workshop photo may show the frame before upholstery. Use both views for one category.
PROMPT_ROWS = [*PROMPTS.items(),("armchair_frame","a photo of an armchair with arms or its bare wooden frame with seat webbing")]
_lock=Lock()

@lru_cache(maxsize=1)
def _session():
    import onnxruntime as ort
    from tokenizers import Tokenizer
    import numpy as np
    folder=model_dir()
    tokenizer=Tokenizer.from_file(str(folder/"tokenizer.json"))
    items=tokenizer.encode_batch([text for _,text in PROMPT_ROWS])
    width=max(len(item.ids) for item in items)
    ids=np.array([item.ids+[49407]*(width-len(item.ids)) for item in items],dtype=np.int64)
    masks=np.array([[1]*len(item.ids)+[0]*(width-len(item.ids)) for item in items],dtype=np.int64)
    options=ort.SessionOptions();options.intra_op_num_threads=2
    session=ort.InferenceSession(str(folder/"model_quantized.onnx"),options,providers=["CPUExecutionProvider"])
    return session,ids,masks

def classify_image(image_bytes):
    if not (model_dir()/"model_quantized.onnx").is_file(): return None
    try:
        import numpy as np
        from PIL import Image,ImageOps
        with _lock:
            session,ids,masks=_session()
        with Image.open(BytesIO(image_bytes)) as im:
            if im.width*im.height>24000000: return None
            rgb=ImageOps.exif_transpose(im).convert("RGB")
            crop=ImageOps.fit(rgb,(224,224),method=Image.Resampling.BICUBIC)
            pix=np.asarray(crop,dtype=np.float32)/255
        pix=(pix-np.array([.48145466,.4578275,.40821073],dtype=np.float32))/np.array([.26862954,.26130258,.27577711],dtype=np.float32)
        inputs={"input_ids":ids,"attention_mask":masks,"pixel_values":pix.transpose(2,0,1)[None,...]}
        with _lock:
            logits=session.run(["logits_per_image"],{arg.name:inputs[arg.name] for arg in session.get_inputs()})[0][0]
        weights=np.exp(logits-logits.max())
        # Average within each category so a second view doesn't double its prior.
        grouped={family:float(np.mean([v for (key,_),v in zip(PROMPT_ROWS,weights) if key==family])) for family in PROMPTS}
        family=max(grouped,key=grouped.get);score=round(grouped[family]/sum(grouped.values()),4)
        return {"family":family if score>=.23 else "unknown","score":score,"source":"local_ai","model":"CLIP ViT-B/32"}
    except (ImportError,OSError,ValueError):
        return None
