"""DPI aware, per-pixel-alpha Windows surface, separate from the hidden dashboard."""

import ctypes as ct
import json
import time
from ctypes import wintypes as w

from companion import api

user = ct.WinDLL("user32", use_last_error=True)
gdi = ct.WinDLL("gdi32", use_last_error=True)


class Header(ct.Structure):
    _fields_ = [
        ("size", w.DWORD),
        ("width", w.LONG),
        ("height", w.LONG),
        ("planes", w.WORD),
        ("bpp", w.WORD),
        ("compression", w.DWORD),
        ("length", w.DWORD),
        ("x", w.LONG),
        ("y", w.LONG),
        ("color", w.DWORD),
        ("used", w.DWORD),
    ]


class Blend(ct.Structure):
    _fields_ = [
        ("op", ct.c_ubyte),
        ("flags", ct.c_ubyte),
        ("opacity", ct.c_ubyte),
        ("alpha", ct.c_ubyte),
    ]


getstyle = api(user, "GetWindowLongW", w.LONG, w.HWND, ct.c_int)
setstyle = api(user, "SetWindowLongW", w.LONG, w.HWND, ct.c_int, w.LONG)
pos = api(user, "SetWindowPos", w.BOOL, w.HWND, w.HWND, ct.c_int, ct.c_int, ct.c_int, ct.c_int, w.UINT)
dpi = api(user, "GetDpiForWindow", w.UINT, w.HWND)
make_dc = api(gdi, "CreateCompatibleDC", w.HDC, w.HDC)
make_map = api(
    gdi,
    "CreateDIBSection",
    w.HANDLE,
    w.HDC,
    ct.POINTER(Header),
    w.UINT,
    ct.POINTER(w.LPVOID),
    w.HANDLE,
    w.DWORD,
)
select = api(gdi, "SelectObject", w.HANDLE, w.HDC, w.HANDLE)
free_map = api(gdi, "DeleteObject", w.BOOL, w.HANDLE)
free_dc = api(gdi, "DeleteDC", w.BOOL, w.HDC)
update = api(
    user,
    "UpdateLayeredWindow",
    w.BOOL,
    w.HWND,
    w.HDC,
    ct.POINTER(w.POINT),
    ct.POINTER(w.SIZE),
    w.HDC,
    ct.POINTER(w.POINT),
    w.DWORD,
    ct.POINTER(Blend),
    w.DWORD,
)
TOPMOST = -1
NOACTIVATE = 0x08000000
TOOL = 0x80
LAYERED = 0x80000


def clamp(x, y, length, area):
    return (max(area.Left, min(x, area.Right - length)), max(area.Top, min(y, area.Bottom - length)))


def panel_at(x, y, px, area, scale):
    gap = round(scale * 9)
    w = min(round(456 * scale), area.Width - 2 * gap)
    h = min(round(620 * scale), area.Height - 2 * gap)
    left = x - w - gap if x - area.Left >= w + gap else x + px + gap
    if left + w > area.Right and y > area.Top + h:
        left = x + (px - w) // 2
        top = y - gap - h
    else:
        top = y + px - h
    return max(area.Left, min(left, area.Right - w)), max(area.Top, min(top, area.Bottom - h)), w, h


