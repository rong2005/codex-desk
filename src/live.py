"""Local metadata for the companion. Chat content is not exposed to the renderer."""

import contextlib
import datetime as dt
import json
import re
import sqlite3
import threading
import time
from collections import defaultdict
from hooks import detect
from pathlib import Path

from core import (
    connect,
    linked,
    model_list,
    request_effort,
    EFFORTS,
    norm,
    read,
    tomllib,
    unpack,
)

VALID_ID = re.compile(r"^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$", re.I)
TABLES = ("threads", "thread_turns", "thread_spawn_edges")
META = re.compile(
    rb'"type"\s*:\s*"(?:SubAgentActivity|subAgentActivity|sub_agent_activity|token_count|task_started|task_complete|turn_aborted|turn_started|turn_completed|thread_settings_applied|exec_approval_request|apply_patch_approval_request|request_user_input|request_permissions|approval_resolved|request_user_input_response|context_compacted)"'
)


def sec(s):
    try:
        if isinstance(s, (float, int)):
            return s / 1000 if s > 1e12 else s
        return dt.datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()
    except (ValueError, OverflowError, TypeError):
        return 0


def newest(home, base):
    paths = [
        f
        for f in home.glob(base + "*.sqlite")
        if re.fullmatch(re.escape(base) + r"(?:_\d+)?\.sqlite", f.name) and not linked(f)
    ]
    return max(
        paths,
        key=lambda p: (
            int(re.search(r"(\d+)\.sqlite", p.name)[1]) if re.search(r"(\d+)\.sqlite", p.name) else 0
        ),
        default=None,
    )


def sql(path):
    c = connect(path)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA busy_timeout=350")
    return c


def columns(c, t):
    assert t in TABLES
    return {r[1] for r in c.execute("PRAGMA table_info(" + t + ")")}


def filter_title(value):
    s = " ".join(str(value or "").split())
    s = re.sub(
        r"(?i)(?:sk-|github_pat_|gh[pousr]_|bearer +|password[=:]|token[=:]|api[ _-]?key[=:])\S+", "…", s
    )
    return s[:66] + ("…" if len(s) > 66 else "")


def cfg_limit(home, folder, cache):
    limit = None
    files = [home / "config.toml"]
    if folder:
        p = Path(folder)
        if p.drive and not str(p).startswith("\\\\"):
            # A parent layer only applies as far as the workspace root.
            parents = []
            for x in (p, *p.parents):
                if x == home.parent:
                    break
                parents.insert(0, x / ".codex/config.toml")
                if (x / ".git").exists():
                    break
            files += parents
    for p in files:
        if p not in cache:
            try:
                cache[p] = tomllib.loads(unpack(read(p)))
            except (OSError, ValueError):
                cache[p] = {}
        a = cache[p].get("agents", {})
        if not isinstance(a, dict):
            continue
        if "enabled" in a:
            cache[("enable", str(p))] = a["enabled"]
        val = a.get("max_concurrent_threads_per_session", a.get("max_threads"))
        if type(val) == int:
            limit = val
    key = ("target", str(folder))
    if key not in cache:
        model = effort = None
        for p in files:
            opt = cache[p].get("agents")
            if isinstance(opt, dict):
                model = opt.get("default_subagent_model", model)
                effort = opt.get("default_subagent_reasoning_effort", effort)
        pins = [v[1:3] for p in files for v in detect(cache[p])[0]]
        if pins:
            model, effort = pins[-1]
        cache[key] = {
            "model": model if isinstance(model, str) and re.fullmatch(r"[A-Za-z0-9._-]{1,90}", model) else "",
            "effort": effort if effort in EFFORTS else "",
            "pinned": bool(pins),
        }
    if any(("enable", str(p)) in cache for p in files):
        if not next(cache["enable", str(p)] for p in reversed(files) if ("enable", str(p)) in cache):
            return 0
    return limit


