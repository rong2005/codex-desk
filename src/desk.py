"""Codex Config Manager. All rendering is local in WebView2; no listening port."""

import ctypes
import ctypes.wintypes
import json
import os
import sys
import time
import secrets
import threading
import subcheck
import traceback
from pathlib import Path

import appearance
from appearance import options
from center import ASSETS, Center, atomic, safe, safe_err
from product import APP, APP_ID, EN_TITLE, branded


def dpi_init():
    # Before any window handle exists. The packaged EXE also sets PerMonitorV2.
    try:
        api = ctypes.windll.user32
        api.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except Exception:
        pass


def dpi_kind():
    try:
        api = ctypes.windll.user32
        api.GetThreadDpiAwarenessContext.restype = ctypes.c_void_p
        return bool(
            api.AreDpiAwarenessContextsEqual(
                ctypes.c_void_p(api.GetThreadDpiAwarenessContext()), ctypes.c_void_p(-4)
            )
        )
    except Exception:
        return False


TEST = sys.argv[1:] == ["--self-check"]


def diagnostic(value):
    if TEST:
        import tempfile

        (Path(tempfile.gettempdir()) / "CodexDesk-self-check.json").write_text(
            json.dumps(value, ensure_ascii=False), encoding="utf8"
        )


class Bridge:
    def __init__(self, core):
        self._core = core
        self._window = None
        self._busy = False
        self._prefs = core.store / appearance.PREFS_FILE
        self._options = appearance.load_settings(core.store)
        self._seq = 0
        self._changed = 0
        self._check = None
        self._stop_check = threading.Event()

    def dispatch(self, action, data=None):
        # Only derived settings go to the UI. No general file or command endpoint.
        try:
            c = self._core
            a = data or {}
            if TEST and action not in (
                "prefs",
                "scan",
                "select",
                "progress",
                "mark",
                "display",
                "petPrefs",
                "portrait",
                "windowsTheme",
                "titleTheme",
            ):
                raise ValueError("自检仅允许读取。")
            if action == "cancelCheck":
                self._stop_check.set()
                return dict(ok=True, value=True)
            if action == "windowsTheme":
                return dict(ok=True, value=appearance.windows_mode())
            if action == "titleTheme":
                return dict(ok=True, value=appearance.dark_title(self._window, a.get("dark") is True))
            if action == "prefs":
                return dict(ok=True, value=self._options)
            if action == "progress":
                return {"ok": True, "value": c.progress}
            if action == "cancel":
                c.cancel = True
                return {"ok": True, "value": True}
            with c.lock:
                key = a.get("key", "global")
                if action == "display":
                    order = int(a.get("seq", 0))
                    if order >= self._seq:
                        new = options(a)
                        if not TEST:
                            safe(c.store, self._prefs)
                            atomic(
                                self._prefs,
                                json.dumps(new, ensure_ascii=False, indent=2).encode("utf8"),
                            )
                        self._seq = order
                        self._options = new
                        if self._window is not None:
                            self._window.set_title(EN_TITLE if new["lang"] == "en" else APP)
                    r = self._options
                elif action == "portrait":
                    import companion

                    r = companion.portrait()
                elif action == "petPrefs":
                    import companion

                    r = companion.config(True)
                elif action == "applyPet":
                    import companion

                    r = companion.apply(a)
                elif action == "scan":
                    r = c.scan()
                elif action == "select":
                    r = c.describe(key)
                elif action == "planCheck":
                    self._check = None
                    spec = subcheck.prepare(c, a)
                    token = secrets.token_hex(24)
                    self._check = (token, time.monotonic(), a, spec)
                    r = dict(token=token, **spec)
                elif action == "runCheck":
                    ticket, self._check = self._check, None
                    if (not ticket or ticket[0] != a.get("token") or a.get("quota") is not True
                            or time.monotonic() - ticket[1] > 180
                            or subcheck.prepare(c, ticket[2]) != ticket[3]):
                        raise ValueError("自检确认已失效，请重新开始。")
                    self._busy = True
                    self._stop_check.clear()
                    try:
                        r = subcheck.verify(c.home, ticket[3], self._stop_check)
                    finally:
                        self._busy = False
                elif action == "preview":
                    r = c.preview(key, a)
                elif action == "restore":
                    r = c.restore_preview(key, a["id"])
                elif action == "apply":
                    self._busy = True
                    try:
                        r = c.commit(a["token"])
                    finally:
                        self._busy = False
                elif action in ("add", "deep"):
                    import webview

                    c.cancel = False
                    f = self._window.create_file_dialog(webview.FileDialog.FOLDER, allow_multiple=False)
                    r = c.add_folder(f[0], action == "deep") if f else None
                elif action == "forget":
                    c.manual.discard(c.item(key)["path"])
                    c.remember()
                    r = True
                elif action in ("folder", "backupFolder"):
                    p = Path(c.item(key)["path"]) if action == "folder" else c.vault(key)
                    if not p.is_dir():
                        raise ValueError("这个目录暂时不可用。")
                    safe(Path(c.item(key)["path"]), p)
                    os.startfile(str(p), "explore")
                    r = True
                elif action == "mark":
                    if int(a.get("seq", 0)) >= self._changed:
                        self._changed = int(a.get("seq", 0))
                        c.dirty = bool(a.get("value"))
                    r = True
                else:
                    raise ValueError("此操作不可用。")
            return dict(ok=True, value=r)
        except Exception as e:
            return dict(ok=False, error=safe_err(e))

    def _closing(self):
        if self._busy:
            return False
        if self._core.dirty:
            en = self._options["lang"] == "en"
            val = ctypes.windll.user32.MessageBoxW(
                None,
                "Discard unsaved changes and close this window?"
                if en
                else "尚有未保存的更改。确定放弃并关闭窗口？",
                EN_TITLE if en else APP,
                0x100 | 0x24 | 0x40000,
            )
            return bool(val == 6)
        return True


