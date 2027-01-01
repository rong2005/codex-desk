"""One opt-in check. No project directory, custom prompts, shell commands or auth files."""

import contextlib
import json
import os
import queue
import re
import secrets
import subprocess
import tempfile
import threading
import time
import tomllib
from pathlib import Path

from core import (
    M, E, SM, SE, N, W, EN, V2, model_list, valid_patch,
    resolved_agents, model_check, request_effort, read, unpack,
)
from product import VERSION


class CheckFailed(Exception):
    pass


def prepare(center, data):
    view = center.snapshot(data["key"])[0]
    if view["rev"] != data.get("rev"):
        raise ValueError("磁盘上的文件已更改，请重新扫描再编辑。")
    catalog, known = model_list(center.home)
    if not known or catalog != center.catalog:
        raise ValueError("模型列表缺失或已变化，请在 Codex 刷新模型后重新扫描。")
    delta = data.get("changes", {})
    valid_patch(delta, catalog)
    local = {**view["local"], **delta}
    vals = {**view["parent"], **{k: v for k, v in local.items() if v is not None}}
    m, e, sm, se = resolved_agents(vals, catalog)
    if not vals.get(EN, True) or vals.get(N, 1) < 1:
        raise ValueError("请先启用子代理。")
    if any(k not in catalog or effort not in catalog[k]["levels"] for k, effort in ((m, e), (sm, se))):
        raise ValueError("请先选择可用的主模型、子模型和推理档位。")
    window = vals.get(W, catalog[m]["window"])
    spec = {M: m, E: e, SM: sm, SE: se, W: window, EN: True, N: 1}
    if V2 in vals:
        spec[V2] = vals[V2]
    valid_patch(spec, catalog)
    model_check(spec, catalog, set(spec))
    if catalog[m].get("agentVersion") == "v1" and not spec.get(V2):
        raise ValueError("请先启用新版调度，再运行子代理自检。")
    return dict(
        main=m, effort=e, sub=sm, subEffort=se, window=window, v2=spec.get(V2),
        mainWindow=window * catalog[m]["pct"] // 100,
        subWindow=window * catalog[sm]["pct"] // 100,
        expected=request_effort(catalog[sm], se),
    )


def arguments(home, spec, folder):
    # A private stdio process with a blank workspace. Never load the selected project's hooks.
    flags = {
        "features.memories": False, "features.apps": False, "features.plugins": False,
        "features.hooks": False, "features.fast_mode": False, "web_search": "disabled",
        "notify": [], "project_doc_max_bytes": 0, "model_provider": "openai",
    }
    doc = tomllib.loads(unpack(read(home / "config.toml")))
    for name in doc.get("mcp_servers", {}):
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,120}", name):
            raise CheckFailed("context")
        flags["mcp_servers." + name + ".enabled"] = False
    if spec["v2"] is not None:
        flags[V2] = spec["v2"]
    args = ["app-server", "--stdio", "--strict-config", "--log-dir", str(folder / "logs")]
    for key, v in flags.items():
        args.extend(["-c", key + "=" + json.dumps(v)])
    return args


