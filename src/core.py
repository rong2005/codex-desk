"""Local project discovery and reversible configuration edits. No model calls."""

from __future__ import annotations
import collections, datetime as dt, hashlib, json, os, re, secrets, shutil, sqlite3, stat, tempfile, threading, tomllib
from pathlib import Path
import tomlkit as tk
from contextlib import closing

ASSETS = Path(__file__).resolve().parent
OLD = (ASSETS / "legacy.md").read_text(encoding="utf-8").strip()
STAMP = "<!-- codex-desk:agents:v1 -->"
END = "<!-- /codex-desk:agents -->"
PDIR = "<!-- codex-desk:files:v1 -->"
PEND = "<!-- /codex-desk:files -->"
MODEL = "gpt-6.3-astra"
EFFORTS = ["low", "medium", "high", "xhigh", "max", "ultra", "persistent"]
M = "model"
E = "model_reasoning_effort"
W = "model_context_window"
C = "model_auto_compact_token_limit"
V2 = "features.multi_agent_v2"
EN = "agents.enabled"
N = "agents.max_concurrent_threads_per_session"
LEG = "agents.max_threads"
SM = "agents.default_subagent_model"
SE = "agents.default_subagent_reasoning_effort"
SB = "sandbox_mode"
AP = "approval_policy"
NET = "sandbox_workspace_write.network_access"
LABELS = {
    M: "主代理模型",
    E: "主代理推理",
    W: "上下文窗口",
    C: "自动压缩阈值",
    EN: "启用子代理",
    V2: "新版子代理调度",
    N: "并发上限",
    SM: "子代理模型",
    SE: "子代理推理",
    SB: "沙箱范围",
    AP: "审批策略",
    NET: "工作区联网",
}
FIELD_KEYS = set(LABELS)
RX = r"^(Agent|spawn_agent|collaboration[./:]?spawn_agent)$"
MISSING = object()


def file_digest(b):
    return hashlib.sha256(b).hexdigest() if b is not None else "-"


def norm(s):
    s = str(s)
    if s.startswith("\\\\?\\"):
        s = s[4:]
    return Path(os.path.abspath(s))


def pc(p):
    return os.path.normcase(str(p))


def key_for(p):
    return hashlib.sha256(pc(p).encode("utf8")).hexdigest()[:24]


def json_read(p, d=None):
    try:
        return json.loads(p.read_text(encoding="utf-8-sig"))
    except (ValueError, OSError):
        return d


def linked(p):
    try:
        return (
            p.is_symlink()
            or (hasattr(p, "is_junction") and p.is_junction())
            or bool(getattr(p.lstat(), "st_file_attributes", 0) & 1024)
        )
    except FileNotFoundError:
        return False


def safe(base, p):
    if not p.is_absolute() or not p.is_relative_to(base) or ".." in p.parts:
        raise ValueError("目标超出所选目录。")
    for d in (*reversed(p.parents), p):
        if linked(d):
            raise ValueError("目标包含链接或重解析点，请直接选择真实目录。")
    if p.exists() and p.is_file() and p.stat().st_nlink > 1:
        raise ValueError("目标是硬链接，已停止写入。")


def read(p, size=4_194_304):
    try:
        if linked(p):
            raise ValueError("目标包含链接或重解析点，请直接选择真实目录。")
        if p.stat().st_size > size:
            raise ValueError("文件超过 4 MB，建议手动检查。")
        return p.read_bytes()
    except FileNotFoundError:
        return None


def unpack(b):
    return (b or b"").decode("utf-8-sig")


def reencode(b, s):
    if b and b"\r\n" in b:
        s = s.replace("\r\n", "\n").replace("\n", "\r\n")
    return (b"\xef\xbb\xbf" if b and b.startswith(b"\xef\xbb\xbf") else b"") + s.encode("utf8")


def atomic(p, b):
    p.parent.mkdir(parents=True, exist_ok=True)
    f = tempfile.NamedTemporaryFile(prefix=".cd-", suffix=".tmp", dir=p.parent, delete=False)
    try:
        with f:
            f.write(b)
            f.flush()
            os.fsync(f.fileno())
        os.replace(f.name, p)
    finally:
        if os.path.exists(f.name):
            os.unlink(f.name)


def nested(obj, k, d=None):
    for part in k.split("."):
        if not isinstance(obj, dict) or part not in obj:
            return d
        obj = obj[part]
    return obj


def patch(obj, k, v):
    parts = k.split(".")
    for x in parts[:-1]:
        if x not in obj:
            if v is None:
                return
            obj[x] = tk.table() if not isinstance(obj, dict) or hasattr(obj, "as_string") else {}
        obj = obj[x]
    if v is None:
        obj.pop(parts[-1], None)
    else:
        obj[parts[-1]] = v


