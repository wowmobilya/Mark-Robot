@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    py -3.12 -m venv .venv || exit /b 1
)
".venv\Scripts\python.exe" -c "import onnxruntime, tokenizers, PIL, OCP" >nul 2>nul
if errorlevel 1 (
    ".venv\Scripts\python.exe" -m pip install -r requirements-local-ai.txt cadquery-ocp-novtk==8.0.1.1.0 || exit /b 1
)
".venv\Scripts\python.exe" install_local_model.py || echo Local AI weights unavailable.
start "" /b ".venv\Scripts\pythonw.exe" workshop.py
".venv\Scripts\python.exe" -c "import time,urllib.request;exec('for i in range(100):\n try: urllib.request.urlopen(\x27http://127.0.0.1:8768/\x27,timeout=1);break\n except OSError: time.sleep(.2)')"
start "" http://127.0.0.1:8768/
