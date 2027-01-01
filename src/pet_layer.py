"""DPI aware, per-pixel-alpha Windows surface, separate from the hidden dashboard."""

import ctypes as ct
from ctypes import wintypes as w
from pathlib import Path

from companion import api
from poses import SPRITES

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


def pixels(pose, px):
    from System.Drawing import Bitmap, Graphics, GraphicsUnit, Rectangle
    from System.Drawing.Drawing2D import InterpolationMode, PixelOffsetMode
    from System.Drawing.Imaging import ImageLockMode, PixelFormat

    sheet, x, y, sw, sh = SPRITES[pose]
    fmt = PixelFormat.Format32bppPArgb
    src = Bitmap(str(Path(__file__).with_name(sheet + ".png")))
    try:
        dst = Bitmap(px, px, fmt)
        try:
            scale = px / 594
            dw, dh = round(sw * scale), round(sh * scale)
            g = Graphics.FromImage(dst)
            try:
                g.InterpolationMode = InterpolationMode.HighQualityBicubic
                g.PixelOffsetMode = PixelOffsetMode.HighQuality
                g.DrawImage(
                    src,
                    Rectangle((px - dw) // 2, px - dh, dw, dh),
                    Rectangle(x, y, sw, sh),
                    GraphicsUnit.Pixel,
                )
            finally:
                g.Dispose()
            lock = dst.LockBits(Rectangle(0, 0, px, px), ImageLockMode.ReadOnly, fmt)
            try:
                if lock.Stride != px * 4:
                    raise ValueError("Unexpected bitmap stride")
                return ct.string_at(lock.Scan0.ToInt64(), px * px * 4)
            finally:
                dst.UnlockBits(lock)
        finally:
            dst.Dispose()
    finally:
        src.Dispose()


def composite(hwnd, x, y, px, raw, opacity=255):
    dc = make_dc(None)
    if not dc:
        raise ct.WinError(ct.get_last_error())
    try:
        bits = w.LPVOID()
        info = Header(ct.sizeof(Header), px, -px, 1, 32)
        bmp = make_map(dc, ct.byref(info), 0, ct.byref(bits), None, 0)
        if not bmp:
            raise ct.WinError(ct.get_last_error())
        try:
            old = select(dc, bmp)
            try:
                ct.memmove(bits, raw, len(raw))
                if not update(
                    hwnd,
                    None,
                    w.POINT(x, y),
                    w.SIZE(px, px),
                    dc,
                    w.POINT(0, 0),
                    0,
                    Blend(0, 0, opacity, 1),
                    2,
                ):
                    raise ct.WinError(ct.get_last_error())
            finally:
                select(dc, old)
        finally:
            free_map(bmp)
    finally:
        free_dc(dc)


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
        f.Text = "Codex Desk · Companion"
        f.FormBorderStyle = getattr(F.FormBorderStyle, "None")
        f.StartPosition = F.FormStartPosition.Manual
        f.ShowInTaskbar = False
        f.TopMost = True
        f.AutoScaleMode = getattr(F.AutoScaleMode, "None")
        self.h = f.Handle.ToInt64()
        setstyle(self.h, -20, getstyle(self.h, -20) | LAYERED | TOOL | NOACTIVATE)
        self.size = size
        self.px = 0
        self.cache = {}
        self.raw = None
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
            self.cache.clear()
            self.pose = None
        self.x, self.y = clamp(self.x, self.y, new, a or self.area())

    def paint(self, pose):
        if self.pose == pose:
            return
        if pose not in self.cache:
            self.cache[pose] = pixels(pose, self.px)
        self.raw = self.cache[pose]
        self.pose = pose
        composite(self.h, self.x, self.y, self.px, self.raw, 0 if self.check else 255)
        if not self.f.Visible:
            pos(self.h, TOPMOST, self.x, self.y, self.px, self.px, 0x50)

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
        self.cache.clear()
