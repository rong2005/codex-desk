"""EXE frontend rendered with sample project names and mock paths. Never touches real settings."""

from screen import *

with tempfile.TemporaryDirectory(dir=qa / "tmp") as tmp, sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    suite = Suite(Path(tmp))
    page = suite.page(b, 1370, 882, 2)
    page.evaluate("""()=> {
      prefs.theme="light";scaleUI();const r=data.rows.find(r=>r.key===entry.key)
      data.rows.find(x=>x.name==='Paper Notes').name='Paper Notes'
      r.name='Atlas Studio';r.path='D:\\\\Projects\\\\Atlas Studio';r.config=r.path+'\\\\.codex\\\\config.toml'
      cur.notes=[];cur.lock=['gpt-6.3-astra','max'];cur.guardKind='python'
      cur.local[N]=8;r.summary.n=8
      const items=[['Design System',4],['Research Lab',0],['Media Workspace',2]]
      for (const [name,n] of items)data.rows.push({name,group:'project',key:'demo-'+n,exists:true,file:!!n,path:'D:\\\\Projects\\\\'+name,summary:{n}})
      scanTime='10:24';sidebar();content(true)
    }""")

    # Every illustrated screen uses only the same isolated Atlas Studio fixture.
    def choose_style(mode, palette, tab_name="model"):
        page.evaluate(
            """([mode,palette,section])=>{
            prefs.theme=mode;prefs.palette=palette;tab=section
            scaleUI();sidebar();content(true)
        }""",
            [mode, palette, tab_name],
        )
        page.wait_for_timeout(100)

    def shot(name):
        page.mouse.move(1,1)
        assert not examine(page)
        assert not any(
            k in page.locator("body").inner_text()
            for k in ("DONT_EXPOSE", "AppData", "Users", "testhome")
        )
        page.screenshot(path=qa / f"{name}.png", animations="disabled")
        page.screenshot(path=qa / f"{name}-small.png", scale="css", animations="disabled")

    choose_style("dark", "gold")
    shot("gold-dark")
    choose_style("system", "gold")
    page.locator('[data-act="theme"]').click()
    page.wait_for_selector("#appearanceDefault")
    page.wait_for_timeout(150)
    shot("appearance-zh")
    page.locator("dialog").screenshot(path=qa / "palette-zh.png", animations="disabled")
    page.locator("dialog").screenshot(
        path=qa / "palette-zh-small.png", scale="css", animations="disabled"
    )
    page.locator("#appearanceCancel").click()
    choose_style("light", "clay", "files")
    shot("files-clay")
    choose_style("dark", "silver", "review")
    page.set_viewport_size({"width":1370,"height":1430})
    page.wait_for_timeout(150)
    shot("review-silver")
    page.set_viewport_size({"width":1370,"height":882})
    choose_style("light", "rose")
    page.locator('[data-act="presets"]').click()
    shot("presets-rose")
    page.locator('dialog [data-act="close"]').first.click()
    choose_style("dark", "walnut")
    from unittest import mock

    import companion

    with mock.patch.object(
        companion,
        "config",
        return_value=dict(
            show=True, follow=True, size=136, private=False, blink=True, detected=True, monitor=True
        ),
    ):
        page.locator('[data-act="pet"]').click()
        page.wait_for_function('!!document.getElementById("petPic")?.dataset.rendered')
        shot("pet-walnut")
        page.locator('dialog [data-act="close"]').first.click()
    choose_style("light", "gold")
    page.wait_for_timeout(150)
    assert not examine(page)
    page.screenshot(path=qa / "preview-zh.png")
    page.screenshot(path=qa / "preview-zh-small.png", scale="css")
    page.locator('[data-lang="en"]').click()
    page.evaluate("prefs.theme='dark';scaleUI();header()")
    page.wait_for_timeout(350)
    assert not examine(page)
    page.screenshot(path=qa / "preview-en.png")
    page.screenshot(path=qa / "preview-en-small.png", scale="css")
    page.locator('[data-act="theme"]').click()
    page.locator('[data-palette-key="garnet"]').click()
    page.locator("dialog").screenshot(path=qa / "palette-en.png", animations="disabled")
    page.locator("#appearanceCancel").click()
    page.locator('[data-act="presets"]').click()
    page.wait_for_timeout(250)
    page.screenshot(path=qa / "presets-en.png")
    page.screenshot(path=qa / "presets-en-small.png", scale="css")
    page.locator('dialog [data-act="close"]').first.click()
    page.locator('[data-lang="zh"]').click()
    page.evaluate("prefs.theme='light';scaleUI();header()")
    page.locator('[data-act="guide"]').click()
    page.wait_for_timeout(200)
    page.screenshot(path=qa / "tutorial-zh.png")
    page.screenshot(path=qa / "tutorial-zh-small.png", scale="css")
    print("previews", page.viewport_size, page.evaluate("window.devicePixelRatio"), len(suite.errors))
    b.close()
