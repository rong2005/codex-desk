"""Offline tests. No real startup entry, project files, conversations or model requests."""

import json
import random
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import companion as cp
from live import SessionIndex
from pet_layer import clamp, panel_at
from poses import SPRITES, Mood, stage
from session_control import SettingError, changes, fingerprint, perform

TID = "12345678-1111-4111-8111-111111111111"
CID = "12345678-1111-4111-8111-222222222222"
AID = "12345678-1111-4111-8111-333333333333"


class Phases(unittest.TestCase):
    def test_boundaries(self):
        self.assertEqual(
            [stage(False, x) for x in (0, 119.99, 120, 599.99, 600, 7200)],
            ["waiting", "waiting", "rest", "rest", "sleepy", "sleepy"],
        )
        self.assertEqual(
            [stage(True, x) for x in (0, 1799.99, 1800, 3599.99, 3600, 10000)],
            ["confident", "confident", "fatigued", "fatigued", "spent", "spent"],
        )

    def test_entire_day(self):
        m = Mood(0, random.Random(1))
        poses = []
        for sec in range(5500):
            poses.append(m.sample(sec, 1200 <= sec < 5300))
        self.assertEqual(set(poses), set(SPRITES))
        self.assertEqual(
            [poses[i] for i in (0, 119, 120, 600, 1200, 1202, 3000, 4800, 4802, 4803, 5300, 5302)],
            [
                "stand",
                "stand",
                "stretch",
                "yawn",
                "open",
                "ready",
                "neck",
                "dizzy",
                "dizzy",
                "flop",
                "relief",
                "stand",
            ],
        )
        self.assertEqual(poses[5400], "stand")

    def test_overlap_restart_and_missing_sample(self):
        m = Mood(10)
        m.sample(10, True, 1790)
        m.sample(11, True, 0)
        m.sample(20, None)
        self.assertEqual(m.phase, "fatigued")
        m.sample(1820, True, 12)
        self.assertEqual(m.phase, "spent")
        m.sample(1822, False)
        self.assertEqual(m.phase, "waiting")
        self.assertEqual(m.sample(1824, True), "open")
        self.assertEqual(m.phase, "confident")

    def test_screen_edges(self):
        for a in [
            SimpleNamespace(Left=-1600, Right=0, Top=-300, Bottom=600, Width=1600, Height=900),
            SimpleNamespace(Left=0, Right=920, Top=0, Bottom=670, Width=920, Height=670),
        ]:
            for x, y in [(a.Left, a.Top), (a.Right - 200, a.Bottom - 200)]:
                for d in [1, 1.25, 1.75, 2.5]:
                    l, t, w, h = panel_at(x, y, 200, a, d)
                    self.assertTrue(
                        l >= a.Left and l + w <= a.Right and t >= a.Top and t + h <= a.Bottom
                    )
            self.assertEqual(clamp(9999, -9999, 120, a), (a.Right - 120, a.Top))


