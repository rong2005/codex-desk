"""Use the local Codex app-server protocol on explicit edits only. No direct DB writes."""

import contextlib
import json
import os
import queue
import subprocess
import threading
import time

from core import connect
from live import VALID_ID, live, newest, roll_path


class SettingError(Exception):
    pass


class RPC:
    def __init__(self, cmd, home, env=None):
        self.settings = {}
        self.q = queue.Queue()
        self.serial = 0
        self.p = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf8",
            errors="replace",
            env=env,
            cwd=home,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        try:
            for l in self.p.stdout:
                if not l.startswith("{"):
                    continue
                try:
                    d = json.loads(l)
                except (ValueError, TypeError):
                    continue
                if "id" in d or d.get("method") == "thread/settings/updated":
                    self.q.put(d)
        finally:
            self.q.put(None)

    def _send(self, d):
        self.p.stdin.write(json.dumps(d, ensure_ascii=True) + "\n")
        self.p.stdin.flush()

    def __enter__(self):
        try:
            self.ask(
                "initialize",
                dict(
                    clientInfo=dict(
                        name="codex_desk_companion", title="Codex Config Manager", version="4.3.0"
                    ),
                    capabilities={"experimentalApi": True},
                ),
                6,
            )
            self._send({"method": "initialized", "params": {}})
            return self
        except Exception:
            self.close()
            raise

    def __exit__(self, *exc):
        self.close()

    def close(self):
        with contextlib.suppress(Exception):
            self.p.stdin.close()
        try:
            self.p.wait(3)
        except subprocess.TimeoutExpired:
            self.p.terminate()
        with contextlib.suppress(Exception):
            self.p.stdout.close()

    def ask(self, method, params, timeout=15):
        if method not in (
            "initialize",
            "thread/read",
            "thread/resume",
            "thread/settings/update",
            "thread/loaded/list",
            "thread/unsubscribe",
        ):
            raise SettingError("denied")
        self.serial += 1
        self._send(dict(method=method, params=params, id=self.serial))
        due = time.monotonic() + timeout
        while time.monotonic() < due:
            try:
                d = self.q.get(timeout=max(0.05, due - time.monotonic()))
            except queue.Empty:
                raise SettingError("timeout")
            if d is None:
                raise SettingError("unavailable")
            if d.get("method") == "thread/settings/updated":
                v = d.get("params", {})
                self.settings[v.get("threadId")] = v.get("threadSettings", {})
            if "method" in d and "id" in d:
                self._send(
                    dict(
                        id=d["id"],
                        error={"code": -32601, "message": "Not supported by the settings manager"},
                    )
                )
                continue
            if d.get("id") != self.serial:
                continue
            if "error" in d:
                hint = str(d["error"].get("message", "")).lower()
                if any(
                    s in hint
                    for s in (
                        "lock",
                        "active",
                        "in use",
                        "running",
                        "owner",
                        "already loaded",
                        "writer",
                        "occupied",
                    )
                ):
                    raise SettingError("busy")
                if "not found" in hint or "not loaded" in hint:
                    raise SettingError("unavailable")
                if "unsupported" in hint or "unknown method" in hint:
                    raise SettingError("unsupported")
                raise SettingError("rejected")
            return d.get("result") or {}
        raise SettingError("timeout")


def fingerprint(row):
    return [row.get(k) for k in ("model", "effort", "approval", "sandbox", "turn")]