def values(doc):
    data = {
        k: nested(doc, k)
        for k in LABELS
        if (
            type(nested(doc, k))
            in ((int,) if k in (N, W, C) else (bool,) if k in (EN, NET, V2) else (str,))
        )
    }
    if N not in data and type(nested(doc, LEG)) is int:
        data[N] = nested(doc, LEG)
    return data


def safe_err(e):
    if isinstance(e, UnicodeError):
        return "文件编码不是 UTF-8，请检查编码。"
    if isinstance(e, tomllib.TOMLDecodeError):
        mark = re.search(r"line \d+, column \d+", str(e))
        return "TOML 语法无效，请先修复。" + (mark.group() if mark else "")
    if isinstance(e, OSError):
        return "文件访问失败。" + str(e.strerror or "请检查读写权限。")
    if isinstance(e, ValueError) and e.__class__ == ValueError:
        return str(e)[:220]
    return "无法处理此配置，未确认的内容不会写入。" + type(e).__name__


def connect(p):
    con = sqlite3.connect(p.as_uri() + "?mode=ro", uri=True, timeout=0.7)
    con.execute("PRAGMA query_only=ON")
    return con


def model_list(home):
    got = {}
    info = json_read(home / "models_cache.json", {}) or {}
    for i in (info.get("models") or []) if isinstance(info, dict) else []:
        if not isinstance(i, dict):
            continue
        k = i.get("slug", "")
        if (
            i.get("visibility", "list") != "list"
            or type(k) != str
            or not re.fullmatch(r"[a-zA-Z0-9_.-]{1,90}", k)
        ):
            continue
        levels = [
            x
            for r in (i.get("supported_reasoning_levels") or [])
            for x in [r.get("effort") if isinstance(r, dict) else r]
            if x in EFFORTS
        ]
        if not levels:
            continue
        n = i.get("context_window") or 0
        if type(n) != int or n <= 0:
            n = 0
        top = i.get("max_context_window")
        if type(top) != int or top < n:
            top = n
        pct = i.get("effective_context_window_percent")
        if type(pct) != int or not 0 < pct <= 100:
            pct = 100
        # A preset is not a recorded event. Only predict a target for known catalog shapes.
        v = i.get("multi_agent_version")
        version = v if v in ("v1", "v2") else None
        request = i.get("multi_agent_reasoning_effort")
        if request is None and version == "v2":
            request = "max"
        if "ultra" not in levels or request not in levels or request in ("ultra", "persistent"):
            request = None
        got[k] = {
            "agentVersion": version,
            "ultraRequest": request,
            "slug": k,
            "name": i["display_name"] if isinstance(i.get("display_name"), str) else k,
            "levels": levels,
            "default": i["default_reasoning_level"]
            if i.get("default_reasoning_level") in levels
            else levels[0],
            "window": n,
            "maximum": top,
            "pct": pct,
        }
    if got:
        return got, True
    return {
        MODEL: dict(
            slug=MODEL,
            name="GPT-6.3 Astra",
            levels=EFFORTS,
            default="medium",
            window=272000,
            maximum=872000,
            pct=95,
        )
    }, False


def request_effort(info, effort):
    """Estimate from current catalog metadata. Never use a forecast as launch evidence."""
    if not info or effort not in info.get("levels", ()) or effort == "persistent":
        return None
    return info.get("ultraRequest") if effort == "ultra" else effort


def resolved_agents(v, catalog):
    main = v.get(M)
    primary_effort = v.get(E) or catalog.get(main, {}).get("default")
    sub = v.get(SM) or main
    sub_effort = v.get(SE) or (
        catalog.get(sub, {}).get("default") if v.get(SM) else primary_effort
    )
    return main, primary_effort, sub, sub_effort


def guide(n, m, e, language="zh"):
    limit = f"同一会话最多并行 {n} 个直接子代理。" if n else "遵守会话的并发上限。"
    args = ['fork_turns="none"']
    if m:
        args.append(f'model="{m}"')
    if e:
        args.append(f'reasoning_effort="{e}"')
    if language == "en":
        count = (
            f"Use at most {n} concurrent direct subagents."
            if n
            else "Observe the configured session limit."
        )
        return "\n".join(
            [
                STAMP,
                "## Subagent settings",
                "",
                f"- The primary agent coordinates independent tasks. {count} Do not delegate further from a subagent.",
                "- Pass " + ", ".join(args) + " explicitly on each spawn_agent call.",
                "- Each subagent starts without parent history. Include context, ownership and acceptance criteria. Avoid overlapping writes.",
                "- Wait or process in batches if slots are full. Report unavailable models or effort levels without changing them.",
                END,
            ]
        )
    return "\n".join(
        [
            STAMP,
            "## 子代理的模型与分工",
            "",
            f"- 需要并行工作时由主代理分配独立任务。{limit}子代理不再创建下一级代理。",
            "- 每次调用 spawn_agent 都要显式传入 " + "、".join(args) + "。未指定的参数沿用配置。",
            "- 独立启动的子代理看不到上文，请提供目标、必要背景、负责的文件和验收标准，避免多个代理同时改写同一文件。",
            "- 没有名额时等待或分批执行。模型或推理档位不可用时报告原因，不自行更换。",
            END,
        ]
    )


