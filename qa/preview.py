"""EXE frontend rendered with sample project names and mock paths. Never touches real settings."""

from screen import *

with tempfile.TemporaryDirectory(dir=qa / "tmp") as tmp, sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    suite = Suite(Path(tmp))
    page = suite.page(b, 1370, 882, 2)
    page.evaluate("""()=> {
      const r=data.rows.find(r=>r.key===entry.key)
      data.rows.find(x=>x.name==='Paper Notes').name='Paper Notes'
      r.name='Atlas Studio';r.path='D:\\\\Projects\\\\Atlas Studio';r.config=r.path+'\\\\.codex\\\\config.toml'
      cur.notes=[];cur.lock=['gpt-6.3-astra','max'];cur.guardKind='python'
      cur.local[N]=8;r.summary.n=8
      const items=[['Design System',4],['Research Lab',0],['Media Workspace',2]]
      for (const [name,n] of items)data.rows.push({name,group:'project',key:'demo-'+n,exists:true,file:!!n,path:'D:\\\\Projects\\\\'+name,summary:{n}})
      scanTime='10:24';sidebar();content(true)
    }""")
    page.wait_for_timeout(350)
    assert not examine(page)
    page.screenshot(path=qa / "preview-zh.png")
    page.screenshot(path=qa / "preview-zh-small.png", scale="css")
    page.locator('[data-lang="en"]').click()
    page.locator('[data-act="theme"]').click()
    page.wait_for_timeout(350)
    assert not examine(page)
    page.screenshot(path=qa / "preview-en.png")
    page.screenshot(path=qa / "preview-en-small.png", scale="css")
    page.locator('[data-act="presets"]').click()
    page.wait_for_timeout(250)
    page.screenshot(path=qa / "presets-en.png")
    page.screenshot(path=qa / "presets-en-small.png", scale="css")
    page.locator('dialog [data-act="close"]').first.click()
    page.locator('[data-lang="zh"]').click()
    page.locator('[data-act="theme"]').click()
    page.locator('[data-act="guide"]').click()
    page.wait_for_timeout(200)
    page.screenshot(path=qa / "tutorial-zh.png")
    page.screenshot(path=qa / "tutorial-zh-small.png", scale="css")
    print("previews", page.viewport_size, page.evaluate("window.devicePixelRatio"), len(suite.errors))
    b.close()
