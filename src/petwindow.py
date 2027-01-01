"""Windows companion. WinForms owns the sprite. Shared memory connects the motion canvas and native alpha surface."""

import json
import os
import tempfile
import threading
import time
import traceback
from pathlib import Path

import companion as cp
from core import atomic, json_read, safe
from live import VALID_ID, SessionIndex, live
from poses import SPRITES, Mood
from product import TITLE_EN, branded
from session_control import SettingError, perform

BASE = Path(__file__).resolve().parent


def markup(prefs=None):
    from appearance import prepare

    html = (BASE / "dashboard.html").read_text("utf8")
    for k in ("theme.js", "icons.js", "dashboard.js", "dashboard.css", "stage.js", "motion.js"):
        html = html.replace("@@" + k + "@@", (BASE / k).read_text("utf8"))
    return branded(prepare(html, prefs))


def fixture():
    tid = "11111111-1111-4111-8111-111111111111"
    row = dict(
        id=tid,
        name="Sample studio",
        project="Demo",
        recent=1000,
        start=930,
        window=828400,
        used=214117,
        model="gpt-6.3-astra",
        effort="max",
        approval="on-request",
        status="running",
        children=[],
        working=0,
        limit=32,
        concurrency=1,
    )
    return dict(
        rows={tid: row},
        order=[tid],
        active=1,
        roots=1,
        workers=0,
        models={"gpt-6.3-astra": ["high", "max"]},
        now=1000,
        ui={"lang": "zh", "theme": "light"},
        phase="confident",
        age=70,
        cli=True,
    )


def diagnostic(val):
    path = Path(tempfile.gettempdir()) / "CodexDesk-pet-check.json"
    path.write_text(json.dumps(val, ensure_ascii=False), "utf8")


def log_error():
    try:
        path = cp.STORE / "pet-error.log"
        safe(cp.STORE, path)
        atomic(path, traceback.format_exc().encode("utf8"))
    except Exception:
        pass


class Monitor:
    def __init__(self, check):
        self.check = check
        self.index = (
            None if check else SessionIndex(os.environ.get("CODEX_HOME") or Path.home() / ".codex")
        )
        self.stop = threading.Event()
        self.wake = threading.Event()
        self.selected = ""
        self.saving = threading.Lock()
        self.visible = check
        self.settings = {"show": True, "size": 136} if check else cp.preferences()
        self.ui = {"lang": "zh", "theme": "light"} if check else cp.ui_prefs()
        self.mood = Mood()
        self.latest = fixture() if check else None
        self.sample = None
        self.quit = False
        self.dismiss = False
        self.ready = False

    def poll(self):
        gone = 0
        while not self.stop.is_set():
            self.wake.clear()
            try:
                self.settings = cp.preferences()
                self.ui = cp.ui_prefs()
                gone = gone + 1 if self.settings["follow"] and not cp.running() else 0
                if not self.settings["show"] or gone >= 3:
                    self.quit = True
                    return
                visible = self.visible
                private = self.settings["private"] or not visible
                data = self.index.snapshot(self.selected if visible else "", private)
                if data["notice"] not in ("missing", "incompatible"):
                    starts = [r["start"] for r in data["rows"].values() if live(r) and r["start"] > 0]
                    age = max(0, data["now"] - min(starts)) if starts else 0
                    self.sample = bool(data["active"]), age
                if visible:
                    data.update(
                        ui=self.ui,
                        cli=bool(cp.command_path()),
                        shared=(self.index.home / "app-server-control/app-server-control.sock").exists(),
                        private=private,
                    )
                    if self.visible:
                        self.latest = data
            except Exception:
                if self.visible:
                    self.latest = dict(
                        rows={},
                        order=[],
                        models={},
                        active=0,
                        roots=0,
                        workers=0,
                        notice="reading",
                        ui=self.ui,
                    )
            self.wake.wait(2.4 if self.visible else 3.5)

    def set_visible(self, visible):
        self.visible = visible
        self.latest = fixture() if visible and self.check else None
        self.wake.set()

    def settings_window(self):
        if not self.check:
            cp.start("--settings")

    def dispatch(self, action, a=None):
        try:
            a = a or {}
            tid = a.get("id", "")
            if action == "portrait":
                return dict(ok=True, value=cp.portrait())
            if action == "sync":
                self.ready = True
                if not self.visible or not self.latest:
                    return {"ok": True, "value": None}
                result = self.latest.copy()
                if not self.check:
                    result.update(
                        phase=self.mood.phase, age=max(0, int(time.monotonic() - self.mood.since))
                    )
                return dict(ok=True, value=result)
            if self.check or not self.visible:
                raise SettingError("denied")
            if action == "close":
                self.dismiss = True
            elif action == "settings":
                self.settings_window()
            elif action in ("focus", "open", "save"):
                if not isinstance(tid, str) or not VALID_ID.fullmatch(tid) or tid not in self.index.last:
                    raise SettingError("missing")
                if action == "focus":
                    self.selected = tid
                    self.wake.set()
                elif action == "open":
                    os.startfile("codex://threads/" + tid)
                else:
                    if not self.saving.acquire(False):
                        raise SettingError("busy")
                    try:
                        return dict(ok=True, value=perform(self.index, tid, a, cp.command_path()))
                    finally:
                        self.wake.set()
                        self.saving.release()
            else:
                raise SettingError("denied")
            return dict(ok=True, value=True)
        except SettingError as e:
            return dict(ok=False, error=str(e))
        except Exception:
            return dict(ok=False, error="unavailable")


