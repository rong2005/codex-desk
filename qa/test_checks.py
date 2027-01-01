"""Offline coverage for the 4.5 checks. The UI test replaces the only quota-using function."""

from screen import *
import subcheck


def verify_rules():
    with tempfile.TemporaryDirectory(dir=qa / "tmp") as root:
        center, project, blank = fixture(Path(root))
        key = key_for(blank)
        center.scan()
        home = center.home / "config.toml"
        old = home.read_bytes()
        br = Bridge(center)
        spec = dict(key=key, rev=center.describe(key)["rev"], mode="lock", changes={})
        plan = center.preview(key, spec)
        center.commit(plan["token"])
        view = center.describe(key)
        assert [view["local"][k] for k in (SM, SE)] == [MODEL, "max"] == view["lock"]
        home.write_bytes(old.replace(b'"max"', b'"low"'))
        assert center.describe(key)["local"][SE] == "max"
        home.write_bytes(old + b"\n[features]\nhooks=false\n")
        q = dict(key=key, rev=center.describe(key)["rev"], mode="lock", changes={SE: "low"})
        assert "Hook" in br.dispatch("preview", q)["error"]
        home.write_bytes(old)
        # One explicit confirmation. No run without a matching, unused and current ticket.
        q = dict(key=key, rev=center.describe(key)["rev"], changes={})
        start = lambda: br.dispatch("planCheck", q)["value"]["token"]
        with mock.patch.object(subcheck, "verify", return_value={"error": "cancelled"}) as check:
            assert not br.dispatch("runCheck", dict(token=start()))["ok"]
            ticket = start()
            home.write_bytes(old + b"\n# changed\n")
            assert not br.dispatch("runCheck", dict(token=ticket, quota=True))["ok"]
            home.write_bytes(old)
            assert not check.called
            ticket = start()
            assert br.dispatch("runCheck", dict(token=ticket, quota=True))["value"]["error"] == "cancelled"
            assert not br.dispatch("runCheck", dict(token=ticket, quota=True))["ok"]
            check.assert_called_once()
        assert home.read_bytes() == old
        assert not br.dispatch("planCheck", dict(q, changes={SE: "ultra", SM: "gpt-6-luna"}))["ok"]
        assert not br.dispatch("planCheck", dict(q, changes={EN: False}))["ok"]
        assert not br.dispatch("planCheck", dict(q, changes={"prompt": "no"}))["ok"]


