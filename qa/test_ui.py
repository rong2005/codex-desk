from screen import *
import re

flows = []


def check(name):
    flows.append(name)
    print("PASS", name, flush=True)


def click(act):
    page.locator('[data-act="' + act + '"]').first.click()


def loc(s):
    return page.locator(s).first


def field(s):
    return loc('select[data-field="' + s + '"],input[data-field="' + s + '"]')


def tab(k):
    loc('[data-tab="' + k + '"]').click()


def findscope(k):
    page.locator('[data-key="' + k + '"]').first.click()
    wait(page, 'cur!==null&&!spin&&!op&&entry.key==="' + k + '"')


def modal(k):
    wait(page, 'dlg.open&&dialogType==="' + k + '"&&!op')


def saved():
    wait(page, "!op&&!spin&&!dirty&&!!cur")
    if page.evaluate("dlg.open"):
        click("close")


def lang(k):
    page.locator('[data-lang="' + k + '"]').click()
    wait(page, 'document.documentElement.lang.startsWith("' + k + '")')


def revert():
    click("history")
    modal("history")
    click("restore")
    modal("preview")
    click("apply")
    saved()


def save():
    click("preview")
    modal("preview")
    click("apply")
    saved()


def txt(k, v):
    field(k).fill(str(v))
    field(k).blur()


def english():
    strings = page.evaluate(
        """()=>{const q=document.querySelector('dialog[open]')||document.body;return [q.innerText,...[...q.querySelectorAll('[title],[aria-label],[placeholder]')].flatMap(e=>[e.title,e.getAttribute('aria-label'),e.placeholder])].filter(Boolean).join('\\n')}"""
    )
    raw = (
        strings.replace("中文", "")
        .replace("语言", "")
        .replace("工作区", "")
        .replace("毕业设计 验证", "")
        .replace("无配置", "")
    )
    bad = [s[:130] for s in raw.splitlines() if re.search("[\u3400-\u9fff]", s)]
    assert not bad, bad[:4]