class Startup(unittest.TestCase):
    def test_codex_detection(self):
        self.assertFalse(cp.is_codex(Path("C:/Tools/ChatGPT.exe")))
        self.assertTrue(
            cp.is_codex(Path("C:/Program Files/WindowsApps/OpenAI.Codex_1.0/app/ChatGPT.exe"))
        )
        self.assertTrue(cp.is_codex(Path("C:/Tools/codex.exe")))
        self.assertIsNone(cp.tick(True, True, dict(show=True)))
        self.assertIsNone(cp.tick(False, False, dict(show=True)))
        self.assertEqual(cp.tick(False, True, dict(show=True)), "--pet")
        self.assertEqual(cp.tick(None, True, dict(show=False)), "--settings")

    def test_registration_opt_in_reversible(self):
        state = [""]
        pref = dict(follow=True, show=True, size=168, private=True, blink=True)
        with (
            tempfile.TemporaryDirectory() as d,
            mock.patch.object(cp, "get_run", lambda: state[0]),
            mock.patch.object(cp, "set_run", lambda v: state.__setitem__(0, v)),
            mock.patch.object(cp, "start") as spawn,
            mock.patch.object(cp, "running", return_value=True),
            mock.patch.object(cp, "active", return_value=False),
        ):
            p = Path(d)
            exe = p / "Test App.exe"
            self.assertFalse(cp.preferences(p)["show"])
            self.assertTrue(cp.preferences(p)["blink"])
            self.assertEqual(cp.apply(pref, p, exe), pref)
            self.assertEqual(state[0], '"' + str(exe) + '" --watch-codex')
            self.assertEqual(spawn.call_count, 2)
            cp.apply({**pref, "follow": False, "show": False}, p, exe)
            self.assertEqual(state[0], "")
            self.assertEqual(spawn.call_count, 2)
            with mock.patch.object(cp, "start", side_effect=OSError):
                with self.assertRaises(OSError):
                    cp.apply(pref, p, exe)
            self.assertEqual(state[0], "")
            self.assertFalse(cp.preferences(p)["show"])
            self.assertTrue(cp.preferences(p)["blink"])
            with self.assertRaises(ValueError):
                cp.apply({**pref, "size": 400}, p, exe)

    def test_mutex(self):
        h = cp.mutex("test-only")
        self.assertTrue(h)
        try:
            self.assertTrue(cp.active("test-only"))
            self.assertIsNone(cp.mutex("test-only"))
        finally:
            cp.close(h)
        self.assertFalse(cp.active("test-only"))


