"""Read-only Windows appearance detection and display preferences shared by both windows."""

import ctypes
import json
import re
import winreg

from core import json_read

PREFS_FILE = "ui-v4.json"

PERSONALIZE = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"
THEMES = ("system", "light", "dark")
PALETTES = ("gold", "silver", "walnut", "clay", "garnet", "rose", "custom")
DEFAULT_COLOR = "#AC7745"


def windows_mode():
    """The Windows app preference can differ from the taskbar preference."""
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, PERSONALIZE, 0, winreg.KEY_READ) as k:
            for item in ("AppsUseLightTheme", "SystemUsesLightTheme"):
                try:
                    value, kind = winreg.QueryValueEx(k, item)
                except OSError:
                    continue
                if kind == winreg.REG_DWORD and value in (0, 1):
                    return "light" if value else "dark"
    except OSError:
        pass
    # WebView2 will use prefers-color-scheme in this case.
    return None


def options(d):
    if not isinstance(d, dict):
        d = {}
    color = d.get("customColor")
    return dict(
        lang="en" if d.get("lang") == "en" else "zh",
        theme=d["theme"] if d.get("theme") in THEMES else "system",
        palette=d["palette"] if d.get("palette") in PALETTES else "gold",
        customColor=color.upper()
        if isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color)
        else DEFAULT_COLOR,
        zoom=d.get("zoom") if d.get("zoom") in (90, 100, 110, 125, 140, 150) else 100,
        hint=d.get("hint", True) is not False,
    )


def load_settings(store):
    """Keep old windows independent. Legacy prefs did not offer a system mode."""
    saved = json_read(store / PREFS_FILE, None)
    if isinstance(saved, dict):
        return options(saved)
    legacy = json_read(store / "ui-v3.json", {})
    if not isinstance(legacy, dict):
        legacy = {}
    return options({k: legacy[k] for k in ("lang", "zoom", "hint") if k in legacy})


def appearance(d):
    p = options(d)
    return {k: p[k] for k in ("lang", "theme", "palette", "customColor")} | {
        "windowsMode": windows_mode()
    }


def prepare(html, d):
    # Only validated public settings can reach the inline boot script.
    return html.replace("@@appearance-boot@@", json.dumps(appearance(d), ensure_ascii=True))


def dark_title(window, dark):
    """Use a dark caption only for our own WinForms window. Ignore unsupported OS builds."""
    try:
        if window is None or window.native is None or not window.native.IsHandleCreated:
            return False
        h = ctypes.c_void_p(window.native.Handle.ToInt64())
        flag = ctypes.c_int(1 if dark else 0)
        for attribute in (20, 19):
            if (
                ctypes.windll.dwmapi.DwmSetWindowAttribute(
                    h, attribute, ctypes.byref(flag), ctypes.sizeof(flag)
                )
                == 0
            ):
                return True
    except (OSError, AttributeError, ValueError):
        pass
    return False
