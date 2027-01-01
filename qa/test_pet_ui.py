"""Exercise the local WebView pages with fictional data. Produces no external traffic."""

import tempfile
import uuid
from pathlib import Path
from unittest import mock

from playwright.sync_api import sync_playwright
from screen import Suite, qa

import companion as cp
import petwindow


def demo(lang="zh"):
    zh = lang == "zh"
    ids = [str(uuid.UUID(int=100 + i)) for i in range(12)]
    first, studio, inbox, archive, *children = ids

    def add(key, name, project, status, effort, used, sub=False, hidden=False):
        return dict(
            id=key,
            name=name,
            project=project,
            model="gpt-6.3-astra",
            effort=effort,
            approval="on-request",
            sandbox="managed",
            status=status,
            recent=1800000000,
            start=1799998920,
            window=828400,
            used=used,
            archived=hidden,
            sub=sub,
            turn="fixture",
            children=[],
            working=0,
            limit=32,
            concurrency=int(status == "running"),
            cumulative=1831200,
        )

    data = [
        add(
            first,
            "构建航线地图" if zh else "Build a route map",
            "Atlas Studio",
            "running",
            "ultra",
            357812,
        ),
        add(
            studio,
            "给笔记加上全文搜索" if zh else "Add full-text search",
            "Paper Notes",
            "done",
            "max",
            153840,
        ),
        add(inbox, "测试夜间模式" if zh else "Test dark mode", "Luna UI", "idle", "high", 81242),
        add(archive, "已归档" if zh else "Archived chat", "Cloud", "done", "high", None, hidden=True),
    ]
    for i, c in enumerate(children):
        data.append(
            add(
                c,
                ("代理 " if zh else "Agent ") + str(i + 1),
                "Atlas Studio",
                "running",
                "max",
                42100 * (i + 1),
                True,
            )
        )
    data[0].update(children=children, working=8, concurrency=9)
    return dict(
        rows={r["id"]: r for r in data},
        order=ids[:4],
        active=9,
        roots=1,
        workers=8,
        now=1800000000,
        models={
            "gpt-6.3-astra": ["medium", "high", "max", "ultra"],
            "gpt-6.2-sol": ["medium", "high", "max"],
        },
        ui=dict(lang=lang, theme="light"),
        phase="confident",
        age=1080,
        cli=True,
        shared=False,
    )


