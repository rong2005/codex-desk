"""Opt-in Windows integration. This module has no WebView imports."""

import ctypes as ct
import ctypes.wintypes as wt
import json
import os
import subprocess
import sys
import time
import winreg
from pathlib import Path

from core import atomic, json_read, safe
from product import LOCAL_EXE, PACKAGE

RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
RUN_NAME = "CodexDeskCompanion"
STORE = Path(os.getenv("LOCALAPPDATA", str(Path.home()))) / "CodexDesk"
PREFS = "companion-v4.json"
# Keep a running 4.0 editor intact during upgrades. The pet and watcher remain singletons.
EDITOR_ROLE = "main_4_3_1"
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
kernel = ct.WinDLL("kernel32", use_last_error=True)


def api(lib, n, t, *args):
    fn = getattr(lib, n)
    fn.argtypes = list(args)
    fn.restype = t
    return fn


def mutex(role):
    f = api(kernel, "CreateMutexW", wt.HANDLE, wt.LPVOID, wt.BOOL, wt.LPCWSTR)
    ct.set_last_error(0)
    h = f(None, False, "Local\\CodexDesk_Companion_v4_" + role)
    if not h:
        return None
    if ct.get_last_error() == 183:
        close(h)
        return None
    return h


def active(role):
    f = api(kernel, "OpenMutexW", wt.HANDLE, wt.DWORD, wt.BOOL, wt.LPCWSTR)
    h = f(0x100000, False, "Local\\CodexDesk_Companion_v4_" + role)
    if h:
        close(h)
        return True
    return False


close = api(kernel, "CloseHandle", wt.BOOL, wt.HANDLE)


class Process(ct.Structure):
    _fields_ = [
        ("size", wt.DWORD),
        ("cnt", wt.DWORD),
        ("pid", wt.DWORD),
        ("heap", ct.c_size_t),
        ("mid", wt.DWORD),
        ("threads", wt.DWORD),
        ("ppid", wt.DWORD),
        ("priority", wt.LONG),
        ("flags", wt.DWORD),
        ("name", wt.WCHAR * 260),
    ]


def process_images():
    snap = api(kernel, "CreateToolhelp32Snapshot", wt.HANDLE, wt.DWORD, wt.DWORD)(2, 0)
    if not snap or snap == ct.c_void_p(-1).value:
        return
    first = api(kernel, "Process32FirstW", wt.BOOL, wt.HANDLE, ct.POINTER(Process))
    nxt = api(kernel, "Process32NextW", wt.BOOL, wt.HANDLE, ct.POINTER(Process))
    op = api(kernel, "OpenProcess", wt.HANDLE, wt.DWORD, wt.BOOL, wt.DWORD)
    name = api(
        kernel,
        "QueryFullProcessImageNameW",
        wt.BOOL,
        wt.HANDLE,
        wt.DWORD,
        wt.LPWSTR,
        ct.POINTER(wt.DWORD),
    )
    session = api(kernel, "ProcessIdToSessionId", wt.BOOL, wt.DWORD, ct.POINTER(wt.DWORD))
    own = wt.DWORD()
    session(os.getpid(), ct.byref(own))
    ent = Process()
    ent.size = ct.sizeof(ent)
    all_matches = set()
    try:
        more = first(snap, ct.byref(ent))
        while more:
            if (
                ent.name.lower()
                in ("chatgpt.exe", "codex.exe", "codex-app.exe", "codex-x86_64-pc-windows-msvc.exe")
                and ent.ppid != os.getpid()
            ):
                sid = wt.DWORD()
                if session(ent.pid, ct.byref(sid)) and sid.value == own.value:
                    h = op(0x1000, False, ent.pid)
                    if h:
                        try:
                            p = ct.create_unicode_buffer(32768)
                            size = wt.DWORD(len(p))
                            if name(h, 0, p, ct.byref(size)):
                                all_matches.add(Path(p.value))
                        finally:
                            close(h)
            more = nxt(snap, ct.byref(ent))
    finally:
        close(snap)
    yield from all_matches


def is_codex(path):
    s = str(path).lower()
    return (
        path.name.lower() == "chatgpt.exe"
        and "\\openai.codex_" in s
        and s.endswith("\\app\\chatgpt.exe")
    ) or path.name.lower() in ("codex.exe", "codex-app.exe", "codex-x86_64-pc-windows-msvc.exe")


def running():
    return any(is_codex(p) for p in process_images())


def command_path():
    # Prefer the desktop package's official CLI. Never search a conversation's working directory.
    for path in process_images():
        if "\\windowsapps\\openai.codex_" not in str(path).lower():
            continue
        p = path if path.name.lower() == "codex.exe" else path.parent / "resources" / "codex.exe"
        if p.name.lower() == "codex.exe" and p.is_file():
            return p
    for item in os.get_exec_path():
        p = Path(item) / "codex.exe"
        if p.is_absolute() and p.parent != Path.cwd() and p.is_file():
            return p
    return None


def get_run():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY) as k:
            return str(winreg.QueryValueEx(k, RUN_NAME)[0])
    except FileNotFoundError:
        return ""


def command(flag="", exe=None):
    if exe:
        args = [str(exe)]
    elif getattr(sys, "frozen", False):
        args = [sys.executable]
    else:
        args = [sys.executable, str(Path(__file__).with_name("desk.py"))]
    if flag:
        args.append(flag)
    return args


