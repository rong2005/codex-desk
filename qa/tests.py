import os, sys, tempfile, shutil, sqlite3, subprocess, json, re, unittest
from pathlib import Path

app = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(app / "src"))
from center import *
from desk import Bridge, markup
import hooks


def fixture(temp):
    h = temp / "user"
    p = temp / "工作区" / "毕业设计 验证"
    s = temp / "无配置"
    m = temp / "store"
    h.mkdir(parents=True)
    (p / ".codex").mkdir(parents=True)
    s.mkdir()
    slim = {
        "models": [
            {
                "slug": MODEL,
                "display_name": "GPT-6.3-Astra",
                "context_window": 272000,
                "max_context_window": 872000,
                "effective_context_window_percent": 95,
                "default_reasoning_level": "medium",
                "supported_reasoning_levels": [{"effort": e} for e in EFFORTS],
            },
            {
                "slug": "gpt-6-luna",
                "display_name": "GPT-6-Luna",
                "context_window": 272000,
                "max_context_window": 400000,
                "effective_context_window_percent": 95,
                "default_reasoning_level": "low",
                "supported_reasoning_levels": ["low", "max"],
            },
            {
                "slug": "gpt-6.2-sol",
                "display_name": "GPT-6.2-Sol",
                "context_window": 500000,
                "max_context_window": 872000,
                "supported_reasoning_levels": EFFORTS[:-1],
            },
        ]
    }
    (h / "models_cache.json").write_text(json.dumps(slim), "utf8")
    tests = """
# 前导注释必须保留
model = "gpt-6.3-astra" # model note
model_reasoning_effort = "max"
model_context_window = 872000
sandbox_mode = "workspace-write"
[projects.@@A@@]
trust_level="trusted"
[projects.@@B@@]
trust_level="trusted"
[apps._default]
enabled = true # added by app
[future_data]
special_test = "DONT_EXPOSE_THIS_VALUE"
""".replace("@@A@@", json.dumps(str(p))).replace("@@B@@", json.dumps(str(s)))
    (h / "config.toml").write_bytes(tests.replace("\n", "\r\n").encode("utf8"))
    doc = tk.document()
    for k, v in [
        (M, MODEL),
        (W, 872000),
        (E, "ultra"),
        (SB, "danger-full-access"),
        (AP, "never"),
        (EN, True),
        (N, 16),
        (SM, MODEL),
        (SE, "max"),
    ]:
        patch(doc, k, v)
    hooks.update(doc, None, (MODEL, "max"), m)
    h1 = doc["hooks"]["PreToolUse"][0]["hooks"][0]
    h1["command"] = guardcmd(MODEL, "max")
    h1["statusMessage"] = "检查子代理 gpt-6.3-astra / max"
    (p / ".codex/config.toml").write_text(tk.dumps(doc), "utf8")
    (p / "AGENTS.md").write_text(OLD + "\n\n## 项目文件保存位置\n\n保留用户原文。", "utf8")
    return Center(h, m), p, s


