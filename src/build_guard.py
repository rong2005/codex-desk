import os, sys, hashlib, zipfile
from pathlib import Path
from PyInstaller.__main__ import run

src = Path(__file__).resolve().parent
os.chdir(src.parent)
run(
    [
        str(src / "guard.py"),
        "--onedir",
        "--name=DeskGuard",
        "--noupx",
        "--noconfirm",
        "--console",
        "--log-level=WARN",
        "--exclude-module=tkinter",
        "--exclude-module=webview",
        "--exclude-module=tomlkit",
        "--exclude-module=PIL",
        "--exclude-module=matplotlib",
        "--exclude-module=numpy",
        "--exclude-module=pytest",
        "--exclude-module=win32com",
    ]
)
folder = Path("dist/DeskGuard")
with zipfile.ZipFile(src / "guard.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=7) as z:
    for f in sorted(folder.rglob("*")):
        if f.is_file():
            z.write(f, f.relative_to(folder).as_posix())
print("Guard bytes", (src / "guard.zip").stat().st_size)
