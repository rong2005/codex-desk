"""Check what the installed Codex binary reports using a loopback-only stub, with an empty test home."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, os, subprocess, threading, queue, time

w = Path(__file__).resolve().parent
import tempfile, tomllib

scratch = tempfile.TemporaryDirectory(dir=w)
home = Path(scratch.name) / "mock_home"
base = Path(scratch.name) / "testdata"
home.mkdir()
(base / ".codex").mkdir(parents=True)
import sys

# Codex sees an empty temporary home and a local-only Responses fixture.
# Only the known just-built guard binary is run. No user Hook trust is read or modified.
variant = "kit_verified"
from tests import fixture, key_for
import hooks

temp = Path(scratch.name)
c, template_dir, blank = fixture(temp / "isolated")
c.store = temp / ("内置 检查" if "--spaced" in sys.argv else "support")
c.scan()
k = key_for(template_dir)
v = c.describe(k)
proposal = c.preview(
    k,
    {
        "rev": v["rev"],
        "changes": {
            "agents.max_concurrent_threads_per_session": 32,
            "agents.default_subagent_reasoning_effort": "ultra",
        },
        "mode": "lock",
        "lang": "zh",
    },
)
c.commit(proposal["token"])
jsonfile = base / ".codex/config.toml"
jsonfile.write_bytes((template_dir / ".codex/config.toml").read_bytes())
(base / "AGENTS.md").write_bytes((template_dir / "AGENTS.md").read_bytes())
test_command = tomllib.loads(jsonfile.read_text("utf8"))["hooks"]["PreToolUse"][0]["hooks"][0][
    "command"
]
assert test_command == hooks.command(c.store, "gpt-6.3-astra", "ultra")
hooks.install(c.store)
assert hooks.program(c.store).resolve().is_relative_to(temp.resolve())
model = "gpt-6.3-astra"
template = dict(
    model=model,
    reasoning_effort="ultra",
    fork_turns="none",
    task_name="/",
    message="Invalid path for an offline filter test",
)
tests = [
    (e, dict(template, reasoning_effort=e), e == "ultra")
    for e in ["high", "max", "xhigh", "ultra", "persistent", "low", "medium"]
]
tests.extend(
    [
        ("other-model", dict(template, model="gpt-6.2-sol"), False),
        ("full-history", dict(template, fork_turns="all"), False),
    ]
)
for key in ("model", "reasoning_effort", "fork_turns"):
    tests.append(("no-" + key, {n: v for n, v in template.items() if n != key}, False))
if variant == "kit":
    tests = tests[:2]
results = {}
statuses = []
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
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if self.headers.get("content-encoding") == "zstd":
            print("request compressed")
        elif body.startswith(b"{"):
            j = json.loads(body)
            inputs = json.dumps(j.get("input", []), ensure_ascii=False)
            for el in j.get("input", []):
                if el.get("type") == "function_call_output":
                    results[el.get("call_id")] = str(el.get("output"))
            if count == 1:
                assert "33 available concurrency slots" in inputs and "并行 32 个直接子代理" in inputs
                print(
                    "33 slots and project instructions, tool namespace:",
                    [
                        (t["type"], t.get("name"))
                        for m in j["input"]
                        if m["type"] == "additional_tools"
                        for t in m["tools"]
                        if t.get("name") == "collaboration"
                    ],
                )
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
        if 3 <= count < 3 + len(tests):
            name, args, expect = tests[count - 3]
            # Invalid task path prevents any agent from being created after the hook. Only use the loopback fixture.
            assert args["task_name"] == "/"
            message = dict(
                type="function_call",
                name="spawn_agent",
                namespace="collaboration",
                id=f"fc_mock_{count}",
                call_id=f"mock_{name}",
                arguments=json.dumps(args),
            )
        response = {"id": f"resp_offline_{count}", "status": "in_progress"}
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


def identify_test_hook():
    proc = subprocess.Popen(
        ["codex.exe", "app-server", "--stdio", "--strict-config"],
        cwd=base,
        env=procenv,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        encoding="utf-8",
    )

    def rpc(method, params, idx=None):
        req = dict(method=method, params=params)
        if idx is not None:
            req["id"] = idx
        proc.stdin.write(json.dumps(req) + "\n")
        proc.stdin.flush()
        if idx is not None:
            for line in proc.stdout:
                payload = json.loads(line)
                if payload.get("id") == idx:
                    return payload["result"]

    try:
        rpc(
            "initialize",
            dict(
                clientInfo=dict(name="offline-hook-fixture", version="1"),
                capabilities={"experimentalApi": True},
            ),
            1,
        )
        rpc("initialized", {})
        meta = rpc("hooks/list", dict(cwds=[str(base)]), 2)["data"][0]["hooks"][0]
        assert (
            meta["command"].strip() == test_command.strip()
            and Path(meta["sourcePath"]) == jsonfile
            and Path(scratch.name) in jsonfile.parents
        )
        return meta["key"], meta["currentHash"]
    finally:
        proc.stdin.close()
        proc.wait(4)


key, approved = identify_test_hook()
with (home / "config.toml").open("a", encoding="utf8") as fp:
    fp.write(f"\n[hooks.state.{json.dumps(key)}]\ntrusted_hash={json.dumps(approved)}\n")
proc = subprocess.Popen(
    ["codex.exe", "app-server", "--stdio", "--strict-config"],
    cwd=base,
    env=procenv,
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.DEVNULL,
    encoding="utf-8",
)
out = queue.Queue()


def pump():
    for line in proc.stdout:
        out.put(json.loads(line))
    out.put({"error": "End of stream"})


threading.Thread(target=pump, daemon=True).start()


def send(method, params, i=None):
    v = {"method": method, "params": params}
    if i is not None:
        v["id"] = i
    proc.stdin.write(json.dumps(v) + "\n")
    proc.stdin.flush()


def get(i):
    while True:
        item = out.get(timeout=10)
        if "error" in item:
            raise RuntimeError(str(item)[:500])
        if item.get("id") == i:
            return item["result"]


try:
    send(
        "initialize",
        {
            "clientInfo": {"name": "offline_window_check", "version": "0.1"},
            "capabilities": {"experimentalApi": True},
        },
        1,
    )
    get(1)
    send("initialized", {})
    send(
        "thread/start",
        {"cwd": str(base), "ephemeral": True, "sandbox": "read-only", "approvalPolicy": "never"},
        2,
    )
    th = get(2)
    print("effective:", th["model"], th["modelProvider"], th["reasoningEffort"])
    assert th["modelProvider"] == "localfixture"
    send("hooks/list", {"threadId": th["thread"]["id"]}, 91)
    item = get(91)["data"][0]["hooks"][0]
    print("isolated", variant, item["currentHash"][:20], item["trustStatus"], item["enabled"])
    assert item["trustStatus"] == "trusted" and item["currentHash"] == approved and item["enabled"]
    for n, effort in enumerate(["ultra", "max", "ultra"]):
        send(
            "turn/start",
            {
                "threadId": th["thread"]["id"],
                "input": [{"type": "text", "text": "offline context check", "text_elements": []}],
                "effort": effort,
            },
            3 + n,
        )
        window = None
        while True:
            msg = out.get(timeout=10)
            if "error" in msg or msg.get("method") == "error":
                raise RuntimeError(str(msg)[:480])
            if msg.get("method") == "hook/completed":
                statuses.append(msg["params"]["run"]["status"])
            if msg.get("method") == "thread/tokenUsage/updated":
                window = msg["params"]["tokenUsage"]["modelContextWindow"]
            if msg.get("method") == "turn/completed":
                print(
                    "simulated",
                    effort,
                    "status",
                    msg["params"]["turn"]["status"],
                    "modelContextWindow",
                    window,
                    "stub requests",
                    count,
                )
                break
        assert window == 828400
    for name, args, expect in tests:
        desc = results.get("mock_" + name, "")
        denied = "blocked by PreToolUse hook" in desc and "Retry spawn_agent" in desc
        passed = "agent_name must not contain" in desc
        print(name, "blocked" if denied else "passed to validation" if passed else desc[:240])
        if variant == "kit_verified":
            assert passed if expect else denied
    print("hook notification states", statuses)
    if variant == "kit_verified":
        assert (
            len(statuses) == len(tests)
            and statuses.count("blocked") == len(tests) - 1
            and statuses.count("completed") == 1
        )
finally:
    proc.stdin.close()
    try:
        proc.wait(3)
    except subprocess.TimeoutExpired:
        proc.terminate()
    http.shutdown()
    scratch.cleanup()
