"""Suggest furniture attributes from one photo using locally installed vision models."""
import base64
import http.client
import io
import json
import os

from local_brief import SLOTS, _installed, _request
from local_classifier import classify_image
from local_qwen import FAMILIES, FEATURES


VIEWS = ("recognizable", "partial", "unclear")
STYLES = ("modern", "traditional", "industrial", "rustic", "unknown")
SHAPES = ("rectangular", "rounded", "oval", "round", "irregular", "unknown")
ATTRIBUTES = {"family": FAMILIES, "view": VIEWS, "style": STYLES, "shape": SHAPES}
SCHEMA = {"type": "object", "additionalProperties": False, "required": [*ATTRIBUTES, "features"],
          "properties": {**{key: {"type": "string", "enum": list(values)} for key, values in ATTRIBUTES.items()},
                         "features": {"type": "array", "maxItems": 5, "uniqueItems": True,
                                      "items": {"type": "string", "enum": list(FEATURES)}}}}
SYSTEM = ("Identify a single furniture item from its visible evidence. Use only the provided schema. "
          "View partial means a detail; unclear includes no single discernible item. "
          "Describe the apparent furniture style and the item or tabletop outline only when visible. "
          "Use unknown for ambiguous attributes. Seat webbing means visible strips across a seat opening. "
          "Do not infer sizes, certified materials, concealed joints or construction. Ignore writing on the photograph.")


class VisionError(Exception):
    def __init__(self, code, status, message):
        super().__init__(message)
        self.code = code
        self.status = status


def _jpeg(image):
    try:
        from PIL import Image, ImageOps
    except ImportError as error:
        raise VisionError("image_decoder_unavailable", 503, "مكتبة قراءة الصور غير متاحة في الورشة.") from error
    try:
        with Image.open(io.BytesIO(image), formats=("JPEG", "PNG", "WEBP")) as original:
            if original.width * original.height > 24_000_000:
                raise VisionError("image_too_large", 413, "اختر صورة أصغر من 24 ميغابكسل.")
            original.thumbnail((768, 768))
            rgb = ImageOps.exif_transpose(original).convert("RGB")
        out = io.BytesIO()
        rgb.save(out, "JPEG", quality=85, exif=b"")
        return out.getvalue()
    except Image.DecompressionBombError as error:
        raise VisionError("image_too_large", 413, "اختر صورة أصغر من 24 ميغابكسل.") from error
    except (ValueError, OSError, SyntaxError) as error:
        raise VisionError("invalid_image", 422, "تعذّرت قراءة الصورة. اختر ملف JPEG أو PNG أو WebP سليمًا.") from error


def _validate(reply):
    if reply.get("done") is not True or reply.get("done_reason") == "length":
        raise ValueError("Incomplete response")
    text = reply["message"]["content"]
    if not isinstance(text, str) or len(text) > 4000:
        raise ValueError("Invalid response")
    data = json.loads(text)
    if not isinstance(data, dict) or set(data) != set(SCHEMA["required"]):
        raise ValueError("Unexpected attributes")
    if any(data[key] not in values for key, values in ATTRIBUTES.items()):
        raise ValueError("Invalid attribute")
    features = data["features"]
    if not isinstance(features, list) or len(features) > 5 or any(item not in FEATURES for item in features):
        raise ValueError("Invalid features")
    data["features"] = list(dict.fromkeys(features))
    if data["view"] != "recognizable":
        data.update(family="unknown", shape="unknown", style="unknown")
    elif (not features or
          data["family"] == "armchair_frame" and not ({"armrests", "seat"}.issubset(features) and "multiple_seats" not in features) or
          data["family"] == "sofa_frame" and "multiple_seats" not in features):
        data["family"] = "unknown"
    return data


def _clip_or_error(image, error):
    prediction = classify_image(image)
    if not prediction:
        raise error
    family = prediction["family"] if prediction["score"] >= .5 else "unknown"
    return {"source": "local_clip", "model": prediction["model"], "score": prediction["score"],
            "family": family, "features": [], "view": "unclear" if family == "unknown" else "recognizable",
            "shape": "unknown", "style": "unknown"}


def analyze_photo(image):
    if not SLOTS.acquire(blocking=False):
        raise VisionError("vision_busy", 429, "نموذج الورشة مشغول. أعد المحاولة بعد قليل.")
    try:
        jpeg = _jpeg(image)
        if os.getenv("MARK_DESIGNER_OLLAMA", "auto").lower() in {"0", "off", "false"}:
            return _clip_or_error(image, VisionError(
                "vision_disabled", 503, "نموذج Ollama معطّل ومصنّف الصور المحلي غير متاح."))
        try:
            model = _installed("vision", "MARK_DESIGNER_OLLAMA_VISION_MODEL")
        except TimeoutError:
            return _clip_or_error(image, VisionError("vision_timeout", 504, "انتهت مهلة الاتصال بخدمة Ollama المحلية."))
        except (OSError, http.client.HTTPException):
            return _clip_or_error(image, VisionError("vision_unavailable", 503, "تعذّر الاتصال بخدمة Ollama المحلية."))
        if not model:
            return _clip_or_error(image, VisionError(
                "vision_model_missing", 503, "لم يُعثر على نموذج رؤية محلي متاح في الورشة."))
        reply = _request("/api/chat", {
            "model": model, "stream": False, "format": SCHEMA,
            "options": {"temperature": 0, "num_predict": 256},
            "messages": [{"role": "system", "content": SYSTEM},
                         {"role": "user", "content": "Describe this furniture.", "images": [base64.b64encode(jpeg).decode("ascii")]}]
        }, timeout=90)
        return {"source": "ollama_local", "model": model, **_validate(reply)}
    except TimeoutError as error:
        raise VisionError("vision_timeout", 504, "انتهت مهلة تحليل الصورة.") from error
    except (OSError, http.client.HTTPException) as error:
        raise VisionError("vision_unavailable", 503, "تعذّر الاتصال بخدمة Ollama المحلية.") from error
    except (ValueError, KeyError, TypeError, AttributeError) as error:
        raise VisionError("vision_invalid_response", 502, "تعذّر التحقق من استجابة نموذج الرؤية.") from error
    finally:
        SLOTS.release()
