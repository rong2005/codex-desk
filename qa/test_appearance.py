"""Exercise the live appearance controls without changing Windows personalization."""

import tempfile
from pathlib import Path
from unittest import mock

from playwright.sync_api import sync_playwright
from screen import Suite, examine, qa, wait
from test_pet_ui import demo

import appearance
import companion
import petwindow
from desk import Bridge


def registry():
    assert appearance.options({})["theme"] == "system"
    assert appearance.options(
        {"theme": {}, "palette": [], "customColor": "</script>"}
    ) == appearance.options({})
    for mode in ("dark", "light", "system"):
        assert appearance.options(dict(theme=mode))["theme"] == mode
    with (
        mock.patch.object(appearance.winreg, "OpenKey") as k,
        mock.patch.object(appearance.winreg, "QueryValueEx") as query,
    ):
        for app, taskbar, want in [
            (0, 1, "dark"),
            (1, 0, "light"),
            (None, 0, "dark"),
            (None, 1, "light"),
            (None, None, None),
        ]:

            def value(key, name):
                v = app if name == "AppsUseLightTheme" else taskbar
                if v is None:
                    raise FileNotFoundError()
                return v, appearance.winreg.REG_DWORD

            query.side_effect = value
            assert appearance.windows_mode() == want
            assert k.call_args.args[-1] == appearance.winreg.KEY_READ
    with mock.patch.object(appearance.winreg, "OpenKey", side_effect=PermissionError()):
        assert appearance.windows_mode() is None


CONTRAST = """()=>{
 const lows={text:100,primary:100},fails=[]
 let count=0
 const T=DeskTheme
 for(const key of [...Object.keys(T.schemes),'custom']) for(const mode of ['dark','light']){
    for(const v of key==='custom'?['#000000','#FFFFFF','#FFFF00','#FF0000','#123456','#FFEECC','#A97845','#00FFEE']:['#AC7745']){
        const p=T.tokens(key,mode,v)
        const tests=[['ink','paper'],['hint','canvas'],['hint','paper'],['hint','side'],['soft','paper'],['accent','tint'],['accent','paper'],['accent','wash'],['accent','side'],['good','okbg'],['warn','gold'],['red','bad'],['on-button','button'],['on-button','button-hover'],['toast-text','toast-bg']]
        for(const [fg,bg] of tests){
            let ratio=T.ratio(p[fg],p[bg])
            const group=fg==='on-button'?'primary':'text'
            if(ratio<lows[group])lows[group]=ratio
            if(!Number.isFinite(ratio)||ratio<4.5)fails.push([key,mode,v,fg,bg,ratio])
            count++
        }
    }
 }
 return {lows,fails,count}
}"""