class Probe:
    """Keep a single reader, a wall-clock deadline and a closed set of test messages."""

    def __init__(self, cli, home, spec, folder, cancel):
        self.spec = spec
        self.folder = folder
        self.cancel = cancel
        self.deadline = time.monotonic() + 125
        self.q = queue.Queue()
        self.sequence = 0
        self.launched = {}
        self.status = {}
        self.windows = {}
        self.usage = {}
        self.replies = {}
        self.marker = "OK" + secrets.token_hex(3).upper()
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("CODEX_", "OPENAI_", "PYTHON", "_PYI_"))}
        env["CODEX_HOME"] = str(home)
        self.proc = subprocess.Popen(
            [str(cli), *arguments(home, spec, folder)],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            cwd=folder, env=env, encoding="utf8", errors="replace",
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        threading.Thread(target=self.reader, daemon=True).start()

    def reader(self):
        try:
            for line in self.proc.stdout:
                if not line.startswith("{"):
                    continue
                with contextlib.suppress(ValueError):
                    item = json.loads(line)
                    if isinstance(item, dict):
                        self.q.put(item)
        finally:
            self.q.put(None)

    def close(self):
        with contextlib.suppress(OSError):
            self.proc.stdin.close()
        try:
            self.proc.wait(2)
        except subprocess.TimeoutExpired:
            self.proc.terminate()
            self.proc.wait(4)
        self.proc.stdout.close()

    def send(self, msg):
        if self.cancel.is_set():
            raise CheckFailed("cancelled")
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()

    def take(self, end):
        while time.monotonic() < min(self.deadline, end):
            if self.cancel.is_set():
                raise CheckFailed("cancelled")
            try:
                d = self.q.get(timeout=0.25)
            except queue.Empty:
                continue
            if d is None:
                raise CheckFailed("unavailable")
            if "method" in d and "id" in d:
                self.send(dict(id=d["id"], error={"code": -32601, "message": "Test only"}))
                raise CheckFailed("unexpected")
            if "method" in d:
                self.event(d["method"], d.get("params") or {})
            return d
        raise CheckFailed("timeout")

    def ask(self, method, params):
        self.sequence += 1
        self.send(dict(id=self.sequence, method=method, params=params))
        end = time.monotonic() + 25
        while True:
            d = self.take(end)
            if d.get("id") == self.sequence:
                if "error" in d:
                    raise CheckFailed("rejected")
                return d.get("result") or {}

    def event(self, method, p):
        tid = p.get("threadId")
        if "rerout" in method.lower():
            raise CheckFailed("reroute")
        if method == "error" and not p.get("willRetry"):
            raise CheckFailed("rejected")
        if method == "thread/tokenUsage/updated":
            usage = p.get("tokenUsage") or {}
            self.windows[tid] = usage.get("modelContextWindow")
            total = (usage.get("total") or {}).get("totalTokens")
            if type(total) is int:
                self.usage[tid] = total
        if method == "turn/completed":
            self.status[tid] = (p.get("turn") or {}).get("status")
        if method not in ("item/started", "item/completed"):
            return
        a = p.get("item") or {}
        kind = a.get("type")
        if kind in ("commandExecution", "fileChange", "mcpToolCall", "webSearch", "dynamicToolCall"):
            raise CheckFailed("unexpected")
        if method != "item/completed":
            return
        if kind == "agentMessage":
            self.replies[tid] = str(a.get("text", "")).strip() == self.marker
        if kind == "subAgentActivity" and a.get("kind") == "started":
            cid = a.get("agentThreadId")
            if not cid or self.launched:
                raise CheckFailed("unexpected")
            self.launched[cid] = (a.get("model"), a.get("reasoningEffort"))

    def run(self):
        s = self.spec
        self.ask("initialize", dict(
            clientInfo=dict(name="codex_config_check", title="Codex Config Manager", version=VERSION),
            capabilities={"experimentalApi": True},
        ))
        self.send({"method": "initialized", "params": {}})
        config = {M: s["main"], E: s["effort"], W: s["window"], "agents": {
            "enabled": True, "max_concurrent_threads_per_session": 1, "max_depth": 1,
            "default_subagent_model": s["sub"],
            "default_subagent_reasoning_effort": s["subEffort"],
        }}
        info = self.ask("thread/start", dict(
            cwd=str(self.folder), ephemeral=True, sandbox="read-only", approvalPolicy="never",
            allowProviderModelFallback=False, useSearchMcp=False, config=config,
        ))
        tid = info["thread"]["id"]
        if (info.get("modelProvider") != "openai" or not info["thread"].get("ephemeral")
                or info.get("model") != s["main"] or info.get("reasoningEffort") != s["effort"]
                or info.get("sandbox", {}).get("type") != "readOnly"
                or info.get("instructionSources")):
            raise CheckFailed("context")
        hooks = self.ask("hooks/list", dict(threadId=tid)).get("data")
        if not hooks or any(h.get("enabled") for group in hooks for h in group.get("hooks", [])):
            raise CheckFailed("context")
        note = (
            "Compatibility test. Spawn exactly ONE subagent with task_name=\"check\", "
            f"fork_turns=\"none\", model=\"{s['sub']}\", reasoning_effort=\"{s['subEffort']}\" "
            f"and message=\"Reply only {self.marker}. No tools, files or delegation.\" "
            "Wait for it to finish, then reply DONE. Do not use other tools or read any files. "
            "If unavailable stop immediately. Do not retry."
        )
        self.ask("turn/start", dict(threadId=tid, input=[dict(type="text", text=note, text_elements=[])]))
        while tid not in self.status or any(cid not in self.status for cid in self.launched):
            self.take(self.deadline)
        if not self.launched:
            raise CheckFailed("no_child")
        cid, (actual_model, actual_effort) = next(iter(self.launched.items()))
        child = self.ask("thread/read", dict(threadId=cid, includeTurns=False))["thread"]
        if child.get("id") != cid or cid == tid or not child.get("ephemeral"):
            raise CheckFailed("unverified")
        if child.get("parentThreadId") and child["parentThreadId"] != tid:
            raise CheckFailed("unverified")
        if not self.replies.get(cid) or any(self.status.get(i) != "completed" for i in (tid, cid)):
            raise CheckFailed("reply")
        flags = []
        if actual_model != s["sub"] or child.get("model") != s["sub"]:
            flags.append("model")
        if child.get("reasoningEffort") != s["subEffort"]:
            flags.append("effort")
        if not s["expected"] or actual_effort != s["expected"]:
            flags.append("launch")
        if self.windows.get(tid) != s["mainWindow"] or self.windows.get(cid) != s["subWindow"]:
            flags.append("window")
        return dict(
            complete=True, flags=flags, actualModel=actual_model, launch=actual_effort,
            readModel=child.get("model"), readEffort=child.get("reasoningEffort"),
            mainWindow=self.windows.get(tid), subWindow=self.windows.get(cid),
            total=sum(self.usage.values()) if tid in self.usage and cid in self.usage else None,
        )


def verify(home, spec, cancel):
    import companion

    cli = companion.command_path()
    if not cli:
        return {"error": "no_cli"}
    try:
        with tempfile.TemporaryDirectory(prefix="codex-check-", ignore_cleanup_errors=True) as tmp:
            folder = Path(tmp)
            (folder / ".git").mkdir()
            with contextlib.closing(Probe(cli, home, spec, folder, cancel)) as p:
                return p.run()
    except CheckFailed as error:
        return {"error": str(error)}
    except Exception:
        return {"error": "unavailable"}