def autorun(exe=None):
    return subprocess.list2cmdline(command("--watch-codex", exe))


def set_run(raw):
    with winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, RUN_KEY, 0, winreg.KEY_SET_VALUE) as k:
        if raw:
            winreg.SetValueEx(k, RUN_NAME, 0, winreg.REG_SZ, raw)
        else:
            try:
                winreg.DeleteValue(k, RUN_NAME)
            except FileNotFoundError:
                pass


def preferences(store=STORE):
    o = json_read(store / PREFS, {})
    if not isinstance(o, dict):
        o = {}
    return {
        "show": o.get("show") is True,
        "follow": bool(get_run()),
        "private": o.get("private") is True,
        "blink": o.get("blink") is not False,
        "size": o.get("size") if o.get("size") in (104, 136, 168, 208) else 136,
    }


def config(all_state=False):
    d = preferences()
    if all_state:
        d.update(
            monitor=active("watch"),
            companion=active("pet"),
            detected=running(),
            support=bool(command_path()),
        )
    return d


def start(flag="", exe=None):
    env = dict(os.environ)
    if getattr(sys, "frozen", False) or exe:
        env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
        for k in (
            "PYTHONHOME",
            "PYTHONPATH",
            "CODEX_SESSION_ID",
            "CODEX_THREAD_ID",
            "CODEX_TOOL_CALL_ID",
            "CODEX_MCP_PARENT_BINDING",
            "CODEX_MCP_PARENT_PID",
            "CODEX_APP_TOOLS_PIPE_PATH",
        ):
            env.pop(k, None)
    return subprocess.Popen(
        command(flag, exe),
        env=env,
        cwd=os.environ.get("LOCALAPPDATA") or None,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=NO_WINDOW,
    )


def apply(values, store=STORE, exe=None, spawn=True):
    if (
        type(values) != dict
        or any(type(values.get(k)) != bool for k in ("show", "follow", "private"))
        or values.get("size") not in (104, 136, 168, 208)
    ):
        raise ValueError("无效选项。")
    prior = get_run()
    new = autorun(exe) if values["follow"] else ""
    for filename in (LOCAL_EXE, PACKAGE + ".exe"):
        installed = STORE.parent / "Programs" / "CodexDesk" / filename
        if new and not exe and prior == autorun(installed) and installed.is_file():
            new = prior
            exe = installed
    if len(new) > 258:
        raise ValueError("启动路径太长，请把程序放到较短的固定目录。")
    if prior and not prior.endswith(" --watch-codex"):
        raise ValueError("已有其他启动项，请核对后再试。")
    saved = {k: values[k] for k in ("show", "size", "private")}
    saved["blink"] = values.get("blink") is not False
    path = store / PREFS
    safe(store, path)
    before = path.read_bytes() if path.is_file() else None
    try:
        if new != prior:
            set_run(new)
        atomic(path, json.dumps(saved, indent=2).encode("utf8"))
        if get_run() != new:
            raise OSError("Start registration could not be verified")
        if spawn:
            if new and (new != prior or not active("watch")):
                start("--watch-codex", exe)
            if values["show"] and not active("pet") and (not values["follow"] or running()):
                start("--pet", exe)
    except Exception:
        if prior != new and get_run() == new:
            set_run(prior)
        if before is not None:
            atomic(path, before)
        elif path.exists() and json_read(path, {}) == saved:
            path.unlink()
        raise
    return preferences(store)


def hide():
    p = preferences()
    p.pop("follow")
    p["show"] = False
    path = STORE / PREFS
    safe(STORE, path)
    atomic(path, json.dumps(p, indent=2).encode("utf8"))


def portrait():
    from base64 import b64encode

    image = Path(__file__).with_name("companion.png").read_bytes()
    return "data:image/png;base64," + b64encode(image).decode("ascii")


def ui_prefs():
    d = json_read(STORE / "ui-v3.json", {})
    if not isinstance(d, dict):
        d = {}
    return {
        "lang": "en" if d.get("lang") == "en" else "zh",
        "theme": "dark" if d.get("theme") == "dark" else "light",
    }


def activate_on_start():
    p = preferences()
    if p["show"] and not active("pet") and (not p["follow"] or running()):
        start("--pet")
    if p["follow"] and not active("watch"):
        # A moved or upgraded executable can still run the registered watcher when available.
        if get_run() == autorun():
            start("--watch-codex")


def tick(previous, detected, pref):
    if not detected:
        return None
    if previous is not True:
        return "--pet" if pref["show"] else "--settings"
    return None


def watch():
    handle = mutex("watch")
    # On an executable upgrade the old watcher exits on its next poll.
    for _ in range(9):
        if handle or get_run() != autorun():
            break
        time.sleep(0.45)
        handle = mutex("watch")
    if not handle:
        return
    try:
        first = None
        absent = 0
        while get_run() == autorun():
            detected = running()
            if not detected:
                absent += 1
                if absent >= 2:
                    first = False
            else:
                absent = 0
                target = tick(first, detected, preferences())
                if target and not active("pet" if target == "--pet" else EDITOR_ROLE):
                    start(target)
                first = True
            time.sleep(3)
    finally:
        close(handle)