class LocalIndex(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.h = Path(self.tmp.name)
        (self.h / "sessions").mkdir()
        (self.h / "config.toml").write_text(
            "[agents]\nenabled=true\nmax_concurrent_threads_per_session=32\n", "utf8"
        )
        (self.h / "models_cache.json").write_text(
            json.dumps(dict(models=[dict(slug="demo", supported_reasoning_levels=["high", "max"])])),
            "utf8",
        )
        cn = sqlite3.connect(self.h / "state_5.sqlite")
        cn.execute(
            "create table threads(id text,title text,cwd text,rollout_path text,updated_at integer,archived integer,model text,reasoning_effort text,approval_mode text,tokens_used integer)"
        )
        cn.execute("create table thread_spawn_edges(parent_thread_id text,child_thread_id text)")
        for t in [TID, CID, AID]:
            cn.execute(
                "insert into threads values(?,?,?,?,?,?,?,?,?,?)",
                (
                    t,
                    "Project Title",
                    str(self.h / "example"),
                    str(self.h / "sessions" / (t + ".jsonl")),
                    997,
                    int(t == AID),
                    "demo",
                    "high",
                    "on-request",
                    9345678,
                ),
            )
        cn.execute("insert into thread_spawn_edges values(?,?)", (TID, CID))
        cn.commit()
        cn.close()
        self.idx = SessionIndex(self.h, lambda: 1000)

    def add(self, t, evt, when=998, **d):
        with (self.h / "sessions" / (t + ".jsonl")).open("a") as f:
            print(
                json.dumps(dict(timestamp=when, type="event_msg", payload=dict(type=evt, **d))), file=f
            )

    def test_spawn_states_context_and_redaction(self):
        for i in [TID, CID, AID]:
            self.add(i, "task_started", 982, turn_id="T1")
        self.add(CID, "exec_approval_request", 994)
        self.add(
            TID,
            "token_count",
            994,
            info=dict(
                model_context_window=828400,
                last_token_usage=dict(total_tokens=22400),
                total_token_usage=dict(total_tokens=9345678),
            ),
        )
        self.add(TID, "agent_message", 995, message="PRIVATE_BODY")
        a = self.idx.snapshot(private=True)
        self.assertNotIn("Project Title", str(a))
        self.assertNotIn("PRIVATE_BODY", str(a))
        self.assertEqual([a["active"], a["roots"], a["workers"]], [2, 1, 1])
        self.assertEqual(a["rows"][CID]["status"], "approval")
        r = a["rows"][TID]
        self.assertEqual((r["used"], r["window"], r["concurrency"], r["limit"]), (22400, 828400, 2, 32))
        self.add(CID, "task_complete", 997)
        self.add(TID, "context_compacted", 997)
        b = self.idx.snapshot()
        self.assertEqual(b["active"], 1)
        self.assertIsNone(b["rows"][TID]["used"])
        self.assertEqual(b["rows"][TID]["working"], 0)

    def test_launch_metadata_and_alerts(self):
        (self.h / "models_cache.json").write_text(json.dumps({"models": [
            dict(slug="demo", multi_agent_version="v2", multi_agent_reasoning_effort="xhigh",
                 supported_reasoning_levels=["high", "xhigh", "ultra", "max"])
        ]}), "utf8")
        self.add(CID, "thread_settings_applied", 998,
                 thread_settings=dict(model="demo", reasoning_effort="ultra"))
        self.add(TID, "item_completed", 994, item=dict(
            type="SubAgentActivity", agent_thread_id=CID, model="demo", kind="started",
            reasoning_effort="xhigh", message="SECRET_IGNORED"))
        self.add(TID, "item_completed", 996, item=dict(
            type="SubAgentActivity", agent_thread_id=CID, model="demo", kind="completed",
            reasoning_effort="high", message="SECRET_IGNORED"))
        self.add(TID, "item_completed", 996, item=dict(type="AgentMessage", text="SECRET_IGNORED"))
        for _ in range(8):
            self.add(TID, "token_count", 998, info=dict(last_token_usage=dict(total_tokens=123)))
        view = self.idx.snapshot(CID, private=True)
        d = view["rows"][CID]
        self.assertEqual((d["effort"], d["launch"]["effort"], d["alert"]), ("ultra", "xhigh", "mapped"))
        self.assertNotIn("SECRET_IGNORED", str(view) + str(self.idx.cache))
        (self.h / "config.toml").write_text('[agents]\ndefault_subagent_reasoning_effort="max"\n', "utf8")
        self.assertEqual(self.idx.snapshot(CID)["rows"][CID]["alert"], "default")
        self.add(TID, "item_completed", 999, item=dict(
            type="subAgentActivity", agentThreadId=CID, model="other", kind="started",
            reasoningEffort="high"))
        self.assertEqual(self.idx.snapshot(CID)["rows"][CID]["alert"], "event")

    def test_long_turn_overrides_old_history(self):
        cn = sqlite3.connect(self.h / "thread_history_1.sqlite")
        cn.execute(
            "create table thread_turns(thread_id text,turn_id text,status text,started_at integer,completed_at integer)"
        )
        cn.execute("insert into thread_turns values(?, 'OLD', 'interrupted', 820, 850)", (TID,))
        cn.commit()
        cn.close()
        self.add(TID, "task_started", 880, turn_id="NEW")
        self.add(TID, "agent_message", 900, message="A" * 6400000)
        self.add(TID, "token_count", 992, info=dict(last_token_usage=dict(total_tokens=8112)))
        d = self.idx.snapshot(TID, True)
        self.assertEqual((d["active"], d["rows"][TID]["start"]), (1, 880))
        self.add(TID, "task_complete", 999)
        self.assertEqual(self.idx.snapshot()["active"], 0)

    def test_protect_active_and_invalid_edits(self):
        self.add(TID, "task_started", 970)
        row = self.idx.snapshot()["rows"][TID]
        args = dict(before=fingerprint(row), fields={"effort": "max"})
        self.assertEqual(changes(self.idx, TID, args)[1], dict(threadId=TID, effort="max"))
        with self.assertRaisesRegex(SettingError, "busy"):
            perform(self.idx, TID, args, "no-program")
        for t, a in [
            (CID, args),
            (AID, args),
            (TID, {**args, "before": []}),
            (TID, {**args, "fields": {"effort": "ultra"}}),
            (TID, {**args, "fields": {"sandbox": "disabled"}}),
        ]:
            with self.assertRaises(SettingError):
                changes(self.idx, t, a)

    def test_stale(self):
        self.add(TID, "task_started", 899)
        self.idx.clock = lambda: 5000
        self.assertEqual(self.idx.snapshot()["active"], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