def check_ui(browser, lang):
    with tempfile.TemporaryDirectory(dir=qa / "tmp") as root:
        s = Suite(Path(root))
        f = s.c.home / "models_cache.json"
        info = json_read(f)
        info["models"][0].update(multi_agent_version="v2", multi_agent_reasoning_effort="xhigh")
        info["models"][1].update(multi_agent_version="v1")
        info["models"][2].update(multi_agent_version="v2")
        f.write_text(json.dumps(info), "utf8")
        page = s.page(browser, 1370, 975)
        page.evaluate("""lang=>{
            prefs.lang=lang; prefs.theme=lang==='en'?'dark':'light';prefs.hint=false
            const r=entry;r.name='Atlas Studio';r.path='D:\\\\Projects\\\\Atlas Studio'
            r.config=r.path+'\\\\.codex\\\\config.toml'
            cur.notes=[];scanTime='10:24';sidebar();content(true)
        }""", lang)
        assert page.evaluate("predicted(false)==='xhigh'&&predicted(true)==='max'")
        field = lambda k: page.locator(f'select[data-field="{k}"]')
        act = lambda k: page.locator(f'[data-act="{k}"]:visible').first.click()
        dialog = lambda k: wait(page, f"dialogType==='{k}'")
        def inspect_dialog():
            assert not examine(page)
            if lang == "en":
                assert not re.search("[\u3400-\u9fff]", page.locator("dialog").inner_text())
        def picture(name):
            assert not examine(page)
            assert not any(w in page.locator("body").inner_text()
                           for w in ("DONT_EXPOSE", "AppData", "Users", "testhome"))
            page.mouse.move(1, 1)
            page.screenshot(path=qa / f"check-{name}-{lang}.png", animations="disabled")
        picture("main")
        field(SM).select_option("gpt-6-luna")
        field(SE).select_option("max")
        snapshot = page.evaluate("JSON.stringify(changes)")
        act("preset")
        dialog("replaceModel")
        inspect_dialog()
        assert page.evaluate("JSON.stringify(changes)") == snapshot
        picture("preset")
        page.keyboard.press("Escape")
        assert page.evaluate("JSON.stringify(changes)") == snapshot
        act("preset")
        act("keepPreset")
        assert page.evaluate("model(true)==='gpt-6-luna'&&effort(true)==='max'&&val(N)===32")
        act("preset")
        page.locator("#changeModel").select_option("gpt-6.2-sol")
        act("swapPreset")
        assert page.evaluate("model(true)==='gpt-6.2-sol'&&effort(true)==='ultra'&&predicted(true)==='max'")
        page.locator('[data-act="exactMax"][data-role="sub"]').click()
        assert page.evaluate("model(true)==='gpt-6.2-sol'&&effort(true)==='max'&&effort(false)==='ultra'")
        field(SE).select_option("ultra")
        act("calculate")
        inspect_dialog()
        for invalid in ("0", "-1", "828401", "1.7", ""):
            page.locator("#usable").fill(invalid)
            assert page.locator('[data-act="useTarget"]').is_disabled()
        page.locator("#usable").fill("316350")
        assert "333,000" in page.locator("#converted").inner_text()
        act("useTarget")
        assert page.evaluate("size()===333000")
        page.locator(f'input[data-field="{W}"]').fill("828400")
        assert "786,980" in page.locator("#effective").inner_text()
        page.locator("#effective .windowFix").click()
        assert page.evaluate("size()===872000")
        assert "828,400" in page.locator("#effective").inner_text()
        field(M).select_option("gpt-6-luna")
        act("maxWindow")
        assert page.locator(".dispatchLine.legacy").count() == 1
        act("planCheck")
        dialog("error")
        inspect_dialog()
        act("close")
        page.locator('[data-field="features.multi_agent_v2"][role="switch"]').click()
        assert page.evaluate("val(V2)===true")
        page.locator('[data-field="pin"]').click()
        assert page.evaluate("mode!=='lock'")
        page.locator('[data-field="pin"]').click()
        assert page.evaluate("mode==='lock'")
        act("preview")
        dialog("preview")
        inspect_dialog()
        act("close")
        def simulated(home, v, cancel):
            assert v["v2"] and v["sub"]=="gpt-6.2-sol" and v["expected"]=="max"
            return dict(complete=True, flags=[], subWindow=v["subWindow"], mainWindow=v["mainWindow"],
                        launch="max", readModel=v["sub"], readEffort="ultra", actualModel=v["sub"], total=998)
        with mock.patch.object(subcheck, "verify", side_effect=simulated) as probe:
            act("planCheck")
            dialog("planCheck")
            inspect_dialog()
            assert not probe.called
            act("close")
            assert not probe.called
            act("planCheck")
            dialog("planCheck")
            act("runCheck")
            dialog("checkResult")
            inspect_dialog()
            assert "998" in page.locator("dialog").inner_text()
            probe.assert_called_once()
            act("close")
        for code in ("cancelled", "unexpected", "context", "timeout", "no_child", "rejected"):
            with mock.patch.object(subcheck, "verify", return_value={"error":code}):
                act("planCheck")
                dialog("planCheck")
                act("runCheck")
                dialog("checkResult")
                inspect_dialog()
                assert not page.locator(".measure").count()
                act("close")
        for w in (710, 840, 1200):
            page.set_viewport_size(dict(width=w,height=610))
            for zoom in (100, 150):
                page.evaluate("z=>{prefs.zoom=z;scaleUI();content()}", zoom)
                assert not examine(page), examine(page)
                act("calculate")
                inspect_dialog()
                act("close")
        assert not s.errors, s.errors
        page.close()


if __name__ == "__main__":
    verify_rules()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for lang in ["zh", "en"]:
            check_ui(browser, lang)
        browser.close()
    print("Checks passed. No live account calls.")