class Layer:
    def __init__(self, panel, size, xy=None, check=False):
        import System.Windows.Forms as F
        from System.Drawing import Point

        self.F, self.Point, self.panel, self.check = F, Point, panel, check
        f = self.f = F.Form()
        f.Text = "Codex Config Manager · Desktop Pet"
        f.FormBorderStyle = getattr(F.FormBorderStyle, "None")
        f.StartPosition = F.FormStartPosition.Manual
        f.ShowInTaskbar = False
        f.TopMost = True
        f.AutoScaleMode = getattr(F.AutoScaleMode, "None")
        self.h = f.Handle.ToInt64()
        setstyle(self.h, -20, getstyle(self.h, -20) | LAYERED | TOOL | NOACTIVATE)
        self.size = size
        self.px = 0
        self.core = panel.browser.webview.CoreWebView2
        self.shared = None
        self.dc = None
        self.raw = None
        self.frames = 0
        self.blink = True
        self.glance = None
        self.clock = time.monotonic()
        self.last_request = 0.0
        self.pose = None
        if xy is not None:
            a = F.Screen.FromPoint(Point(*xy)).WorkingArea
            self.x, self.y = xy
        else:
            a = F.Screen.PrimaryScreen.WorkingArea
            self.x, self.y = a.Right - 40, a.Bottom - 34
        pos(self.h, TOPMOST, self.x, self.y, 1, 1, 0x10)
        self.resize(size, a, xy is None)
        self.ph = self.panel.Handle.ToInt64()
        setstyle(self.ph, -20, (getstyle(self.ph, -20) | TOOL) & ~0x40000)

    def area(self):
        return self.F.Screen.FromPoint(
            self.Point(self.x + self.px // 2, self.y + self.px // 2)
        ).WorkingArea

    def resize(self, size, a=None, initial=False):
        self.size = size
        new = round(size * (dpi(self.h) or 96) / 96)
        if new != self.px:
            self.x += self.px - new if initial else (self.px - new) // 2
            self.y += self.px - new
            self.px = new
            self.allocate()
            self.pose = None
        self.x, self.y = clamp(self.x, self.y, new, a or self.area())

    def release(self):
        if self.dc:
            select(self.dc, self.old)
            free_map(self.bitmap)
            free_dc(self.dc)
            self.dc = None
        if self.shared:
            self.shared.Close()
            self.shared = None

    def allocate(self):
        from Microsoft.Web.WebView2.Core import CoreWebView2SharedBufferAccess

        self.release()
        n = self.px
        self.raw = None
        self.length = n * n * 4
        self.shared = self.core.Environment.CreateSharedBuffer(self.length + 4)
        self.base = self.shared.Buffer.ToInt64()
        self.seq = ct.c_uint32.from_address(self.base)
        self.seq.value = 0
        self.requested = 1
        self.presented = 1
        self.last_request = time.monotonic()
        self.bits = w.LPVOID()
        self.dc = make_dc(None)
        if not self.dc:
            raise ct.WinError(ct.get_last_error())
        info = Header(ct.sizeof(Header), n, -n, 1, 32)
        self.bitmap = make_map(self.dc, ct.byref(info), 0, ct.byref(self.bits), None, 0)
        if not self.bitmap:
            free_dc(self.dc)
            self.dc = None
            raise ct.WinError(ct.get_last_error())
        self.old = select(self.dc, self.bitmap)
        self.core.PostSharedBufferToScript(
            self.shared,
            CoreWebView2SharedBufferAccess.ReadWrite,
            json.dumps(dict(role="companion", width=n)),
        )

    def present(self):
        seq = self.seq.value
        if seq == 0xFFFFFFFF:
            raise RuntimeError("Canvas rendering failed")
        if seq != self.requested or seq == self.presented:
            return False
        self.presented = seq
        ct.memmove(self.bits, self.base + 4, self.length)
        self.raw = (ct.c_ubyte * self.length).from_address(self.bits.value)
        if not update(
            self.h,
            None,
            w.POINT(self.x, self.y),
            w.SIZE(self.px, self.px),
            self.dc,
            w.POINT(0, 0),
            0,
            Blend(0, 0, 0 if self.check else 255, 1),
            2,
        ):
            raise ct.WinError(ct.get_last_error())
        self.frames += 1
        if not self.f.Visible:
            pos(self.h, TOPMOST, self.x, self.y, self.px, self.px, 0x50)
        return True

    def paint(self, pose, stamp=None):
        now = time.monotonic()
        self.present()
        if self.seq.value != self.requested:
            if now - self.last_request > 4:
                self.allocate()
            return False
        if stamp is None and self.pose == pose and now - self.last_request < 0.028:
            return False
        self.last_request = now
        self.pose = pose
        self.requested += 1
        self.core.PostWebMessageAsJson(
            json.dumps(
                dict(
                    role="frame",
                    blink=self.blink,
                    glance=self.glance,
                    seq=self.requested,
                    pose=pose,
                    time=stamp if stamp is not None else now - self.clock,
                )
            )
        )
        self.glance = None
        return True

    def hit(self, x, y):
        dx, dy = x - self.x, y - self.y
        return bool(
            self.raw
            and 0 <= dx < self.px
            and 0 <= dy < self.px
            and self.raw[4 * (dy * self.px + dx) + 3] > 24
        )

    def move(self, x, y):
        a = self.F.Screen.FromPoint(self.Point(x + self.px // 2, y + self.px // 2)).WorkingArea
        self.x, self.y = clamp(x, y, self.px, a)
        pos(self.h, TOPMOST, self.x, self.y, self.px, self.px, 0x10)

    def reveal(self):
        x, y, width, height = panel_at(self.x, self.y, self.px, self.area(), (dpi(self.h) or 96) / 96)
        style = getstyle(self.ph, -20)
        setstyle(self.ph, -20, style | NOACTIVATE)
        try:
            self.panel.SetBounds(x, y, width, height)
            user.ShowWindow(w.HWND(self.ph), 4)
            pos(self.ph, TOPMOST, x, y, width, height, 0x50)
        finally:
            setstyle(self.ph, -20, style)

    def dispose(self):
        self.f.Dispose()
        self.release()