class Check(unittest.TestCase):
    def setUp(self):
        self.f = tempfile.TemporaryDirectory(dir=app / "qa/tmp")
        self.home = Path(self.f.name)
        self.c, self.p, self.s = fixture(self.home)
        self.info = self.c.scan()
        self.a = key_for(self.p)
        self.b = key_for(self.s)

    def tearDown(self):
        self.f.cleanup()

    def preview(self, key, changes={}, **kw):
        v = self.c.describe(key)
        return self.c.preview(key, dict(rev=v["rev"], changes=changes, **kw))

    def save(self, key, changes={}, **kw):
        p = self.preview(key, changes, **kw)
        self.c.commit(p["token"])
        return self.c.describe(key)

    def restore(self, key):
        v = self.c.describe(key)
        id_ = next(row["id"] for row in v["backups"] if row["canRestore"])
        self.c.commit(self.c.restore_preview(key, id_)["token"])
        return self.c.describe(key)

    def test_global(self):
        path = self.c.home / "config.toml"
        old = path.read_bytes()
        sample = {N: 32, SM: MODEL, SE: "ultra", E: "high", AP: "never"}
        prev = self.preview("global", sample)
        self.assertTrue("DONT_EXPOSE" not in str(self.info) + str(prev))
        self.assertEqual(old, path.read_bytes())
        self.c.commit(prev["token"])
        b = path.read_bytes()
        self.assertIn(b"# model note", b)
        self.assertIn(b"# added by app", b)
        self.assertIn(b"DONT_EXPOSE", b)
        self.assertNotIn(b"\r\r\n", b)
        self.assertEqual(values(tomllib.loads(unpack(b)))[N], 32)
        self.assertTrue(self.c.describe(self.b)["parent"][N] == 32)
        self.restore("global")
        self.assertEqual(old, path.read_bytes())

    def test_legacy(self):
        cfg = self.p / ".codex/config.toml"
        ag = self.p / "AGENTS.md"
        prev = (cfg.read_bytes(), ag.read_bytes())
        v = self.save(self.a, {N: 32, SE: "ultra"})
        self.assertEqual(v["lock"], [MODEL, "ultra"])
        self.assertIn("保留用户原文。", ag.read_text("utf8"))
        self.assertNotIn("只使用 Max 档", ag.read_text("utf8"))
        self.assertIn("并行 32 个", ag.read_text("utf8"))
        self.assertIn('effort="ultra"', ag.read_text("utf8"))
        for n, expected in [("max", 2), ("ultra", 0)]:
            cmd = tomllib.loads(cfg.read_text("utf8"))["hooks"]["PreToolUse"][0]["hooks"][0]["command"]
            assert cmd == hooks.command(self.c.store, MODEL, "ultra")
            v = subprocess.run(
                [str(hooks.program(self.c.store)), MODEL, "ultra"],
                input=json.dumps(
                    dict(tool_input={"model": MODEL, "reasoning_effort": n, "fork_turns": "none"})
                ).encode(),
                capture_output=True,
                timeout=5,
            )
            self.assertEqual(v.returncode, 0)
            self.assertEqual(b"deny" in v.stdout, expected == 2)
        self.restore(self.a)
        self.assertEqual((cfg.read_bytes(), ag.read_bytes()), prev)

    def test_create(self):
        v = self.save(
            self.b,
            {EN: True, N: 32, SM: MODEL, SE: "ultra", W: 872000, AP: "never", SB: "danger-full-access"},
            mode="lock",
            folders=True,
        )
        self.assertTrue(v["folders"] and v["mode"] == "lock")
        self.assertTrue((self.s / "work/tmp").exists())
        v = self.restore(self.b)
        self.assertFalse(v["hasConfig"] or v["guideFile"])

    def test_migrate(self):
        f = self.s / ".codex/config.toml"
        f.parent.mkdir()
        f.write_text('[agents]\nmax_threads=11\n[agents.reader]\ndescription="ok"\n', "utf8")
        self.assertEqual(self.c.describe(self.b)["local"][N], 11)
        v = self.save(self.b, {N: 1})
        self.assertEqual(v["local"][N], 1)
        self.assertNotIn("max_threads", f.read_text("utf8"))
        self.assertIn("reader", v["roles"])
        v = self.save(self.b, {N: None})
        self.assertNotIn(N, v["local"])

    def test_clip(self):
        for d in [
            {N: 0},
            {N: 33},
            {N: True},
            {W: 873000},
            {SE: "anything"},
            {SE: "ultra", SM: "gpt-6-luna"},
            {"key": 1},
            {C: 989000},
        ]:
            with self.assertRaises(ValueError):
                self.preview(self.b, d)

    def test_collision(self):
        f = self.p / ".codex/config.toml"
        v = self.preview(self.a, {E: "high"})
        old = f.read_bytes() + b"\n# user change\n"
        f.write_bytes(old)
        with self.assertRaises(ValueError):
            self.c.commit(v["token"])
        self.assertEqual(f.read_bytes(), old)

    def test_revert(self):
        f = self.p / ".codex/config.toml"
        v = self.save(self.a, {E: "high"})
        f.write_bytes(f.read_bytes() + b"\n# user edit")
        with self.assertRaises(ValueError):
            self.c.restore_preview(self.a, v["backups"][0]["id"])

    def test_preserve(self):
        f = self.p / ".codex/config.toml"
        orig = f.read_text("utf8")
        f.write_text(
            orig
            + '\n[[hooks.PreToolUse]]\nmatcher = "Bash"\n[[hooks.PreToolUse.hooks]]\ntype="command"\ncommand="safe-test"\n',
            "utf8",
        )
        self.save(self.a, {N: 4}, mode="config")
        self.assertIn("safe-test", f.read_text("utf8"))
        self.assertNotIn("spawn_agent", f.read_text("utf8"))
        self.assertEqual(self.c.describe(self.a)["mode"], "config")

    def test_scan(self):
        extra = self.home / "hidden" / "repo" / "nest" / ".codex"
        extra.mkdir(parents=True)
        (extra / "config.toml").write_text("bad=[", "utf8")
        self.assertEqual(self.c.add_folder(self.home / "hidden", True)["found"], 1)
        self.assertTrue(any(i.get("problem") for i in self.c.scan()["rows"]))

    def test_persistence(self):
        self.save(self.b, {N: 12, EN: True}, mode="guide")
        self.save(self.b, {SE: "ultra", SM: MODEL}, mode="lock")
        self.save(self.b, {N: 32, SE: "max"}, mode="lock")
        self.assertEqual(self.c.describe(self.b)["lock"], [MODEL, "max"])
        self.assertEqual((self.s / "AGENTS.md").read_text("utf8").count(STAMP), 1)
        self.save(self.b, {EN: False}, mode="config")
        self.assertTrue(not self.c.describe(self.b)["local"][EN])

    def test_migrate_rust_command(self):
        path = self.p / ".codex/config.toml"
        d = tk.parse(path.read_text("utf8"))
        h = d["hooks"]["PreToolUse"][0]["hooks"][0]
        h["command"] = r"& 'D:\Demo Space\guards\CodexDeskGuard-1111222233334444.exe' gpt-6.3-astra max"
        h["statusMessage"] = "CodexDesk · gpt-6.3-astra / max"
        path.write_text(tk.dumps(d), "utf8")
        old = path.read_bytes()
        guide = (self.p / "AGENTS.md").read_bytes()
        v = self.c.describe(self.a)
        self.assertEqual(v["guardKind"], "rust")
        self.assertTrue(v["guardMissing"])
        a = self.save(self.a, {}, mode="lock", migrate=True, lang="en")
        self.assertEqual(a["guardKind"], "python")
        self.assertEqual(a["lock"], [MODEL, "max"])
        self.assertEqual(guide, (self.p / "AGENTS.md").read_bytes())
        self.restore(self.a)
        self.assertEqual(old, path.read_bytes())

    def test_rollback_two_files(self):
        from unittest.mock import patch as replace

        f = self.p / ".codex/config.toml"
        g = self.p / "AGENTS.md"
        prev = [f.read_bytes(), g.read_bytes()]
        plan = self.preview(self.a, {N: 12})

        def fail(p, data):
            if p == f:
                raise OSError("mock write failure")
            return atomic(p, data)

        with replace("center.atomic", side_effect=fail):
            with self.assertRaises(ValueError):
                self.c.commit(plan["token"])
        self.assertEqual(prev, [f.read_bytes(), g.read_bytes()])
        self.assertFalse(self.c.describe(self.a)["backups"])

    def test_cancel_remains_clean(self):
        x = self.home / "tree"
        (x / "app" / "sub" / ".git").mkdir(parents=True)
        self.c.cancel = True
        out = self.c.add_folder(x, True)
        self.assertTrue(out["cancel"])
        self.assertFalse(self.c.manual)
        self.assertFalse((self.c.store / "folders.json").exists())

    def test_competing_global_edit(self):
        p = self.preview(self.a, {N: 25})
        u = self.c.home / "config.toml"
        u.write_bytes(u.read_bytes() + b"\n# new comment")
        with self.assertRaises(ValueError):
            self.c.commit(p["token"])

    def test_preferences_ordered(self):
        bridge = Bridge(self.c)
        before = (self.c.home / "config.toml").read_bytes()
        self.assertTrue(
            bridge.dispatch("display", dict(seq=2, lang="en", theme="dark", zoom=140, hint=False))["ok"]
        )
        bridge.dispatch("display", dict(seq=1, lang="zh", zoom=90))
        prefs = Bridge(self.c).dispatch("prefs")["value"]
        self.assertEqual(
            (prefs["lang"], prefs["zoom"], prefs["theme"], prefs["hint"]), ("en", 140, "dark", False)
        )
        self.assertEqual(before, (self.c.home / "config.toml").read_bytes())
        bridge.dispatch("mark", dict(seq=4, value=False))
        bridge.dispatch("mark", dict(seq=3, value=True))
        self.assertFalse(self.c.dirty)

    def test_override_guard(self):
        (self.p / "AGENTS.override.md").write_text("User content", "utf8")
        self.assertFalse(self.c.describe(self.a)["syncAllowed"])
        with self.assertRaises(ValueError):
            self.preview(self.a, {N: 32})
        self.save(self.a, {W: 500000})
        self.assertEqual((self.p / "AGENTS.override.md").read_text("utf8"), "User content")

    def test_no_custom_hook_overwrite(self):
        f = self.p / ".codex/config.toml"
        cfg = tk.parse(f.read_text("utf8"))
        cfg["hooks"]["PreToolUse"][0]["hooks"][0]["command"] = "user-command"
        f.write_text(tk.dumps(cfg), "utf8")
        v = self.c.describe(self.a)
        self.assertFalse(v["lock"])
        self.save(self.a, {N: 4}, mode="guide")
        self.assertIn("user-command", f.read_text("utf8"))

    def test_backup_corruption(self):
        v = self.save(self.a, {E: "high"})
        b = v["backups"][0]
        f = self.c.vault(self.a) / b["id"] / "config.toml.before"
        f.write_bytes(b"broken")
        with self.assertRaises(ValueError):
            self.c.restore_preview(self.a, b["id"])

    def test_nested_sources(self):
        child = self.p / "Code"
        child.mkdir()
        self.c.add_folder(child)
        self.c.scan()
        d = self.c.describe(key_for(child))
        self.assertEqual(d["parent"][N], 16)
        self.assertEqual(d["origin"][N], "上级项目")
        self.assertEqual(d["parent"][W], 872000)

    def test_reassign_window_only(self):
        path = self.p / ".codex/config.toml"
        (self.p / "AGENTS.md").write_text("Unmanaged notes", "utf8")
        init = tomllib.loads(unpack(path.read_bytes()))["hooks"]
        self.save(self.a, {W: 505000, C: 440000})
        self.assertEqual(init, tomllib.loads(unpack(path.read_bytes()))["hooks"])
        self.assertFalse(hooks.program(self.c.store).exists())

    def test_inherit_fixed_guide(self):
        self.save(self.b, {N: 4}, mode="guide", lang="en")
        guide = (self.s / "AGENTS.md").read_text("utf8")
        self.assertIn("Subagent settings", guide)
        self.assertIn("4 concurrent", guide)
        self.assertIn('reasoning_effort="max"', guide)
        self.restore(self.b)

    def test_link_protection(self):
        f = self.p / ".codex/config.toml"
        copy = self.p / "copy.txt"
        os.link(f, copy)
        with self.assertRaises(ValueError):
            self.c.describe(self.a)


if __name__ == "__main__":
    unittest.main(verbosity=2)
