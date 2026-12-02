@echo off
setlocal
if "%~2"=="" (
  echo Usage: Render-Catalog.cmd model.json output.jpg
  exit /b 2
)
set "MARK_BLENDER_EXE=%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe"
if not exist "%MARK_BLENDER_EXE%" set "MARK_BLENDER_EXE=blender.exe"
"%MARK_BLENDER_EXE%" --background --factory-startup --python-exit-code 1 --python "%~dp0engine\blender_catalog.py" -- "%~f1" "%~f2"
exit /b %errorlevel%