def go():
    p = s.pro
    b = s.blank
    A = key_for(p)
    B = key_for(b)
    cfg = p / ".codex/config.toml"
    ag = p / "AGENTS.md"
    user = s.c.home / "config.toml"
    orig = [f.read_bytes() for f in (cfg, ag, user)]
    assert page.locator("#nDisplay").inner_text() == "16"
    assert page.evaluate('cur.mode==="lock"&&entry.key==="' + A + '"')
    page.locator('[data-num="8"]').click()
    lang("en")
    english()
    assert page.evaluate("dirty&&val(N)===8")
    click("preview")
    modal("preview")
    english()
    click("close")
    lang("zh")
    assert page.evaluate("val(N)===8&&dirty")
    click("undo")
    check("Live translation keeps unsaved draft, scope and preview")
    lang("en")
    click("guide")
    modal("help")
    english()
    click("helpPreset")
    modal("presets")
    english()
    loc('.preset[data-num="4"]').click()
    assert page.evaluate(
        'val(N)===4&&val(SE)==="high"&&val(E)==="ultra"&&val(SB)==="danger-full-access"'
    )
    click("undo")
    for n, e in [(2, "medium"), (4, "high"), (8, "max"), (32, "ultra")]:
        click("presets")
        modal("presets")
        loc(f'.preset[data-num="{n}"]').click()
        assert page.evaluate("val(N)===" + str(n) + '&&val(SE)==="' + e + '"')
        click("undo")
    for topic in ["agents", "limit", "context", "rules", "effort"]:
        loc('[data-topic="' + topic + '"]').click()
        modal("explain")
        english()
        click("close")
    click("prompt")
    modal("prompt")
    english()
    assert 'fork_turns="none"' in loc("#promptText").input_value()
    click("copy")
    if page.evaluate("dlg.open"):
        click("close")
    check("Bilingual onboarding, help, all four presets and delegation prompt")
    click("theme")
    modal("appearance")
    loc('[data-ui-mode="dark"]').click()
    loc("#applyAppearance").click()
    wait(page, "!dlg.open && !op")
    click("size")
    modal("size")
    english()
    loc('[data-z="110"]').click()
    click("close")
    page.wait_for_timeout(125)
    assert page.evaluate("prefs.zoom===110 && prefs.theme==='dark'")
    stored = Bridge(s.c).dispatch("prefs")["value"]
    assert stored["zoom"] == 110 and stored["lang"] == "en" and stored["theme"] == "dark", stored
    page.keyboard.press("Control+0")
    click("theme")
    modal("appearance")
    loc('[data-ui-mode="light"]').click()
    loc("#applyAppearance").click()
    wait(page, "!dlg.open && !op")
    click("hideHint")
    assert page.locator(".starter").count() == 0
    check("Saved theme, language, display size and onboarding preference")
    click("overview")
    modal("overview")
    english()
    assert page.locator("button.summaryItem").count() == 3
    click("close")
    click("historyList")
    assert page.locator("nav .session").count() == 1
    click("projects")
    click("projects")
    page.keyboard.press("Control+f")
    loc("#search").fill("Paper")
    assert page.locator("nav .entry[data-key]:not(.global)").count() == 1
    click("clear")
    click("folder")
    page.wait_for_timeout(70)
    assert s.copied
    page.keyboard.press("F5")
    wait(page, "!!cur&&!spin&&!op")
    check("SQLite sources, search, refresh, project table, session categories, folder targets")
    click("less")
    assert page.evaluate("val(N)===15")
    click("more")
    loc("#parallel").focus()
    page.keyboard.press("Home")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("val(N)===2")
    page.keyboard.press("End")
    assert page.evaluate("val(N)===32")
    for n in [1, 8, 16, 24, 32]:
        loc('[data-num="' + str(n) + '"]').click()
        assert page.evaluate("val(N)===" + str(n))
    click("undo")
    loc('[data-field="agents.enabled"][role="switch"]').click()
    assert loc("#parallel").is_disabled()
    click("undo")
    check("Concurrency slider, keyboard, stepper, ticks and enable/disable")
    click("preset")
    page.keyboard.press("Control+s")
    modal("preview")
    english()
    assert "Python 3" in page.locator("dialog").inner_text()
    assert orig == [f.read_bytes() for f in (cfg, ag, user)]
    click("apply")
    modal("hookSaved")
    english()
    click("close")
    assert page.evaluate('cur.lock[1]==="ultra"&&cur.guardKind==="python"')
    assert "concurrent direct subagents" in ag.read_text("utf8") and "保留用户原文" in ag.read_text(
        "utf8"
    )
    click("history")
    modal("history")
    english()
    click("backupFolder")
    page.wait_for_timeout(90)
    click("close")
    revert()
    assert orig == [f.read_bytes() for f in (cfg, ag, user)]
    check("32 × Ultra, preview, English guide, embedded Python guard, backup & exact restore")
    loc("#policy").select_option("upgrade")
    save()
    assert ag.read_bytes() == orig[1] and page.evaluate(
        'cur.guardKind==="python" && cur.lock[1]==="max"'
    )
    revert()
    assert cfg.read_bytes() == orig[0]
    check("Standalone legacy guard migration with unchanged model and instructions")
    field(SM).select_option("gpt-6-luna")
    assert field(E).input_value() == "ultra"
    field(SE).select_option("low")
    field(M).select_option("gpt-6-luna")
    assert field(E).input_value() == "low" and field(SE).input_value() == "low"
    click("maxWindow")
    assert field(W).input_value() == "400000"
    click("defWindow")
    assert field(W).input_value() == "272000"
    click("undo")
    check("Model capability menu and independent primary/subagent reasoning")
    loc("#winrange").focus()
    page.keyboard.press("Home")
    page.keyboard.press("ArrowRight")
    assert field(W).input_value() == "2000"
    page.keyboard.press("End")
    assert field(W).input_value() == "872000"
    txt(W, 512000)
    assert "486,400" in loc("#effective").inner_text()
    click("compact")
    txt(C, 544000)
    click("preview")
    modal("error")
    english()
    click("close")
    txt(C, 450000)
    save()
    assert tomllib.loads(cfg.read_text("utf8"))[C] == 450000
    revert()
    check("Custom context window and validation for auto-compaction")
    findscope(B)
    click("preset")
    loc("nav .global").click()
    modal("unsaved")
    english()
    click("close")
    loc("nav .global").click()
    modal("unsaved")
    click("discard")
    wait(page, '!!cur&&entry.key==="global"')
    field(E).select_option("high")
    loc('[data-num="8"]').click()
    tab("files")
    english()
    click("full")
    save()
    obj = tomllib.loads(user.read_text("utf8"))
    assert (
        obj[SB] == "danger-full-access"
        and obj[AP] == "never"
        and obj["agents"]["max_concurrent_threads_per_session"] == 8
    )
    findscope(B)
    assert page.evaluate("cur.parent.model_reasoning_effort==='high'&&val(N)===8")
    findscope("global")
    revert()
    assert user.read_bytes() == orig[2]
    check("Unsaved warning, global defaults, overrides and full access")
    findscope(B)
    tab("files")
    loc('[data-topic="access"]').click()
    modal("explain")
    english()
    click("close")
    field(SB).select_option("workspace-write")
    field(AP).select_option("on-request")
    loc('button[role=switch][data-field="' + NET + '"]').click()
    loc('button[data-field="folders"]').click()
    save()
    assert (b / "work/tmp").is_dir() and (b / "outputs").is_dir()
    obj = tomllib.loads((b / ".codex/config.toml").read_text("utf8"))
    assert obj["shell_environment_policy"]["set"]["TEMP"] == str(b / "work/tmp")
    assert "Project files" in (b / "AGENTS.md").read_text("utf8")
    revert()
    assert not (b / ".codex/config.toml").exists() and not (b / "AGENTS.md").exists()
    check("Project permissions, network, work folders, full undo of new files")
    tab("model")
    field(M).select_option(MODEL)
    loc("#policy").select_option("guide")
    save()
    loc("#policy").select_option("config")
    save()
    assert "spawn_agent" not in (b / "AGENTS.md").read_text("utf8")
    check("Guide mode and defaults-only mode")
    s.pick = str(s.manual)
    click("add")
    wait(page, '!!cur&&!spin&&!op&&entry.name.startsWith("New project")')
    tab("review")
    click("forget")
    wait(page, '!!cur&&!spin&&!op&&entry.key==="global"')
    s.pick = str(s.deep)
    click("deep")
    wait(page, 'data.rows.some(r=>r.name==="Invalid CFG")&&!spin&&!op')
    page.locator("nav button.entry").filter(has_text="Invalid CFG").click()
    page.wait_for_selector(".empty h3")
    assert "Invalid TOML" in page.locator("#content").inner_text()
    lang("zh")
    assert "语法" in page.locator("#content").inner_text()
    lang("en")
    assert "Invalid TOML" in page.locator("#content").inner_text()
    findscope(A)
    tab("review")
    assert "Setting sources" in loc("#content").inner_text()
    check("Folder management, malformed TOML, localized errors and diagnostics")
    tab("model")
    loc('[data-num="24"]').click()
    click("preview")
    modal("preview")
    cfg.write_bytes(orig[0] + b"\n# external edit")
    click("apply")
    modal("error")
    assert cfg.read_bytes().endswith(b"external edit")
    assert "Refresh" in dlg_text()
    click("close")
    assert not s.errors, s.errors
    check("Concurrent edits stop the save")
    print("Bridge calls", len(s.calls))


def dlg_text():
    return page.locator("dialog").inner_text()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir=qa / "tmp") as tmp, sync_playwright() as pw:
        s = Suite(Path(tmp))
        browser = pw.chromium.launch(headless=True)
        page = s.page(browser, 1304, 800)
        try:
            go()
        except Exception:
            page.screenshot(path=qa / "ui-failure.png")
            print(s.errors, s.calls[-8:], dlg_text()[:350])
            raise
        finally:
            browser.close()
    (qa / "flows.json").write_text(
        json.dumps({"flows": flows, "calls": len(s.calls)}, indent=2), "utf8"
    )