def folder_guide(language="zh"):
    if language == "en":
        return (
            PDIR
            + "\n## Project files\n\n- Use this file’s parent as the project root. Preserve existing structure. Place new deliverables in outputs, working files in work and temporary data in work/tmp unless the user specifies another location.\n"
            + PEND
        )
    return (
        PDIR
        + "\n## 项目文件保存位置\n\n- 此文件所在目录为项目根目录。保留现有文件结构。新增独立成果放在 outputs，工作文件放在 work，临时文件放在 work/tmp。用户指定其他目录时以用户要求为准。\n"
        + PEND
    )


def guide_info(s):
    s = s.replace("\r\n", "\n")
    if s.count(OLD) + s.count(STAMP) > 1 or s.count(STAMP) != s.count(END):
        return ""
    if OLD in s:
        return OLD
    if s.count(STAMP) == 1 and s.count(END) == 1 and s.find(STAMP) < s.find(END):
        return s[s.find(STAMP) : s.find(END) + len(END)]
    return ""


def change_block(text, previous, now):
    if previous:
        return text.replace(previous, now, 1)
    if not now:
        return text
    return (text.rstrip() + "\n\n" if text.strip() else "") + now + "\n"


def guardcmd(m, e):
    if not re.fullmatch("[A-Za-z0-9._-]{1,90}", m) or e not in EFFORTS:
        raise ValueError("固定规则需要明确的模型和档位。")
    return (
        "py -3 -I -S -B -c \"import json,sys; a=json.load(sys.stdin.buffer).get('tool_input'); "
        "ok=isinstance(a,dict) and a.get('fork_turns')=='none' "
        f"and a.get('model')=='{m}' and a.get('reasoning_effort')=='{e}'; "
        f"ok or print('Retry spawn_agent with fork_turns=none, model={m} and reasoning_effort={e}. Include the relevant context in message.',file=sys.stderr); sys.exit(0 if ok else 2)\""
    )


def as_string(v):
    if v is None:
        return "未设置"
    if type(v) == bool:
        return "开启" if v else "关闭"
    return str(v)[:160]


def display_pair(v):
    return f"{v[0]} / {v[1]}" if v else "无"


def join_path_info(folder):
    return folder / "work" / "tmp"


def model_check(v, catalog, edit):
    for role in ((M, E), (SM, SE)):
        mk, ek = role
        k = v.get(mk, v.get(M, MODEL))
        c = catalog.get(k)
        if not c:
            continue
        e = v.get(ek)
        if (
            e
            and e not in c["levels"]
            and (edit.intersection({mk, ek}) or (mk == SM and M in edit and SM not in v))
        ):
            raise ValueError(f"{k} 不支持 {e}。请改用其他推理档位。")
    c = catalog.get(v.get(M, MODEL))
    if c and c["maximum"] and (W in edit or M in edit) and v.get(W, 0) > c["maximum"]:
        raise ValueError(f"该主模型的最高窗口为 {c['maximum']:,} tokens，请调整窗口。")
    if c and edit.intersection({C, W, M}) and v.get(C) and v.get(W, c["window"]):
        if v[C] > v.get(W, c["window"]):
            raise ValueError("压缩阈值超过上下文窗口。请调整阈值或恢复默认。")


def valid_patch(p, catalog):
    if not isinstance(p, dict) or not set(p) <= FIELD_KEYS:
        raise ValueError("配置字段无效。")
    for key, v in p.items():
        if v is None:
            continue
        if key in (M, SM):
            ok = isinstance(v, str) and v in catalog
        elif key in (E, SE):
            ok = v in EFFORTS
        elif key == SB:
            ok = v in ("read-only", "workspace-write", "danger-full-access")
        elif key == AP:
            ok = v in ("on-request", "never")
        elif key in (W, C, N):
            ok = type(v) == int and 1 <= v <= (32 if key == N else 100_000_000)
        else:
            ok = type(v) == bool
        if not ok:
            raise ValueError(f"请检查「{LABELS[key]}」的取值。")


def known_folders(s, p):
    for value in (
        folder_guide(),
        folder_guide("en"),
        (ASSETS / "folders.md").read_text("utf-8").strip().replace("{BASE}", str(p)),
    ):
        if s.count(value) == 1:
            return value
    return ""