def markup(prefs=None):
    s = (ASSETS / "index.html").read_text("utf8")
    for k in [
        "theme.js",
        "appearance.js",
        "appearance.css",
        "style.css",
        "icons.js",
        "strings.js",
        "app.js",
        "checks.js",
        "checks.css",
        "motion.js",
        "pet_settings.css",
        "pet_settings.js",
    ]:
        s = s.replace("@@" + k + "@@", (ASSETS / k).read_text("utf8"))
    return branded(appearance.prepare(s, prefs))


def main():
    dpi_init()
    ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
    import webview
    from webview.platforms.edgechromium import EdgeChrome

    def nav(self, sender, args):
        url = str(args.Uri)
        if getattr(self, "_desk_loaded", False) or not (
            url == "about:blank" or url.startswith("data:text/html")
        ):
            args.Cancel = True
            return
        self._desk_loaded = True

    def block_new(self, sender, args):
        args.Handled = True

    original_ready = EdgeChrome.on_webview_ready

    def on_ready(self, sender, args):
        original_ready(self, sender, args)
        if not args.IsSuccess:
            return
        settings = sender.CoreWebView2.Settings
        settings.IsZoomControlEnabled = False
        try:
            settings.IsPinchZoomEnabled = False
            sender.AllowExternalDrop = False
        except Exception:
            pass

    EdgeChrome.on_webview_ready = on_ready
    EdgeChrome.on_navigation_start = nav
    EdgeChrome.on_new_window_request = block_new

    if TEST:
        diagnostic({"state": "loading"})
    app = Center()
    br = Bridge(app)
    webview.settings["ALLOW_FILE_URLS"] = False
    webview.settings["ALLOW_DOWNLOADS"] = False
    webview.settings["OPEN_DEVTOOLS_IN_DEBUG"] = False
    webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = False
    webview.settings["SHOW_DEFAULT_MENUS"] = False
    if sys.argv[1:] in (["--pet"], ["--pet-check"]):
        from petwindow import run

        return run(sys.argv[1:] == ["--pet-check"])
    if not TEST:
        import companion

        instance = companion.mutex(companion.EDITOR_ROLE)
        if not instance:
            user = ctypes.windll.user32
            user.FindWindowW.restype = ctypes.wintypes.HWND
            for title in [APP, EN_TITLE]:
                h = user.FindWindowW(None, title)
                if h:
                    user.ShowWindow(ctypes.c_void_p(h), 9)
                    user.SetForegroundWindow(ctypes.c_void_p(h))
                    break
            return
        companion.activate_on_start()
    w, h = 1376, 948
    try:
        u = ctypes.windll.user32

        r = ctypes.wintypes.RECT()
        u.SystemParametersInfoW(48, 0, ctypes.byref(r), 0)
        scale = max(1, u.GetDpiForSystem() / 96)
        w = max(740, min(w, int((r.right - r.left) / scale) - 32))
        h = max(520, min(h, int((r.bottom - r.top) / scale) - 22))
    except Exception:
        pass
    theme = br._options["theme"]
    dark = (appearance.windows_mode() if theme == "system" else theme) == "dark"
    win = webview.create_window(
        EN_TITLE if br._options["lang"] == "en" else APP,
        html=markup(br._options),
        js_api=br,
        width=w,
        height=h,
        min_size=(710, 510),
        hidden=TEST,
        background_color="#141310" if dark else "#F5F3EE",
        text_select=True,
        zoomable=False,
    )
    br._window = win
    win.events.closing += br._closing
    win.events.before_show += lambda: appearance.dark_title(win, dark)
    options = dict(
        gui="edgechromium",
        debug=False,
        http_server=False,
        private_mode=True,
        icon=str(ASSETS / "desk.ico"),
    )

    def check():
        try:
            for n in range(75):
                time.sleep(0.2)
                ui = win.evaluate_js(
                    """(function(){return {state:'checking',bridge:!!window.pywebview?.api?.dispatch, slider:document.getElementById('parallel')?.max||null, title:document.title, windowsize:[innerWidth,innerHeight],loaded:document.querySelectorAll('nav .entry').length, error:document.querySelector('dialog[open] h2')?.textContent||null}})()"""
                )
                if ui and ui.get("slider") == "32" and ui.get("bridge") and ui.get("loaded", 0) > 0:
                    ui["checks"] = win.evaluate_js(
                        "typeof runCheck==='function' && !!document.querySelector('[data-act=planCheck]') && !!document.querySelector('[data-act=calculate]')"
                    )
                    ui["state"] = "ok" if ui["checks"] else "error"
                    ui["dpiV2"] = dpi_kind()
                    ui["windowsMode"] = appearance.windows_mode()
                    ui["appearance"] = win.evaluate_js(
                        "({mode:prefs.theme,active:document.documentElement.dataset.mode,palette:prefs.palette})"
                    )
                    win.evaluate_js("document.querySelector('[data-act=theme]').click()")
                    ui["palettes"] = win.evaluate_js(
                        "document.querySelectorAll('[data-palette-key]').length"
                    )
                    for mode in ("dark", "light", "system"):
                        win.evaluate_js("document.querySelector('[data-ui-mode=" + mode + "]').click()")
                        ui["preview_" + mode] = win.evaluate_js("document.documentElement.dataset.mode")
                    win.evaluate_js("document.getElementById('appearanceCancel').click()")
                    if (
                        ui["palettes"] != 6
                        or ui["preview_dark"] != "dark"
                        or ui["preview_light"] != "light"
                        or (ui["windowsMode"] and ui["preview_system"] != ui["windowsMode"])
                    ):
                        ui["state"] = "error"
                    ui["icon"] = win.evaluate_js('document.querySelector("#brand img")?.naturalWidth')
                    if not ui["icon"]:
                        ui["state"] = "error"
                    ui["lang"] = win.evaluate_js("document.documentElement.lang")
                    ui["dpr"] = win.evaluate_js("window.devicePixelRatio")
                    # Validate language and scaling in the packaged window without saving preferences.
                    for language in ("en", "zh"):
                        win.evaluate_js("document.querySelector('[data-lang=" + language + "]').click()")
                        time.sleep(0.23)
                        ui[language] = win.evaluate_js("document.title")
                    win.evaluate_js("setSize(125)")
                    time.sleep(0.20)
                    ui["zoom"] = win.evaluate_js("getComputedStyle(document.body).zoom")
                    ui["overflows"] = win.evaluate_js(
                        'document.getElementById("viewport").scrollWidth>document.getElementById("viewport").clientWidth+2'
                    )
                    ui["projects"] = win.evaluate_js('data.rows.filter(x=>x.group==="project").length')
                    ui["history"] = win.evaluate_js('data.rows.filter(x=>x.group==="history").length')
                    win.evaluate_js("setSize(100);document.querySelector('[data-act=pet]').click()")
                    for _ in range(40):
                        time.sleep(0.15)
                        if win.evaluate_js('!!document.getElementById("petPic")?.dataset.rendered'):
                            break
                    ui["artwork"] = win.evaluate_js(
                        '!!document.getElementById("petPic")?.dataset.rendered'
                    )
                    ui["startup"] = win.evaluate_js('!!document.getElementById("pet-follow")')
                    if (
                        not ui["artwork"]
                        or not ui["startup"]
                        or ui["en"] != EN_TITLE
                        or ui["zh"] != APP
                        or ui["overflows"]
                        or float(ui["zoom"]) != 1.25
                    ):
                        ui["state"] = "error"
                    break
            diagnostic(ui)
        except Exception:
            diagnostic({"state": "error", "reason": traceback.format_exc()})
        finally:
            win.destroy()

    webview.start(check if TEST else None, **options)


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["--watch-codex"]:
            import companion

            companion.watch()
        else:
            main()
    except Exception as ex:
        if sys.argv[1:] in (["--pet-check"], ["--watch-codex"], ["--pet"]):
            import tempfile

            if sys.argv[1:] == ["--pet-check"]:
                (Path(tempfile.gettempdir()) / "CodexDesk-pet-check.json").write_text(
                    json.dumps(dict(state="error", reason=traceback.format_exc())), "utf8"
                )
            else:
                import companion

                dst = companion.STORE / "pet-error.log"
                safe(companion.STORE, dst)
                atomic(dst, traceback.format_exc().encode("utf8"))
            sys.exit(1)
        if TEST:
            diagnostic({"state": "error", "reason": traceback.format_exc()})
            sys.exit(1)
        desc = (
            "Unable to start. Check the Microsoft Edge WebView2 Runtime.\n启动失败，请确认已安装 Microsoft Edge WebView2 运行时。\n\n"
            + safe_err(ex)
        )
        try:
            dst = Path(os.getenv("LOCALAPPDATA", str(Path.home()))) / "CodexDesk" / "startup.log"
            dst.parent.mkdir(exist_ok=True, parents=True)
            dst.write_text(traceback.format_exc(), encoding="utf8")
            desc += "\n\n启动日志位于 " + str(dst)
        except Exception:
            pass
        ctypes.windll.user32.MessageBoxW(None, desc, APP, 0x10)