def run(browser, d):
    old = d / "old-version"
    old.mkdir()
    v3 = old / "ui-v3.json"
    v3.write_text('{"lang":"en","theme":"light","hint":false,"zoom":125}', encoding="utf8")
    opts = appearance.load_settings(old)
    assert (
        opts["lang"] == "en" and not opts["hint"] and opts["zoom"] == 125 and opts["theme"] == "system"
    )
    assert not (old / appearance.PREFS_FILE).exists() and v3.exists()
    system = ["dark"]
    with mock.patch.object(appearance, "windows_mode", side_effect=lambda: system[0]):
        suite = Suite(d)
        before = (suite.pro / ".codex/config.toml").read_bytes()
        page = suite.page(browser, 1363, 808, 1.25)

        def mode():
            return page.evaluate("document.documentElement.dataset.mode")

        def active():
            return page.evaluate("document.documentElement.dataset.palette")

        def open_picker():
            page.locator('[data-act="theme"]').click()
            page.wait_for_selector("#applyAppearance")

        def click(sel):
            page.locator(sel).click()

        def apply():
            click("#applyAppearance")
            wait(page, "!dlg.open&&!op")

        assert mode() == "dark" and active() == "gold" and page.evaluate("prefs.theme==='system'")
        con = page.evaluate(CONTRAST)
        print("Text and button contrast", con)
        assert not con["fails"]
        click('[data-act="setN"][data-num="8"]')
        assert page.evaluate("dirty&&val(N)===8")
        open_picker()
        assert page.locator("[data-ui-mode=system]").get_attribute("aria-pressed") == "true"
        for theme in ["light", "dark"]:
            click("[data-ui-mode=" + theme + "]")
            for k in appearance.PALETTES[:-1]:
                click("[data-palette-key=" + k + "]")
                assert mode() == theme and active() == k
                assert not examine(page)
        page.keyboard.press("Escape")
        wait(page, "!dlg.open")
        assert mode() == "dark" and active() == "gold"
        open_picker()
        click("[data-ui-mode=light]")
        click("[data-palette-key=clay]")
        click("#appearanceCancel")
        assert mode() == "dark" and active() == "gold"
        # Simulate the Windows broadcast, then the timer fallback.
        system[0] = "light"
        page.evaluate("DeskTheme.media.dispatchEvent(new Event('change'))")
        wait(page, "document.documentElement.dataset.mode==='light'")
        system[0] = "dark"
        page.wait_for_function("document.documentElement.dataset.mode==='dark'", timeout=4400)
        open_picker()
        click("[data-ui-mode=light]")
        click("[data-palette-key=rose]")
        apply()
        assert mode() == "light" and active() == "rose"
        page.evaluate("Appearance.readSystem()")
        assert mode() == "light"
        assert page.evaluate("dirty&&val(N)===8")
        assert Bridge(suite.c).dispatch("prefs")["value"]["palette"] == "rose"
        assert companion.ui_prefs(suite.c.store)["theme"] == "light"
        open_picker()
        page.locator("#customHex").fill("zzzzzz")
        assert page.locator("#applyAppearance").is_disabled()
        page.locator("#customHex").fill("ffce99")
        assert page.locator("#applyAppearance").is_enabled() and active() == "custom"
        click("[data-ui-mode=dark]")
        apply()
        stored = Bridge(suite.c).dispatch("prefs")["value"]
        assert (stored["customColor"], stored["theme"], stored["palette"]) == (
            "#FFCE99",
            "dark",
            "custom",
        )
        system[0] = "light"
        page.evaluate("Appearance.readSystem()")
        assert mode() == "dark" and page.evaluate("dirty&&val(N)===8")
        still = suite.page(browser, 1024, 740)
        assert still.evaluate(
            "prefs.customColor==='#FFCE99'&&document.documentElement.dataset.mode==='dark'&&document.documentElement.dataset.palette==='custom'"
        )
        still.close()
        click("[data-lang=en]")
        open_picker()
        page.wait_for_selector("#customHex")
        click("#appearanceDefault")
        assert mode() == "light" and active() == "gold"
        apply()
        assert Bridge(suite.c).dispatch("prefs")["value"]["theme"] == "system"
        # Emulate the WebView media query when neither registry value exists.
        system[0] = None
        page.emulate_media(color_scheme="dark")
        page.evaluate("Appearance.readSystem()")
        wait(page, "document.documentElement.dataset.mode==='dark'")
        page.emulate_media(color_scheme="light")
        wait(page, "document.documentElement.dataset.mode==='light'")
        assert not suite.errors, suite.errors
        assert (suite.pro / ".codex/config.toml").read_bytes() == before
        page.close()
    data = demo("zh")
    data["ui"] = dict(lang="zh", theme="system", palette="silver", windowsMode="dark")
    panel = browser.new_page(viewport=dict(width=456, height=620))
    errors = []
    panel.on("pageerror", lambda e: errors.append(str(e)))
    panel.expose_function("mock", lambda *args: dict(ok=True, value=data))
    panel.set_content(petwindow.markup())
    panel.evaluate("window.pywebview={api:{dispatch:window.mock}};sync()")
    panel.wait_for_selector("[data-root]")
    for k in appearance.PALETTES:
        for theme in ("dark", "light"):
            data["ui"].update(palette=k, windowsMode=theme, customColor="#854912")
            panel.evaluate("sync()")
            assert panel.evaluate(
                "[document.documentElement.dataset.palette, document.documentElement.dataset.mode]"
            ) == [k, theme]
            assert not panel.evaluate("window.inspectPet().overflow")
    assert not errors
    panel.close()
    print(
        "OS detection, live changes, overrides, previews, cancel, reset, HEX validation, persistence, draft and dashboard checks passed."
    )


if __name__ == "__main__":
    registry()
    with tempfile.TemporaryDirectory(dir=qa / "tmp") as tmp, sync_playwright() as pw:
        b = pw.chromium.launch(headless=True)
        try:
            run(b, Path(tmp))
        finally:
            b.close()