def check_panel(browser, lang):
    data = demo(lang)
    data["ui"].update(
        palette="garnet" if lang == "zh" else "silver", theme="dark" if lang == "zh" else "light"
    )
    demo_children = data["rows"][data["order"][0]]["children"]
    data["rows"][demo_children[0]].update(
        launch=dict(model="gpt-6.2-astra", effort="xhigh"), model="gpt-6.2-astra",
        effort="ultra", estimate="xhigh", alert="mapped",
    )
    data["rows"][demo_children[2]].update(
        launch=dict(model="gpt-6.2-sol", effort="low"), alert="event"
    )
    log = []
    errors = []

    def call(action, args):
        if action == "sync":
            return dict(ok=True, value=data)
        if action == "save":
            log.append(args)
            data["rows"][args["id"]].update(args["fields"])
        return dict(ok=True, value=True)

    page = browser.new_page(viewport=dict(width=456, height=620), device_scale_factor=1.75)
    page.set_default_timeout(3500)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.expose_function("mock", call)
    page.set_content(petwindow.markup())
    page.evaluate("window.pywebview={api:{dispatch:window.mock}};sync()")
    page.wait_for_selector("[data-root]")
    assert page.evaluate("window.inspectPet().rows") == 3
    assert page.locator("#apply").is_disabled() and page.locator("#model").is_disabled()
    assert page.locator("#meters b").all_inner_texts() == ["9", "1", "8"]
    assert "43%" in page.locator("#single").inner_text()
    assert page.evaluate(
        "Array.from(document.querySelectorAll('[data-child]')).every(b=>b.scrollWidth<=b.clientWidth+1)"
    )
    page.screenshot(path=qa / f"panel-{lang}.png")
    page.locator("[data-child]").nth(1).click()
    assert "XHIGH" in page.locator(".launchLine").inner_text()
    assert "ULTRA" in page.locator(".launchLine").inner_text()
    page.screenshot(path=qa / f"launch-{lang}.png")
    page.locator("[data-child]").nth(3).click()
    assert "LOW" in page.locator(".launchLine.attention").inner_text()
    page.locator("[data-child]").nth(2).click()
    assert ("未记录" if lang == "zh" else "Not recorded") in page.locator(".launchLine").inner_text()
    assert page.locator("#model").is_disabled()
    assert page.locator("#effort").input_value() == "max"
    page.locator("[data-root]").nth(1).click()
    page.locator("#model").select_option("gpt-6.2-sol")
    page.locator("#effort").select_option("medium")
    page.locator("#approval").select_option("auto")
    page.evaluate("sync()")
    assert page.locator("#model").input_value() == "gpt-6.2-sol"
    page.locator("#apply").click()
    assert not log
    page.locator("#apply").click()
    page.wait_for_selector("#feedback.good")
    assert log[0]["fields"] == dict(model="gpt-6.2-sol", effort="medium", approval="auto")
    page.locator("#query").fill("luna")
    assert page.locator("[data-root]").count() == 1
    page.locator("#query").fill("")
    page.locator("#scope").select_option("saved")
    assert page.locator("#model").is_disabled()
    page.locator("#scope").select_option("live")
    assert page.locator("[data-root]").count() == 1
    for w, h in [(456, 620), (424, 520), (352, 425), (456, 820)]:
        page.set_viewport_size(dict(width=w, height=h))
        for theme in ["light", "dark"]:
            data["ui"]["theme"] = theme
            page.evaluate("sync()")
            assert not page.evaluate("window.inspectPet().overflow")
    page.evaluate("clearPetData()")
    assert not page.locator("[data-root]").count()
    assert not errors, errors
    page.close()


def check_dialog(browser, root, lang):
    s = Suite(root)
    config = dict(
        show=False, follow=False, private=False, size=136, detected=True, monitor=False, companion=False
    )
    with (
        mock.patch.object(cp, "config", return_value=config),
        mock.patch.object(cp, "apply", return_value={}) as save,
    ):
        p = s.page(browser, 1250, 860, 1.25)
        p.locator("[data-lang=" + lang + "]").click()
        p.locator("[data-act=pet]").click()
        p.wait_for_function('!!document.getElementById("petPic")?.dataset.rendered')
        p.locator("label.petRow").nth(0).click()
        p.locator("label.petRow").nth(1).click()
        assert p.evaluate("Dragon.blink")
        assert p.locator("#pet-blink").is_checked()
        p.locator("label.petRow").nth(2).click()
        assert not p.evaluate("Dragon.blink")
        p.locator("label.petRow").nth(2).click()
        assert p.evaluate("Dragon.blink")
        p.locator(".petSize label").nth(2).click()
        p.wait_for_timeout(200)
        first = p.evaluate("document.getElementById('petPic').toDataURL()")
        p.wait_for_timeout(180)
        assert p.evaluate("document.getElementById('petPic').toDataURL()") != first
        p.locator("dialog").screenshot(path=qa / f"pet-settings-{lang}.png")
        for i in range(1, 17):
            p.locator("#petNext").click()
            assert str(i) + " / 16" in p.locator("#petCount").inner_text()
            assert p.locator("#petPic").get_attribute("data-pose") in p.evaluate("Dragon.names")
        p.locator("#petPlay").click()
        p.locator("#petPlay").click()
        assert not save.called
        p.locator("[data-act=petSave]").click()
        p.wait_for_selector("dialog[open]", state="hidden")
        save.assert_called_once_with(dict(show=True, follow=True, private=False, blink=True, size=168))
        assert not s.errors, s.errors
        p.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for lang in ("zh", "en"):
            check_panel(browser, lang)
            with tempfile.TemporaryDirectory(dir=qa / "tmp") as d:
                check_dialog(browser, Path(d), lang)
            print(lang, "Panel, search, children, policy confirmation, settings, 16 poses, 8 layouts OK")
        browser.close()