def changes(index, tid, args):
    if not isinstance(tid, str) or not VALID_ID.fullmatch(tid):
        raise SettingError("missing")
    v = index.snapshot(tid, True)
    r = v["rows"].get(tid)
    if not r or r["archived"] or r["sub"]:
        raise SettingError("missing")
    if args.get("before") != fingerprint(r):
        raise SettingError("changed")
    vals = args.get("fields")
    if not isinstance(vals, dict) or not vals or not set(vals) <= {"model", "effort", "approval"}:
        raise SettingError("denied")
    model = vals.get("model", r["model"])
    eff = vals.get("effort", r["effort"])
    if "model" in vals or "effort" in vals:
        if (
            not isinstance(model, str)
            or model not in v["models"]
            or not eff
            or eff not in v["models"][model]
        ):
            raise SettingError("model")
    params = {"threadId": tid}
    for k in ("model", "effort"):
        if k in vals:
            params[k] = vals[k]
    if "approval" in vals:
        choice = vals["approval"]
        if choice not in ("never", "auto", "on-request"):
            raise SettingError("denied")
        params.update(
            approvalPolicy="never" if choice == "never" else "on-request",
            approvalsReviewer="auto_review" if choice == "auto" else "user",
        )
    return r, params


def perform(index, tid, args, cli, env=None):
    if not cli:
        raise SettingError("no_cli")
    row, params = changes(index, tid, args)
    cfg = {"threadId": tid}
    running = live(row) or row["status"] == "unconfirmed"
    # If the user already runs a shared daemon, use its supported control interface.
    # Never start a shared daemon or override another client's lock.
    shared = (index.home / "app-server-control/app-server-control.sock").exists()
    if running and not shared:
        raise SettingError("busy")
    path = newest(index.home, "state")
    with contextlib.closing(connect(path)) as con:
        rec = con.execute("select rollout_path from threads where id=?", (tid,)).fetchone()
    if not rec or not roll_path(index.home, rec[0]):
        raise SettingError("missing")
    env = dict(env if env is not None else os.environ)
    for k in [
        "CODEX_THREAD_ID",
        "CODEX_SESSION_ID",
        "CODEX_TOOL_CALL_ID",
        "CODEX_MCP_PARENT_PID",
        "CODEX_MCP_PARENT_BINDING",
        "CODEX_APP_TOOLS_PIPE_PATH",
    ]:
        env.pop(k, None)
    env["CODEX_HOME"] = str(index.home)
    cmd = [str(cli), "app-server", "proxy" if shared else "--stdio"]
    with RPC(cmd, index.home, env) as rpc:
        attached = False
        info = rpc.ask("thread/read", dict(**cfg, includeTurns=False)).get("thread", {})
        if info.get("id") != tid or info.get("parentThreadId"):
            raise SettingError("missing")
        if (info.get("status") or {}).get("type") == "active" and not shared:
            raise SettingError("busy")
        try:
            if (info.get("status") or {}).get("type") == "notLoaded":
                if running:
                    raise SettingError("busy")
                detail = rpc.ask("thread/resume", dict(**cfg, excludeTurns=True), 30)
                attached = True
                if detail.get("thread", {}).get("id") != tid:
                    raise SettingError("missing")
                if detail.get("thread", {}).get("status", {}).get("type") == "active" and not shared:
                    raise SettingError("busy")
                if detail.get("model") and row["model"] and detail["model"] != row["model"]:
                    raise SettingError("changed")
            rpc.ask("thread/settings/update", params)
            check = rpc.ask("thread/read", dict(**cfg, includeTurns=False)).get("thread", {})
            update = rpc.settings.get(tid, {})
            if check.get("id") != tid:
                raise SettingError("unverified")
            if "model" in params and check.get("model") != params["model"]:
                raise SettingError("unverified")
            if "effort" in params and check.get("reasoningEffort") != params["effort"]:
                raise SettingError("unverified")
            if (
                "approvalPolicy" in params
                and update.get("approvalPolicy")
                and update["approvalPolicy"] != params["approvalPolicy"]
            ):
                raise SettingError("unverified")
        finally:
            if attached:
                with contextlib.suppress(Exception):
                    rpc.ask("thread/unsubscribe", cfg, 3)
    # Require persisted values for all requested fields. A missing response never counts as success.
    for _ in range(8):
        index.cache.pop(tid, None)
        after = index.snapshot(tid, True)["rows"].get(tid, {})
        if all(after.get(k) == v for k, v in args["fields"].items()):
            return {"verified": True, "scope": "next"}
        time.sleep(0.22)
    raise SettingError("unverified")
