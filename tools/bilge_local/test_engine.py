"""Offline contract tests. No third-party libraries, network, or model weights."""

import json
import os
import sys
import tempfile
import unittest
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace as NS
from unittest.mock import Mock, patch

if __package__:
    from . import engine
else:
    import engine


class Batch(dict):
    def to(self, device):
        assert device == "cuda:0"
        return self


class EngineTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.local = engine.Engine(self.root)
        self.task = {"op": "translate", "target": "tr", "text": "A table"}
        self.rank = {"op": "rank", "query": "table", "items": ["chair", "desk", "table"]}
        network = patch("socket.socket.connect", side_effect=AssertionError("unexpected network"))
        self.network = network.start()
        self.addCleanup(network.stop)

    def tearDown(self):
        self.network.assert_not_called()

    def snapshot(self, task):
        path = self.root / engine._DIRS[task]
        path.mkdir()
        for name in ("config.json", "tokenizer_config.json", "tokenizer.json"):
            (path / name).write_text("{}", encoding="utf-8")
        (path / "model.safetensors").write_bytes(b"fixture")
        return path

    def test_offline_unavailable(self):
        for source in ("https://example.invalid/models", "//host/share/models"):
            with self.assertRaisesRegex(ValueError, "local_model_root_required"):
                engine.Engine(Path(source))
        for name in ("HF_HUB_OFFLINE", "TRANSFORMERS_OFFLINE", "HF_HUB_DISABLE_TELEMETRY"):
            self.assertEqual(os.environ[name], "1")
        self.assertEqual(self.local.status(), {"translation": False, "search": False})
        with self.assertRaisesRegex(RuntimeError, "translation_unavailable"):
            self.local.run(self.task)
        with self.assertRaisesRegex(RuntimeError, "search_unavailable"):
            self.local.run(self.rank)

    def test_dependencies_and_files(self):
        self.snapshot("translation")
        path = self.snapshot("search")
        with patch.object(engine, "find_spec", side_effect=lambda dep: dep != "sentence_transformers"):
            self.assertEqual(self.local.status(), {"translation": True, "search": False})
        with patch.object(engine, "find_spec", return_value=True):
            self.assertTrue(self.local.status()["search"])
            for name, data in [("pytorch_model.bin", "unsafe"), ("code.py", "unsafe"),
                               ("modules.json", '[{"type":"custom.Pooling"},{}]'),
                               ("config.json", '{"auto_map":{"AutoModel":"remote"}}')]:
                item = path / name
                item.write_text(data, encoding="utf-8")
                self.assertFalse(self.local.status()["search"], name)
                item.unlink()

    def test_shard_paths(self):
        path = self.snapshot("translation")
        (path / "model.safetensors").unlink()
        index = path / "model.safetensors.index.json"
        shard = "model-00001-of-00001.safetensors"
        with patch.object(engine, "find_spec", return_value=True):
            for value in ("../" + shard, "https://example.invalid/" + shard, "x.bin", shard):
                index.write_text(json.dumps({"weight_map": {"x": value}}), encoding="utf-8")
                self.assertFalse(self.local.status()["translation"])
            (path / shard).write_bytes(b"fixture")
            self.assertTrue(self.local.status()["translation"])

    def test_validate_before_load(self):
        for req in (None, {}, {**self.task, "target": "de"}, {**self.task, "text": " "},
                    {**self.task, "text": "a" * 4097}, {**self.rank, "items": []},
                    {**self.rank, "items": ["x"] * 65}, {**self.rank, "items": ["x" * 1025]},
                    {**self.rank, "query": "x" * 513}, {**self.rank, "items": [123]}):
            with self.assertRaises(ValueError):
                self.local.run(req)

    def test_rank_uses_normalized_asymmetric_embeddings_and_stable_ties(self):
        model = Mock()
        model.encode_query.return_value = [1, 0]
        model.encode_document.return_value = [[0, 1], [1, 0], [1, 0]]
        self.local._models["search"] = model
        self.assertEqual(self.local.run(self.rank), {"order": [1, 2, 0]})
        self.assertTrue(model.encode_query.call_args.kwargs["normalize_embeddings"])
        self.assertEqual(model.encode_document.call_args.args[0], self.rank["items"])
        model.encode_query.side_effect = Exception("private input")
        with self.assertRaisesRegex(RuntimeError, "^inference_failed$"):
            self.local.run(self.rank)

    def test_translate_template_and_prompt_removal(self):
        tokenizer, model = Mock(), Mock()
        tokenizer.apply_chat_template.return_value = Batch(input_ids=NS(shape=(1, 2)))
        tokenizer.decode.return_value = "  masa "
        model.generate.return_value = [[91, 92, 12, 13]]
        self.local._models["translation"] = tokenizer, model
        with patch.dict(sys.modules, {"torch": NS(inference_mode=nullcontext)}):
            for target, language in (("en", "English"), ("tr", "Turkish")):
                self.assertEqual(self.local.run({**self.task, "target": target}), {"text": "masa"})
                messages = tokenizer.apply_chat_template.call_args.args[0]
                self.assertEqual(messages[0], {"role": "system", "content": "You are a helpful assistant."})
                self.assertEqual(messages[1]["content"],
                                 f"Translate the following segment into {language}, without additional explanation.\n\nA table")
                self.assertFalse(model.generate.call_args.kwargs["do_sample"])
                tokenizer.decode.assert_called_with([12, 13], skip_special_tokens=True)
            tokenizer.apply_chat_template.return_value = Batch(input_ids=NS(shape=(1, 2049)))
            with self.assertRaisesRegex(ValueError, "input_too_long"):
                self.local.run(self.task)

    def test_local_safe_loading_and_reuse(self):
        self.snapshot("search")
        constructor = Mock()
        model = constructor.return_value
        model.max_seq_length = 4096
        model.eval.return_value = model
        psutil = NS(virtual_memory=lambda: NS(available=12 * engine._GIB))
        with patch.object(engine, "find_spec", return_value=True), patch.dict(sys.modules, {
                "torch": NS(), "sentence_transformers": NS(SentenceTransformer=constructor), "psutil": psutil}):
            self.assertIs(self.local._load("search"), self.local._load("search"))
            constructor.assert_called_once()
            options = constructor.call_args.kwargs
            self.assertTrue(options["local_files_only"])
            self.assertFalse(options["trust_remote_code"])
            self.assertTrue(options["model_kwargs"]["use_safetensors"])
            self.assertEqual(model.max_seq_length, 512)

    def test_gpu_capacity_and_optional_quantization(self):
        torch = NS(cuda=Mock(), bfloat16="bf16")
        torch.cuda.mem_get_info.return_value = (20 * engine._GIB, 24 * engine._GIB)
        with self.assertRaisesRegex(RuntimeError, "translation_memory"):
            engine._translation_options(torch)
        torch.cuda.mem_get_info.return_value = (22 * engine._GIB, 24 * engine._GIB)
        with patch.object(engine, "find_spec", return_value=None), self.assertRaisesRegex(RuntimeError, "translation_memory"):
            engine._translation_options(torch)
        with patch.object(engine, "find_spec", return_value=True), patch.dict(sys.modules, {
                "transformers": NS(BitsAndBytesConfig=dict)}):
            opts = engine._translation_options(torch)
            self.assertEqual(opts["quantization_config"]["bnb_4bit_quant_type"], "nf4")
            self.assertEqual(opts["device_map"], {"": 0})
        torch.cuda.mem_get_info.return_value = (74 * engine._GIB, 80 * engine._GIB)
        self.assertNotIn("quantization_config", engine._translation_options(torch))


if __name__ == "__main__":
    unittest.main()
