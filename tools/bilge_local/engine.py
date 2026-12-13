"""Offline Bilge inference. Only load owner-provisioned local model snapshots."""

import json
import math
import os
import re
import threading
from importlib.util import find_spec
from pathlib import Path

# Set these before any optional Hugging Face import, including in the server.
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_DATASETS_OFFLINE="1",
                  HF_HUB_DISABLE_TELEMETRY="1", HF_HUB_DISABLE_IMPLICIT_TOKEN="1",
                  DO_NOT_TRACK="1", TOKENIZERS_PARALLELISM="false")

_DIRS = {"translation": "Bilge-gemma3-27b-translate", "search": "Bilge-embedding-1B"}
_COMMON = ("torch", "transformers", "safetensors", "psutil")
_DEPS = {"translation": _COMMON + ("accelerate",), "search": _COMMON + ("sentence_transformers",)}
_LANGS = {"tr": "Turkish", "en": "English"}
_GIB = 1024 ** 3
_MODULES = {"Transformer": "", "Pooling": "1_Pooling", "Normalize": "2_Normalize"}


def _read(path):
    if path.stat().st_size > 8 * 1024 ** 2:
        raise ValueError("invalid_config")
    return json.loads(path.read_text(encoding="utf-8"))


def _snapshot(path, task):
    """Check metadata and local shards without opening weights or importing torch."""
    for file in path.iterdir():
        if file.is_symlink() or getattr(file, "is_junction", lambda: False)():
            return False
        if file.suffix.lower() in {".bin", ".pt", ".pth", ".pkl", ".pickle", ".ckpt", ".py", ".pyc"}:
            return False
    for name in ("config.json", "tokenizer_config.json"):
        config = _read(path / name)
        if not isinstance(config, dict) or any(config.get(k) for k in ("auto_map", "custom_pipelines", "quantization_config")):
            return False
    if not (path / "tokenizer.json").is_file() or (path / "adapter_config.json").exists():
        return False
    # Sentence Transformers imports the classes in modules.json, so permit only
    # the standard local embedding modules and their fixed relative directories.
    if task == "search" and (path / "modules.json").exists():
        modules = _read(path / "modules.json")
        if not isinstance(modules, list) or not 2 <= len(modules) <= 3:
            return False
        for spec, name in zip(modules, _MODULES):
            if not isinstance(spec, dict) or spec.get("type") != "sentence_transformers.models." + name:
                return False
            if spec.get("path") != _MODULES[name]:
                return False
        pooling = path / "1_Pooling" / "config.json"
        if pooling.is_symlink() or not pooling.is_file():
            return False
    index = path / "model.safetensors.index.json"
    if not index.exists():
        return (path / "model.safetensors").is_file() and (path / "model.safetensors").stat().st_size > 0
    weights = _read(index)["weight_map"]
    if not isinstance(weights, dict) or not weights:
        return False
    return all(re.fullmatch(r"model-[0-9]+-of-[0-9]+\.safetensors", shard)
               and (path / shard).is_file() and (path / shard).stat().st_size > 0
               for shard in set(weights.values()))


def _text(value, limit):
    if not isinstance(value, str) or not value.strip() or len(value) > limit or "\x00" in value:
        raise ValueError("invalid_request")
    return value


