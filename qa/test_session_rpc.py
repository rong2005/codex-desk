"""Verify model, effort and approval changes with a loopback stub and a disposable Codex home."""

import sys
import json
import os
import queue
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
scratch = tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent / "tmp")
w = Path(scratch.name)
(w / "test-run").mkdir()
base = w / "test-run"
home = w / "context-check"
home.mkdir(exist_ok=True)
catalog = json.loads(
    subprocess.check_output(
        ["codex.exe", "debug", "models", "--bundled"], env=dict(os.environ, CODEX_HOME=str(home))
    )
)
astra = next(m for m in catalog["models"] if m["slug"] == "gpt-6.3-astra")
print("catalog:", astra["max_context_window"], astra["effective_context_window_percent"])
count = 0


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"models": [astra]}).encode())

    def do_POST(self):
        global count
        count += 1
        self.rfile.read(int(self.headers.get("Content-Length", 0)))
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        message = {
            "type": "message",
            "id": "msg_offline",
            "role": "assistant",
            "content": [{"type": "output_text", "text": "ok"}],
            "status": "completed",
        }
        response = {"id": "resp_offline", "status": "in_progress"}
        events = [
            {"type": "response.created", "response": response},
            {"type": "response.output_item.done", "output_index": 0, "item": message},
            {
                "type": "response.completed",
                "response": {
                    **response,
                    "status": "completed",
                    "output": [message],
                    "usage": {"input_tokens": 50, "output_tokens": 1, "total_tokens": 51},
                },
            },
        ]
        for event in events:
            self.wfile.write(
                ("event: " + event["type"] + "\ndata: " + json.dumps(event) + "\n\n").encode()
            )
            self.wfile.flush()


http = ThreadingHTTPServer(("127.0.0.1", 0), Fake)
threading.Thread(target=http.serve_forever, daemon=True).start()
(home / "config.toml").write_text(
    f"""model_provider = "localfixture"
[projects.{json.dumps(str(base))}]
trust_level = "trusted"
[model_providers.localfixture]
name = "OfflineFixture"
base_url = "http://127.0.0.1:{http.server_port}/v1"
wire_api = "responses"
requires_openai_auth = false
supports_websockets = false
request_max_retries = 0
stream_max_retries = 0
""",
    encoding="utf8",
)
procenv = {k: v for k, v in os.environ.items() if not k.startswith(("CODEX", "OPENAI", "AZURE_"))}
procenv.update(CODEX_HOME=str(home), NO_PROXY="127.0.0.1,localhost")


def start():
    global proc, out
    proc = subprocess.Popen(
        ["codex.exe", "app-server", "--stdio"],
        env=procenv,
        cwd=base,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        encoding="utf-8",
    )
    out = queue.Queue()

    def pump(p, o):
        for l in p.stdout:
            o.put(json.loads(l))

    threading.Thread(target=pump, args=(proc, out), daemon=True).start()
    rpc(
        "initialize",
        dict(
            clientInfo=dict(name="codexdesk_test", version="0.1"), capabilities={"experimentalApi": True}
        ),
    )
    notify("initialized", {})


def stop():
    proc.stdin.close()
    proc.wait(10)


seq = 0


def notify(m, d, i=None):
    v = dict(method=m, params=d)
    if i:
        v["id"] = i
    proc.stdin.write(json.dumps(v) + "\n")
    proc.stdin.flush()


def rpc(m, d):
    global seq
    seq += 1
    notify(m, d, seq)
    while True:
        v = out.get(timeout=10)
        if "id" in v and v["id"] == seq:
            if "error" in v:
                print("ERR", m, str(v["error"])[:200])
                return {}
            return v.get("result", {})


def read():
    res = rpc("thread/read", dict(threadId=tid, includeTurns=False)).get("thread", {})
    print("thread/read", res.get("model"), res.get("reasoningEffort"), res.get("status"))


def resume():
    r = rpc("thread/resume", dict(threadId=tid, excludeTurns=True))
    assert (
        r.get("model"),
        r.get("reasoningEffort"),
        r.get("approvalPolicy"),
        r.get("sandbox", {}).get("type"),
    ) == ("gpt-6.3-astra", "high", "on-request", "readOnly")
    print(
        "resume",
        r.get("model"),
        r.get("reasoningEffort"),
        r.get("approvalPolicy"),
        r.get("sandbox", {}).get("type"),
    )


start()
try:
    a = rpc(
        "thread/start",
        dict(
            cwd=str(base),
            ephemeral=False,
            model="gpt-6.3-astra",
            sandbox="read-only",
            approvalPolicy="on-request",
        ),
    )
    tid = a["thread"]["id"]
    print("temp", tid, a.get("model"), a.get("reasoningEffort"))
    assert a["modelProvider"] == "localfixture"
    rpc(
        "turn/start",
        dict(threadId=tid, input=[dict(type="text", text="fixture", text_elements=[])], effort="high"),
    )
    while True:
        v = out.get(timeout=15)
        if v.get("method") == "turn/completed":
            break
    read()
    stop()
    import shutil

    from live import SessionIndex
    from session_control import fingerprint, perform

    models = {
        "models": [
            dict(
                slug=m["slug"],
                supported_reasoning_levels=m["supported_reasoning_levels"],
                visibility="list",
            )
            for m in catalog["models"]
            if m["slug"] in ("gpt-6.3-astra", "gpt-6.2-sol")
        ]
    }
    (home / "models_cache.json").write_text(json.dumps(models), "utf8")
    idx = SessionIndex(home)

    def change(fields):
        a = idx.snapshot(tid, True)["rows"][tid]
        print("Before", fingerprint(a), a["status"], a["used"], a["window"])
        res = perform(
            idx, tid, dict(before=fingerprint(a), fields=fields), shutil.which("codex.exe"), procenv
        )
        print("Applied", res)
        assert res["verified"]

    change({"model": "gpt-6.2-sol", "effort": "max", "approval": "never"})
    change({"model": "gpt-6.3-astra", "effort": "medium", "approval": "auto"})
    change({"effort": "high", "approval": "on-request"})
    start()
    read()
    resume()
finally:
    if proc.poll() is None:
        stop()
    http.shutdown()
    scratch.cleanup()
