from types import SimpleNamespace
from unittest import mock

from playwright.sync_api import sync_playwright
from tests import *

qa = app / "qa"


class Suite:
    def __init__(self, root):
        self.c, self.pro, self.blank = fixture(root)
        self.br = Bridge(self.c)
        self.pick = None
        self.copied = []
        self.br._window = SimpleNamespace(
            create_file_dialog=lambda *args, **kwargs: [self.pick] if self.pick else None,
            set_title=lambda s: None,
        )
        self.history = root / "Codex" / "2026-12-31" / "new-chat"
        self.history.mkdir(parents=True)
        self.manual = root / "New project 新增"
        self.manual.mkdir()
        self.deep = root / "Search root"
        (self.deep / "Sample A" / ".git").mkdir(parents=True)
        bad = self.deep / "Invalid CFG" / ".codex"
        bad.mkdir(parents=True)
        (bad / "config.toml").write_text('omitted="never show this"\n[x\n', "utf8")
        con = sqlite3.connect(self.c.home / "state_5.sqlite")
        con.execute("create table threads(cwd text)")
        con.executemany(
            "insert into threads(cwd) values(?)",
            [(str(self.pro),), (str(self.pro).upper(),), (str(self.blank),), (str(self.history),)],
        )
        con.commit()
        con.close()
        con = sqlite3.connect(self.c.home / ".codex-global-state.sqlite")
        con.execute("create table settings (key text, value text)")
        con.execute(
            "insert into settings values(?,?)",
            (
                "local-projects",
                json.dumps(
                    [
                        dict(name="Atlas Studio", rootPaths=[str(self.pro)]),
                        dict(name="Paper Notes", rootPaths=[str(self.blank)]),
                    ]
                ),
            ),
        )
        con.commit()
        con.close()
        self.errors = []
        self.calls = []

    def handle(self, act, a=None):
        self.calls.append(act)
        with mock.patch("os.startfile", side_effect=lambda f, *x: self.copied.append(f)):
            r = self.br.dispatch(act, a)
        assert "DONT_EXPOSE" not in str(r)
        return r

    def page(self, browser, w, h, dpr=1):
        page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
        page.set_default_timeout(4200)
        page.on("pageerror", lambda err: self.errors.append(str(err)))
        page.expose_function("desk_send", self.handle)
        page.set_content(markup())
        page.evaluate("window.pywebview={api:{dispatch:window.desk_send}};init()")
        page.wait_for_selector("#parallel")
        return page


def examine(page):
    return page.evaluate("""()=>{
    const a=[]
    for(let s of ['#desk','#viewport','#content','.panel','dialog[open] .modalBody','#heading','#foot','#sidebottom','#tabs','#brand','.brandName','.captionText','.role','.petHero','.modelIntro','.setting','.appearanceBtn','.modeStrip','.schemeGrid','.scheme','.schemeCaption','.modeTile','#customBox','.pickPair','.grid','.sectionHead','.modalTitle','.modalFoot','.hero .row','.primary','.langswitch','.rulerow','.sizeList','.historyRow']){
      for(let el of document.querySelectorAll(s)){
       if(el.clientWidth>0 && el.scrollWidth>el.clientWidth+3)a.push([s,el.scrollWidth,el.clientWidth])
      }
    }
    const f=document.getElementById('foot').getBoundingClientRect()
    if(f.bottom>innerHeight+2 || f.right>innerWidth+2)a.push(['outside',f.bottom,innerHeight,f.right,innerWidth])
    return a
    }""")


def wait(page, test):
    for _ in range(85):
        if page.evaluate(test):
            return
        page.wait_for_timeout(50)
    raise AssertionError(test)


def run():
    sizes = [
        (1363, 808, 1.75),
        (1440, 940, 1),
        (1280, 800, 1.25),
        (1240, 800, 1.5),
        (1920, 1080, 2),
        (1450, 810, 2.5),
        (960, 665, 1.5),
        (724, 525, 1),
    ]
    if "--short" in sys.argv:
        sizes = sizes[:2] + sizes[-1:]
    errors = []
    with tempfile.TemporaryDirectory(dir=qa / "tmp") as tmp, sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        suite = Suite(Path(tmp))
        for w, h, dpr in sizes:
            page = suite.page(browser, w, h, dpr)
            for lang in ["zh", "en"]:
                for zoom in [100, 110, 125, 150, 90, 140]:
                    page.evaluate(
                        '([lang,zoom])=>{prefs.lang=lang;prefs.zoom=zoom;scaleUI();sidebar();tab="model";content(true)}',
                        [lang, zoom],
                    )
                    if zoom == 100 and (
                        (w == 1363 and lang == "zh")
                        or (w == 1440 and lang == "en")
                        or (w == 724 and lang == "en")
                        or (w == 1920 and lang == "zh")
                    ):
                        page.screenshot(path=qa / f"{lang}-{w}.png")
                    for section in ["model", "files", "review", "help", "presets", "size", "appearance"]:
                        if section not in ["model", "files", "review"]:
                            page.evaluate(
                                {
                                    "help": "help()",
                                    "presets": "presets()",
                                    "size": "zoomBox()",
                                    "appearance": "Appearance.open()",
                                }[section]
                            )
                        else:
                            page.evaluate("(k)=>{tab=k;content(true)}", section)
                        res = examine(page)
                        if res:
                            errors.append([w, h, dpr, lang, zoom, section, res])
                        if page.evaluate("dlg.open"):
                            page.evaluate("close()")
            print("tested", w, h, dpr, "overflow cases", len(errors), flush=True)
            page.close()
        browser.close()
        report = dict(
            sizes=sizes,
            lang=2,
            zooms=6,
            screens=7,
            checks=len(sizes) * 84,
            overflows=errors,
            js=suite.errors,
        )
        (qa / "layout.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=1), encoding="utf8"
        )
        print("overflows", len(errors), "examples", errors[:5], suite.errors[:2])
        assert not suite.errors


if __name__ == "__main__":
    run()