class Companion:
    def __init__(self, win, br):
        from System.Windows.Forms import Timer

        from pet_layer import Layer

        self.win = win
        self.panel = win.native
        self.br = br
        self.location = cp.STORE / "companion-position.json"
        xy = None if br.check else json_read(self.location, None)
        if type(xy) != list or len(xy) != 2 or not all(type(n) == int and abs(n) < 100000 for n in xy):
            xy = None
        self.l = Layer(self.panel, br.settings["size"], xy, br.check)
        self.l.blink = br.settings.get("blink", True)
        self.l.paint("stand")
        self.due_render = 0
        self.drag = None
        self.hover = None
        self.last = 0
        self.next_check = 0
        self.suppress = False
        self.menu = None
        self.l.f.MouseDown += self.down
        self.l.f.MouseUp += self.up
        self.timer = Timer()
        self.timer.Interval = 15
        self.timer.Tick += self.tick

    def start(self):
        self.timer.Start()
        threading.Thread(target=self.br.poll, daemon=True).start()

    def stop(self):
        self.br.stop.set()
        self.br.wake.set()
        self.timer.Stop()
        self.timer.Dispose()
        self.l.dispose()
        if self.menu:
            self.menu.Dispose()

    def hide(self):
        self.panel.Hide()
        self.br.set_visible(False)
        self.hover = None
        self.panel.browser.webview.CoreWebView2.ExecuteScriptAsync("window.clearPetData?.()")

    def down(self, s, e):
        F = self.l.F
        if e.Button == F.MouseButtons.Left:
            p = F.Cursor.Position
            self.drag = p.X - self.l.x, p.Y - self.l.y
            self.l.f.Capture = True
            self.hide()
            self.timer.Interval = 16
        elif e.Button == F.MouseButtons.Right:
            self.hide()
            en = self.br.ui["lang"] == "en"
            if self.menu:
                self.menu.Dispose()
            self.menu = F.ContextMenuStrip()
            for title, handler in [
                (TITLE_EN if en else "打开配置助手", self.settings),
                ("Hide pet" if en else "关闭桌宠显示", self.disable),
                ("Quit this run" if en else "本次退出", self.exit),
            ]:
                i = self.menu.Items.Add(title)
                i.Click += handler
            self.menu.Show(F.Cursor.Position)

    def settings(self, *_):
        self.br.settings_window()

    def disable(self, *_):
        try:
            cp.hide()
            self.exit()
        except Exception:
            log_error()

    def exit(self, *_):
        self.br.quit = True

    def up(self, *_):
        if self.drag is None:
            return
        self.drag = None
        self.l.f.Capture = False
        self.timer.Interval = 15
        self.l.resize(self.l.size)
        self.l.paint(self.br.mood.pose)
        try:
            safe(cp.STORE, self.location)
            atomic(self.location, json.dumps([self.l.x, self.l.y]).encode("utf8"))
        except Exception:
            pass

    def tick(self, *_):
        try:
            self.advance(self.l.Point(-99999, -99999) if self.br.check else None)
        except Exception:
            log_error()
            self.timer.Stop()
            self.panel.Close()

    def advance(self, point=None):
        b = self.br
        l = self.l
        now = time.monotonic()
        if b.quit and not b.saving.locked():
            self.timer.Stop()
            self.panel.Close()
            return
        pt = point if point is not None else l.F.Cursor.Position
        if self.drag:
            if l.F.Control.MouseButtons != l.F.MouseButtons.Left:
                self.up()
                return
            l.move(pt.X - self.drag[0], pt.Y - self.drag[1])
            l.paint(b.mood.pose)
            return
        if now >= self.next_check:
            self.next_check = now + 1.5
            old = (l.x, l.y)
            l.blink = b.settings.get("blink", True)
            l.resize(b.settings["size"])
            if old != (l.x, l.y):
                l.pose = None
        l.paint(b.mood.sample(now, *(b.sample or (None, 0))))
        on = l.hit(pt.X, pt.Y)
        if b.dismiss:
            b.dismiss = False
            self.suppress = on
            self.hide()
            return
        if not on:
            self.suppress = False
        if self.suppress or (self.menu and self.menu.Visible):
            return
        if self.panel.Visible:
            if self.due_render and b.latest and not b.check:
                self.panel.browser.webview.CoreWebView2.ExecuteScriptAsync("sync()")
                self.due_render = 0
            if on or self.panel.Bounds.Contains(pt):
                self.last = now
            elif now - self.last > 0.60 and not b.saving.locked():
                self.hide()
        elif on:
            if self.hover is None:
                self.hover = now
            if now - self.hover > 0.19:
                self.last = now
                b.set_visible(True)
                l.glance = max(-1, min(1, (pt.X - l.x) * 2 / l.px - 1))
                l.reveal()
                self.due_render = 1
        else:
            self.hover = None


