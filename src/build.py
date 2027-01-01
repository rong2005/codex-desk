"""Build locally on Windows with Python 3.12 x64."""

import os
import sys
from pathlib import Path

import PyInstaller.__main__
import webview

base = Path(__file__).resolve().parent
os.chdir(base.parent)
if not (base / "guard.zip").is_file():
    import subprocess

    subprocess.run([sys.executable, str(base / "build_guard.py")], check=True)
options = [
    str(base / "desk.py"),
    "--name=CodexDesk-Python-4.0",
    "--onefile",
    "--noconsole",
    "--noconfirm",
    "--noupx",
    "--icon=" + str(base / "desk.ico"),
    "--manifest=" + str(base / "app.manifest"),
    "--paths=" + str(base),
    "--additional-hooks-dir=" + str(Path(webview.__file__).parent / "__pyinstaller"),
    "--collect-binaries=clr_loader",
    "--collect-binaries=pythonnet",
    "--hidden-import=webview.platforms.edgechromium",
    "--hidden-import=webview.platforms.winforms",
    "--hidden-import=clr",
    "--hidden-import=clr_loader",
    "--hidden-import=pythonnet",
    "--exclude-module=matplotlib",
    "--exclude-module=qtpy",
    "--exclude-module=PyQt5",
    "--exclude-module=PyQt6",
    "--exclude-module=gi",
    "--exclude-module=android",
    "--exclude-module=tkinter",
    "--exclude-module=IPython",
    "--exclude-module=numpy",
    "--exclude-module=pytest",
    "--exclude-module=webview.platforms.cef",
    "--exclude-module=webview.platforms.qt",
    "--exclude-module=webview.platforms.cocoa",
    "--exclude-module=webview.platforms.gtk",
    "--exclude-module=PIL",
    "--log-level=WARN",
]
for f in [
    "style.css",
    "app.js",
    "pet_settings.js",
    "pet_settings.css",
    "dashboard.css",
    "dashboard.html",
    "dashboard.js",
    "idle.png",
    "sleep.png",
    "work.png",
    "transition.png",
    "companion.png",
    "index.html",
    "icons.js",
    "strings.js",
    "folders.md",
    "guard.zip",
    "legacy.md",
    "THIRD_PARTY.txt",
]:
    if (base / f).exists():
        options += ["--add-data", str(base / f) + os.pathsep + "."]
PyInstaller.__main__.run(options)
