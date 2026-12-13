"""Private, line-delimited JSON worker for the desktop application."""

import argparse
import json
import os
from pathlib import Path
import sys


MAX_BYTES = 384 * 1024
ERRORS = {
    "invalid_request", "input_too_long", "translation_unavailable", "search_unavailable",
    "translation_memory", "search_memory", "inference_failed", "translation_incomplete",
}


def _unique_fields(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("invalid_request")
    return result


def _dispatch(engine, data):
    try:
        req = json.loads(data.decode("utf-8"), object_pairs_hook=_unique_fields)
    except (ValueError, RecursionError):
        return {"error": "invalid_request"}
    if not isinstance(req, dict):
        return {"error": "invalid_request"}
    if engine is None:
        return {"error": "unavailable"}
    try:
        if req == {"op": "status"}:
            status = engine.status()
            return {"translation": status["translation"] is True, "search": status["search"] is True}
        if (req.get("op") == "translate" and req.keys() == {"op", "target", "text"}
                and req["target"] in ("tr", "en") and isinstance(req["text"], str)):
            answer = engine.run(req)["text"]
            if isinstance(answer, str):
                return {"text": answer}
        elif (req.get("op") == "rank" and req.keys() == {"op", "query", "items"}
              and isinstance(req["query"], str) and isinstance(req["items"], list)
              and all(isinstance(item, str) for item in req["items"])):
            order = engine.run(req)["order"]
            if (isinstance(order, list) and all(type(i) is int for i in order)
                    and sorted(order) == list(range(len(req["items"])))):
                return {"order": order}
        else:
            return {"error": "invalid_request"}
        return {"error": "inference_failed"}
    except Exception as exc:
        code = str(exc)
        return {"error": code if code in ERRORS else "unavailable"}


def serve(engine, source, replies):
    while line := source.readline(MAX_BYTES + 2):
        # The framing newline (LF or CRLF) does not consume the payload budget.
        data = line.removesuffix(b"\n").removesuffix(b"\r") if line.endswith(b"\n") else line
        if len(data) > MAX_BYTES:
            # Discard the entire oversized record without buffering its tail.
            while line and not line.endswith(b"\n"):
                line = source.readline(MAX_BYTES + 2)
            result = {"error": "input_too_long"}
        else:
            result = _dispatch(engine, data)
        replies.write(json.dumps(result, separators=(",", ":")).encode("utf-8") + b"\n")
        replies.flush()


def main():
    # Keep the original pipe private. Redirect both descriptors before imports
    # so native libraries, progress bars and Python prints cannot mix with IPC.
    with os.fdopen(os.dup(sys.stdout.fileno()), "wb") as replies:
        with open(os.devnull, "wb") as sink:
            os.dup2(sink.fileno(), sys.stdout.fileno())
            if sys.stderr is not None:
                os.dup2(sink.fileno(), sys.stderr.fileno())
        parser = argparse.ArgumentParser(allow_abbrev=False)
        parser.add_argument("--models", type=Path, required=True)
        args = parser.parse_args()
        try:
            # Standalone packages are installed separately from the workshop toolkit.
            if os.name == "nt" and os.environ.get("LOCALAPPDATA"):
                packages = Path(os.environ["LOCALAPPDATA"]) / "WOW" / "PrivateLanguage" / "packages"
                if packages.is_dir():
                    sys.path.append(str(packages))
            def deny_network(event, _args):
                if event in {"socket.connect", "socket.bind", "socket.sendto", "socket.getaddrinfo"}:
                    raise PermissionError("offline_only")
            sys.addaudithook(deny_network)
            from engine import Engine
            engine = Engine(args.models)
        except Exception:
            engine = None
        serve(engine, sys.stdin.buffer, replies)


if __name__ == "__main__":
    try:
        main()
    except (BrokenPipeError, KeyboardInterrupt):
        pass