def roll_path(home, name):
    if not name:
        return None
    try:
        p = norm(name)
        if p.suffix.lower() != ".jsonl" or linked(p):
            return None
        if not any(
            p.resolve().is_relative_to((home / q).resolve()) for q in ("sessions", "archived_sessions")
        ):
            return None
        return p
    except (ValueError, OSError, RuntimeError):
        return None


def tail_events(f, previous=0, maxsize=1600000):
    """Walk backwards. Ignore chat messages, tool arguments, system prompts and outputs."""
    with f.open("rb") as h:
        stop = h.seek(0, 2)
        floor = max(0, previous, stop - maxsize)
        pos = stop
        part = b""
        while pos > floor:
            start = max(floor, pos - 65536)
            h.seek(start)
            block = h.read(pos - start) + part
            lines = block.split(b"\n")
            part = lines.pop(0) if start > 0 else b""
            if len(part) > 256000:
                part = b""
            for raw in reversed(lines):
                if not raw or len(raw) > 256000 or not META.search(raw[:420]):
                    continue
                try:
                    d = json.loads(raw)
                    if d.get("type") != "event_msg":
                        continue
                    a = d.get("payload")
                    if isinstance(a, dict):
                        yield sec(d.get("timestamp")), a
                except (ValueError, TypeError, AttributeError):
                    pass
            pos = start


def meta(f, old=None, at=0, depth=1600000):
    data = dict(old or {})
    seen = set()
    # These events live in the parent rollout. Only keep whitelisted metadata.
    launches = {}
    for when, a in tail_events(f, at, depth):
        k = a.get("type")
        if k == "item_completed":
            item = a.get("item")
            if (isinstance(item, dict) and item.get("type") in
                    ("SubAgentActivity", "subAgentActivity", "sub_agent_activity")
                    and item.get("kind") == "started"):
                tid = item.get("agent_thread_id") or item.get("agentThreadId")
                model = item.get("model")
                effort = item.get("reasoning_effort") or item.get("reasoningEffort")
                if isinstance(tid, str) and VALID_ID.fullmatch(tid) and len(launches) < 512:
                    launches.setdefault(tid, {
                        "model": model if isinstance(model, str) and re.fullmatch(r"[A-Za-z0-9._-]{1,90}", model) else "",
                        "effort": effort if effort in EFFORTS else "",
                        "at": int(when or 0),
                    })
            continue
        if (
            k in ("task_started", "task_complete", "turn_aborted", "turn_started", "turn_completed")
            and "state" not in seen
        ):
            data["state"] = {
                "task_started": "running",
                "turn_started": "running",
                "turn_aborted": "interrupted",
            }.get(k, "done")
            data["clock"] = when
            data["turn"] = a.get("turn_id")
            seen.add("state")
        if (
            k
            in (
                "task_started",
                "task_complete",
                "turn_aborted",
                "turn_started",
                "turn_completed",
                "token_count",
                "exec_approval_request",
                "apply_patch_approval_request",
                "request_permissions",
                "request_user_input",
                "approval_resolved",
                "request_user_input_response",
            )
            and "flag" not in seen
        ):
            data["flag"] = (
                "approval"
                if k in ("exec_approval_request", "apply_patch_approval_request", "request_permissions")
                else "input"
                if k == "request_user_input"
                else ""
            )
            data["flagtime"] = when
            seen.add("flag")
        if k == "context_compacted" and "usage" not in seen:
            data.update(used=None, token_at=None)
            seen.add("usage")
        if k == "token_count" and "usage" not in seen:
            info = a.get("info")
            if not isinstance(info, dict):
                continue
            last = info.get("last_token_usage") or {}
            if not isinstance(last, dict):
                continue
            val = last.get("total_tokens")
            if type(val) != int or val <= 0:
                val = last.get("input_tokens")
            if type(val) == int and val >= 0:
                data.update(used=val, token_at=when)
                seen.add("usage")
                w = info.get("model_context_window")
                if type(w) == int and w > 0 and "window" not in seen:
                    data["window"] = w
                    seen.add("window")
        if k == "task_started" and "window" not in seen and type(a.get("model_context_window")) == int:
            data["window"] = a["model_context_window"]
            seen.add("window")
        if k == "thread_settings_applied" and "reviewer" not in seen:
            st = a.get("thread_settings") or {}
            if isinstance(st, dict):
                data.update(
                    reviewer=st.get("approvals_reviewer") or st.get("requested_approvals_reviewer"),
                    settingAt=when,
                    storedModel=st.get("model"),
                    storedEffort=st.get("reasoning_effort"),
                    storedApproval=st.get("approval_policy"),
                )
                seen.add("reviewer")
    if launches:
        for tid, item in (data.get("launches") or {}).items():
            if len(launches) >= 512:
                break
            launches.setdefault(tid, item)
        data["launches"] = launches
    return data