def run(check=False):
    import webview
    from System import Action

    handle = cp.mutex("pet-check" if check else "pet")
    if not handle:
        return
    if check:
        diagnostic({"state": "loading"})
    br = Monitor(check)

    class Endpoint:
        def dispatch(self, action, data=None):
            return br.dispatch(action, data)

    win = webview.create_window(
        TITLE_EN + " · Conversations",
        html=markup(br.ui),
        js_api=Endpoint(),
        width=456,
        height=620,
        min_size=(300, 320),
        frameless=True,
        resizable=False,
        easy_drag=False,
        on_top=True,
        hidden=True,
        background_color="#141310"
        if (br.ui.get("windowsMode") if br.ui.get("theme") == "system" else br.ui.get("theme")) == "dark"
        else "#F5F3EE",
        zoomable=False,
        text_select=False,
    )
    box = []

    def close(*args):
        if box:
            box.pop().stop()

    def launch():
        try:

            def create():
                c = Companion(win, br)
                box.append(c)
                win.native.FormClosed += close
                if not check:
                    c.start()

            win.events.loaded.wait(18)
            if not win.native:
                raise RuntimeError("Native window unavailable")
            win.native.Invoke(Action(create))
            if check:
                for i in range(58):
                    if br.ready and win.evaluate_js("window.inspectPet().rows===1"):
                        break
                    time.sleep(0.15)
                d = win.evaluate_js("window.inspectPet()") or {}
                d.update(
                    ready=br.ready,
                    js=win.evaluate_js(
                        '({error:window.issue, bridge:!!window.pywebview?.api?.dispatch,notice:document.getElementById("notice").textContent,visible:document.visibilityState})'
                    ),
                )

                import zlib

                layer = box[0].l

                def frame(k, stamp):
                    start = time.monotonic()
                    sent = False

                    def try_frame():
                        nonlocal sent
                        if not sent:
                            sent = layer.paint(k, stamp)
                        else:
                            layer.present()

                    while time.monotonic() - start < 3:
                        win.native.Invoke(Action(try_frame))
                        if sent and layer.presented == layer.requested:
                            return zlib.crc32(layer.raw)
                        time.sleep(0.005)
                    raise RuntimeError("Frame timeout " + str(layer.seq.value))

                unique = {}
                start = time.monotonic()
                for num, k in enumerate(SPRITES):
                    hashes = [frame(k, num * 6 + t) for t in (0, 1.55, 1.87, 2.24, 2.55)]
                    unique[k] = len(set(hashes[1:]))
                    assert unique[k] == 4 and not layer.hit(layer.x, layer.y)
                d["sizes"] = []
                for n in (104, 168, 208, 136):
                    win.native.Invoke(Action(lambda: layer.resize(n)))
                    frame("stand", 97 + n / 1000)
                    assert layer.raw and len(layer.raw) == layer.px * layer.px * 4
                    d["sizes"].append(layer.px)
                frame("stand", 98)
                frame("stand", 100)
                d.update(
                    animated=len(unique),
                    distinct=min(unique.values()),
                    frames=layer.frames,
                    seconds=round(time.monotonic() - start, 2),
                )
                layer.clock = time.monotonic() - 100
                # Run the real WinForms clock with the dashboard still hidden.
                baseline = layer.frames
                start = time.monotonic()
                win.native.Invoke(Action(lambda: box[0].timer.Start()))
                time.sleep(2.2)
                win.native.Invoke(Action(lambda: box[0].timer.Stop()))
                d["hiddenFPS"] = round((layer.frames - baseline) / (time.monotonic() - start), 1)
                assert d["hiddenFPS"] >= 12, d["hiddenFPS"]

                def test():
                    from pet_layer import LAYERED, getstyle

                    l = layer
                    d.update(
                        poses=len(unique),
                        width=l.px,
                        layered=bool(getstyle(l.h, -20) & LAYERED),
                        hidden=not win.native.Visible,
                    )
                    c = box[0]
                    # Exercise the actual show/hide paths without moving the user's cursor or displaying test data.
                    win.native.Opacity = 0
                    l.paint("stand")
                    entry = l.Point(l.x + l.px // 2, l.y + l.px // 2)
                    assert l.hit(entry.X, entry.Y)
                    from pet_layer import user

                    old = user.GetForegroundWindow()
                    c.advance(entry)
                    c.hover = time.monotonic() - 1
                    c.advance(entry)
                    d["nonActivating"] = bool(old == user.GetForegroundWindow())
                    d["surface"] = bool(user.IsWindowVisible(l.h))
                    assert d["surface"]
                    d["hover"] = bool(win.native.Visible)
                    c.last = 0
                    c.advance(l.Point(win.native.Left + 15, win.native.Top + 15))
                    d["inPanel"] = bool(win.native.Visible)

                win.native.Invoke(Action(test))
                time.sleep(0.22)
                d["visibleWeb"] = win.evaluate_js(
                    "({state:document.visibilityState,w:innerWidth,h:innerHeight,rows:window.inspectPet().rows})"
                )

                def leave():
                    c = box[0]
                    l = c.l
                    c.last = 0
                    c.advance(l.Point(-99999, -99999))
                    d["away"] = not win.native.Visible
                    assert d["hover"] and d["inPanel"] and d["away"]

                win.native.Invoke(Action(leave))
                d["state"] = (
                    "ok"
                    if br.ready
                    and d["nonActivating"]
                    and d.get("rows") == 1
                    and d.get("layered")
                    and not d.get("overflow")
                    else "error"
                )
                diagnostic(d)
                time.sleep(0.25)
                win.destroy()
        except Exception:
            if check:
                diagnostic({"state": "error", "reason": traceback.format_exc()})
            else:
                log_error()
            win.destroy()

    try:
        webview.start(
            launch,
            gui="edgechromium",
            debug=False,
            http_server=False,
            private_mode=True,
            icon=str(BASE / "desk.ico"),
        )
    finally:
        br.stop.set()
        br.wake.set()
        cp.close(handle)