def _translation_options(torch):
    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported(including_emulation=False):
        raise RuntimeError("translation_memory")
    free, _ = torch.cuda.mem_get_info(0)
    options = {"device_map": {"": 0}, "torch_dtype": torch.bfloat16, "low_cpu_mem_usage": True}
    if free < 64 * _GIB:
        if free < 21 * _GIB or not find_spec("bitsandbytes"):
            raise RuntimeError("translation_memory")
        from transformers import BitsAndBytesConfig
        options["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=torch.bfloat16)
    return options


class Engine:
    def __init__(self, model_root: Path):
        candidate = Path(model_root).expanduser()
        # Path normalizes the second slash in a URL on both Windows and POSIX.
        if re.match(r"^(?:[a-zA-Z][\w+.-]+:/|//)", candidate.as_posix()):
            raise ValueError("local_model_root_required")
        self._root = candidate.resolve()
        self._models = {}
        self._lock = threading.Lock()

    def _available(self, task):
        try:
            path = self._root / _DIRS[task]
            return bool(not path.is_symlink() and not getattr(path, "is_junction", lambda: False)()
                        and path.is_dir() and path.resolve() == path and _snapshot(path, task)
                        and all(find_spec(dep) for dep in _DEPS[task]))
        except (OSError, ValueError, TypeError, KeyError, ImportError, RuntimeError):
            return False

    def status(self) -> dict:
        return {task: self._available(task) for task in _DIRS}

    def _load(self, task):
        if task in self._models:
            return self._models[task]
        if not self._available(task):
            raise RuntimeError(task + "_unavailable")
        import psutil
        if psutil.virtual_memory().available < 8 * _GIB:
            raise RuntimeError(task + "_memory")
        import torch
        path = str(self._root / _DIRS[task])
        local = {"local_files_only": True, "trust_remote_code": False}
        if task == "search":
            from sentence_transformers import SentenceTransformer
            model = SentenceTransformer(path, device="cpu", backend="torch",
                                        model_kwargs={"use_safetensors": True}, **local)
            model.max_seq_length = min(512, model.max_seq_length)
            loaded = model.eval()
        else:
            options = _translation_options(torch)
            from transformers import AutoTokenizer, AutoModelForCausalLM, AutoModelForImageTextToText
            kind = _read(Path(path) / "config.json").get("model_type")
            loader = AutoModelForImageTextToText if kind == "gemma3" else AutoModelForCausalLM
            tokenizer = AutoTokenizer.from_pretrained(path, use_fast=True, **local)
            model = loader.from_pretrained(path, use_safetensors=True, **local, **options)
            loaded = tokenizer, model.eval()
        self._models[task] = loaded
        return loaded

    def _translate(self, text, language):
        tokenizer, model = self._load("translation")
        messages = [{"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": f"Translate the following segment into {language}, without additional explanation.\n\n{text}"}]
        batch = tokenizer.apply_chat_template(messages, tokenize=True, add_generation_prompt=True,
                                              return_tensors="pt", return_dict=True)
        length = batch["input_ids"].shape[-1]
        if length > 2048:
            raise ValueError("input_too_long")
        import torch
        with torch.inference_mode():
            result = model.generate(**batch.to("cuda:0"), do_sample=False, num_beams=1, max_new_tokens=2048)
        tokens = result[0][length:]
        eos = model.generation_config.eos_token_id
        if len(tokens) == 2048 and int(tokens[-1]) not in (eos if isinstance(eos, list) else [eos]):
            raise RuntimeError("translation_incomplete")
        answer = tokenizer.decode(tokens, skip_special_tokens=True).strip()
        if not answer:
            raise RuntimeError("inference_failed")
        return {"text": answer}

    def _rank(self, query, items):
        encoder = self._load("search")
        opts = dict(normalize_embeddings=True, show_progress_bar=False, batch_size=2)
        vector = encoder.encode_query(query, **opts)
        documents = encoder.encode_document(items, **opts)
        scores = [math.fsum(float(a) * float(b) for a, b in zip(vector, doc, strict=True))
                  for doc in documents]
        if len(scores) != len(items) or not all(map(math.isfinite, scores)):
            raise RuntimeError("inference_failed")
        return {"order": sorted(range(len(items)), key=scores.__getitem__, reverse=True)}

    def run(self, req: dict) -> dict:
        if not isinstance(req, dict):
            raise ValueError("invalid_request")
        op = req.get("op")
        if op == "translate" and req.get("target") in ("tr", "en"):
            text = _text(req.get("text"), 4096)
            language = _LANGS[req["target"]]
        elif op == "rank":
            query = _text(req.get("query"), 512)
            items = req.get("items")
            if not isinstance(items, list) or not 1 <= len(items) <= 64:
                raise ValueError("invalid_request")
            items = [_text(item, 1024) for item in items]
        else:
            raise ValueError("invalid_request")
        # A single in-flight inference avoids duplicate model loads and GPU spikes.
        with self._lock:
            try:
                return self._translate(text, language) if op == "translate" else self._rank(query, items)
            except (ValueError, RuntimeError) as exc:
                if str(exc) in {"translation_unavailable", "search_unavailable", "translation_memory",
                                "search_memory", "input_too_long", "translation_incomplete"}:
                    raise
                raise RuntimeError("inference_failed") from None
            except Exception:
                raise RuntimeError("inference_failed") from None