class SessionIndex:
    def __init__(self, home, clock=time.time):
        self.home = norm(home)
        self.clock = clock
        self.cache = {}
        self.last = {}
        self.lock = threading.RLock()
        self.catalog = {}
        self.model_time = 0
        self.catalog_known = False

    def tail(self, r, deep=False):
        tid = r["id"]
        path = roll_path(self.home, r.get("rollout_path"))
        if not path:
            return {}
        try:
            st = path.stat()
            rev = (str(path), st.st_mtime_ns, st.st_size)
            orig = self.cache.get(tid)
            if orig and orig[0] == rev and (not deep or orig[2]):
                return orig[1]
            since = 0
            prev = None
            if orig and orig[0][0] == str(path) and orig[0][2] < st.st_size and (not deep or orig[2]):
                since = max(0, orig[0][2] - 256000)
                prev = orig[1]
            depth = 6_000_000 if deep else 1_100_000
            data = meta(path, prev, since, depth)
            # Large images or tool output can move the task boundary out of the tail.
            # History can lag by a whole turn. Reconstruct once, then follow appended events.
            stamp = data.get("token_at") or sec(r.get("updated_at"))
            if (
                self.clock() - stamp < 10800
                and st.st_size - since > depth
                and (
                    not data.get("state")
                    or data.get("clock", 0) < stamp
                    and (not prev or data.get("clock") == prev.get("clock"))
                )
            ):
                for when, a in tail_events(path, 0, 96 * 1024 * 1024):
                    kind = a.get("type")
                    if kind in (
                        "task_started",
                        "turn_started",
                        "task_complete",
                        "turn_completed",
                        "turn_aborted",
                    ):
                        data.update(
                            clock=when,
                            turn=a.get("turn_id"),
                            state={
                                "task_started": "running",
                                "turn_started": "running",
                                "turn_aborted": "interrupted",
                            }.get(kind, "done"),
                        )
                        break
            self.cache[tid] = (rev, data, deep or bool(prev and orig[2]))
            return data
        except (OSError, ValueError, TypeError):
            return {}

    def _getrows(self):
        p = newest(self.home, "state")
        if not p:
            return [], {}, "missing"
        with contextlib.closing(sql(p)) as c:
            col = columns(c, "threads")
            if "id" not in col:
                return [], {}, "incompatible"
            keys = [
                "id",
                "cwd",
                "model",
                "reasoning_effort",
                "approval_mode",
                "sandbox_policy",
                "created_at",
                "updated_at",
                "rollout_path",
                "agent_path",
                "agent_nickname",
                "archived",
                "tokens_used",
                "has_user_event",
                "attached_thread_parent_id",
            ]
            fields = [n for n in keys if n in col]
            fields += ["substr(" + n + ",1,110) AS " + n for n in ("name", "title") if n in col]
            q = "SELECT " + ",".join(fields) + " FROM threads"
            if "updated_at" in col:
                q += " ORDER BY updated_at DESC"
            rows = [
                dict(r) for r in c.execute(q) if isinstance(r["id"], str) and VALID_ID.fullmatch(r["id"])
            ]
            edge = {}
            if {"child_thread_id", "parent_thread_id"} <= columns(c, "thread_spawn_edges"):
                edge = {
                    r[0]: r[1]
                    for r in c.execute("select child_thread_id,parent_thread_id from thread_spawn_edges")
                }
        return rows, edge, None

    def _status(self, ids):
        db = newest(self.home, "thread_history")
        if not db:
            return {}
        with contextlib.closing(sql(db)) as c:
            fields = columns(c, "thread_turns")
            if not {"thread_id", "turn_id", "status", "started_at"} <= fields:
                return {}
            order = "rollout_ordinal" if "rollout_ordinal" in fields else "started_at"
            at = "completed_at" if "completed_at" in fields else "NULL"
            q = f"SELECT turn_id,status,started_at,{at} FROM thread_turns WHERE thread_id=? ORDER BY {order} DESC LIMIT 1"
            return {tid: r for tid in ids if (r := c.execute(q, (tid,)).fetchone())}

    def snapshot(self, selected="", private=False):
        with self.lock:
            now = self.clock()
            if not self.catalog or time.monotonic() - self.model_time > 90:
                self.catalog, self.catalog_known = model_list(self.home)
                self.model_time = time.monotonic()
            raw, edges, notice = self._getrows()
            try:
                turns = self._status([v["id"] for v in raw])
            except sqlite3.Error:
                turns = {}
                notice = "partial"
            # No trees are considered running only because an old edge remains open.
            children = defaultdict(list)
            data = {}
            cfg = {}
            order = []
            launches, targets = {}, {}
            selected_parent = edges.get(selected)
            for i, r in enumerate(raw):
                tid = r["id"]
                short = tid[-6:]
                ischild = tid in edges or bool(r.get("agent_path")) and r["agent_path"] != "/root"
                update = sec(r.get("updated_at"))
                recent = now - update < 10800
                h = turns.get(tid)
                state = "idle"
                started = 0
                turn = ""
                ts = 0
                if h:
                    state = {
                        "inProgress": "running",
                        "completed": "done",
                        "interrupted": "interrupted",
                        "failed": "failed",
                        "aborted": "interrupted",
                    }.get(h[1], "idle")
                    turn = h[0]
                    started = sec(h[2])
                    ts = sec(h[3]) or started
                if not selected and not ischild and not r.get("archived"):
                    selected = tid
                deep = tid in (selected, selected_parent) or edges.get(tid) == selected
                more = self.tail(r, deep) if deep or recent or i < 90 or tid in self.cache else {}
                if more.get("clock", 0) and (
                    not h
                    or more["clock"] >= ts + 1
                    or (more.get("state") != "running" and more["clock"] >= ts - 1)
                ):
                    state = more["state"]
                    if state == "running":
                        started = more["clock"]
                    turn = more.get("turn")
                if state == "running" and more.get("flag") and more.get("flagtime", 0) >= started - 1:
                    state = more["flag"]
                seen = max(update, more.get("clock", 0), more.get("token_at") or 0, ts)
                if state in ("running", "input", "approval") and (
                    not seen or now - seen > 3600 or r.get("archived")
                ):
                    state = "unconfirmed"
                role = r.get("agent_path", "") or ""
                name = r.get("name") or r.get("title") or ""
                if ischild:
                    name = r.get("agent_nickname") or role.split("/")[-1] or name
                if private:
                    name = "#" + short
                try:
                    cwd = norm(r.get("cwd") or "") if r.get("cwd") else None
                except (OSError, ValueError):
                    cwd = None
                try:
                    sb = json.loads(r.get("sandbox_policy") or "{}").get("type")
                except Exception:
                    sb = None
                group = edges.get(tid)
                if group:
                    children[group].append(tid)
                if not ischild:
                    order.append(tid)
                # thread settings events are durable after a settings-only change; some DB versions update later.
                newer = more.get("settingAt", 0) >= update - 2

                def read_value(col, field):
                    d = r.get(col)
                    v = more.get(field)
                    return (
                        v if isinstance(v, str) and (newer or not d) else d if isinstance(d, str) else ""
                    )

                approval = read_value("approval_mode", "storedApproval")
                if approval == "on-request" and more.get("reviewer") in (
                    "auto_review",
                    "guardian_subagent",
                ):
                    approval = "auto"
                d = dict(
                    id=tid,
                    name=filter_title(name) or "#" + short,
                    project="" if private or not cwd else str(cwd.name)[:50],
                    model=read_value("model", "storedModel"),
                    effort=read_value("reasoning_effort", "storedEffort"),
                    approval=approval,
                    sandbox=sb,
                    status=state,
                    recent=int(seen),
                    start=int(started),
                    window=more.get("window"),
                    used=more.get("used"),
                    sampleAt=more.get("token_at"),
                    archived=bool(r.get("archived")),
                    sub=ischild,
                    parent=group,
                    turn=turn,
                    limit=cfg_limit(self.home, cwd, cfg) if not ischild or deep else None,
                    cumulative=r.get("tokens_used") if type(r.get("tokens_used")) == int else None,
                )
                if more.get("launches"):
                    launches[tid] = more["launches"]
                if d["limit"] is not None or not ischild or deep:
                    targets[tid] = cfg.get(("target", str(cwd)), {})
                data[tid] = d

            for tid, d in data.items():
                model = d["model"]
                effort = d["effort"]
                forecast = request_effort(self.catalog.get(model), effort) if self.catalog_known else None
                d["estimate"] = forecast
                if not d["sub"]:
                    continue
                launch = launches.get(d["parent"], {}).get(tid, {})
                target = targets.get(d["parent"], {})
                d["launch"] = launch
                d["target"] = target
                if ((launch.get("model") and model and launch["model"] != model)
                        or (launch.get("effort") and forecast and launch["effort"] != forecast)):
                    d["alert"] = "event"
                elif ((target.get("model") and model and target["model"] != model)
                        or (target.get("effort") and effort and target["effort"] != effort)):
                    d["alert"] = "pin" if target.get("pinned") else "default"
                elif launch.get("effort") and effort and launch["effort"] != effort:
                    d["alert"] = "mapped" if forecast == launch["effort"] else "unknown"

            def all_children(k):
                found = set()
                stack = list(children[k])
                while stack:
                    i = stack.pop()
                    if i not in found and i != k and i in data:
                        found.add(i)
                        stack.extend(children[i])
                return sorted(found, key=lambda x: (not live(data[x]), -data[x]["recent"]))

            for k in order:
                row = data[k]
                row["children"] = all_children(k)
                row["working"] = sum(1 for i in row["children"] if live(data[i]))
                row["concurrency"] = row["working"] + int(live(row))
                row["last"] = max([row["recent"]] + [data[i]["recent"] for i in row["children"]])
            order.sort(
                key=lambda t: (data[t]["archived"], not bool(data[t]["concurrency"]), -data[t]["last"])
            )
            self.last = data
            if len(self.cache) > max(250, len(data) + 16):
                self.cache = {k: v for k, v in self.cache.items() if k in data}
            return dict(
                rows=data,
                order=order,
                active=sum(live(d) for d in data.values()),
                roots=sum(live(data[i]) for i in order),
                workers=sum(live(d) for d in data.values() if d["sub"]),
                now=int(now),
                notice=notice,
                models={k: v["levels"] for k, v in self.catalog.items()} if self.catalog_known else {},
            )


def live(d):
    return d["status"] in ("running", "approval", "input") and not d["archived"]
