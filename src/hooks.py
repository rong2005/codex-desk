"""Handle only exact Codex Desk templates. Never import or run a project Hook."""

from pathlib import Path, PurePosixPath
import functools, hashlib, os, re, zipfile, shutil, tempfile
import tomlkit as tk
from core import RX, guardcmd, safe, linked, ASSETS, EFFORTS

BUNDLE = ASSETS / "guard.zip"
MODEL_PATTERN = r"[A-Za-z0-9._-]{1,90}"
PY_MARK = "CodexDesk Python"


def file_hash(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


@functools.lru_cache(1)
def version():
    if not BUNDLE.is_file():
        raise ValueError("未找到内置检查包，请重新构建。")
    return file_hash(BUNDLE)[:16]


def program(store):
    return store / "guards" / ("python-" + version()) / "DeskGuard.exe"


def quoted(p):
    val = str(p)
    if any(c in val for c in "\n\r\"'%!&^|$<>`"):
        raise ValueError("检查程序路径含不支持的字符，请选择项目指令模式。")
    return "& '" + val + "'" if any(c in val for c in " ()") else val


def command(store, m, e):
    if not re.fullmatch(MODEL_PATTERN, m) or e not in EFFORTS:
        raise ValueError("固定规则需要明确的模型和档位。")
    return f"{quoted(program(store))} {m} {e}"


def install(store):
    target = program(store).parent
    safe(store, target)
    parent = target.parent
    parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(BUNDLE) as z:

        def unpack(d, verify=False):
            for info in z.infolist():
                f = PurePosixPath(info.filename)
                if f.is_absolute() or ".." in f.parts or "\\" in str(f) or ":" in str(f):
                    raise ValueError("检查程序文件不完整。")
                dest = d.joinpath(*f.parts)
                safe(d, dest)
                if info.is_dir():
                    continue
                src = z.read(info)
                if verify:
                    if (
                        not dest.is_file()
                        or dest.stat().st_size != len(src)
                        or dest.read_bytes() != src
                    ):
                        raise ValueError("检查程序校验失败，请检查已有文件。")
                else:
                    dest.parent.mkdir(exist_ok=True, parents=True)
                    with dest.open("xb") as out:
                        out.write(src)

        if not target.exists():
            scratch = Path(tempfile.mkdtemp(prefix="python-bundle-", dir=parent))
            try:
                unpack(scratch)
                unpack(scratch, True)
                try:
                    os.rename(scratch, target)
                except FileExistsError:
                    pass
            finally:
                if (
                    scratch.exists()
                    and scratch.resolve().parent == parent.resolve()
                    and not linked(scratch)
                ):
                    shutil.rmtree(scratch)
        unpack(target, True)
    return str(program(store))


def detect(doc):
    rows = (
        (doc.get("hooks") or {}).get("PreToolUse", [])
        if isinstance(doc.get("hooks", {}), dict)
        else None
    )
    if not isinstance(rows, list):
        return [], True
    matches = []
    other = False
    for ix, rule in enumerate(rows):
        if not isinstance(rule, dict):
            other = True
            continue
        mat = str(rule.get("matcher", ""))
        if mat and not any(k in mat for k in ("spawn_agent", "Agent", "collab", ".*", "*")):
            continue
        handlers = rule.get("hooks", [])
        if (
            mat not in (RX, RX.replace("]?s", "]s"))
            or set(rule) - {"matcher", "hooks"}
            or not isinstance(handlers, list)
            or len(handlers) != 1
            or not isinstance(handlers[0], dict)
        ):
            other = True
            continue
        h = handlers[0]
        cmd = str(h.get("command", ""))
        if h.get("type") != "command" or set(h) - {"type", "command", "timeout", "statusMessage"}:
            other = True
            continue
        pair = re.search(
            r"get\('model'\)=='([A-Za-z0-9._-]{1,90})' and a\.get\('reasoning_effort'\)=='([a-z]+)'",
            cmd,
        )
        if pair and pair[2] in EFFORTS and cmd == guardcmd(*pair.groups()):
            matches.append((ix, pair[1], pair[2], "py3", cmd))
            continue
        parts = cmd.rsplit(" ", 2)
        if len(parts) == 3:
            x, m, e = parts
            q = x[3:-1] if x.startswith("& '") and x.endswith("'") else x
            if (
                re.fullmatch(MODEL_PATTERN, m)
                and e in EFFORTS
                and re.fullmatch(r'[A-Za-z]:\\[^"<>|?*\r\n]+', q)
            ):
                try:
                    valid = quoted(Path(q)) == x
                except ValueError:
                    valid = False
                if valid:
                    if (
                        re.search(r"\\guards\\CodexDeskGuard-[0-9a-f]{16}\.exe$", q)
                        and h.get("statusMessage") == f"CodexDesk · {m} / {e}"
                    ):
                        matches.append((ix, m, e, "rust", cmd))
                        continue
                    if (
                        re.search(r"\\guards\\python-[0-9a-f]{16}\\DeskGuard\.exe$", q)
                        and h.get("statusMessage") == f"{PY_MARK} · {m} / {e}"
                    ):
                        matches.append((ix, m, e, "python", cmd))
                        continue
        other = True
    return matches, other


def update(doc, match, want, store, force=False):
    if not match and not want:
        return False
    if (
        match
        and want
        and match[1:3] == want
        and not force
        and doc["hooks"]["PreToolUse"][match[0]]["matcher"] == RX
    ):
        return False
    if want:
        m, e = want
        cmd = command(store, m, e)
        if not match:
            if "hooks" not in doc:
                doc.add("hooks", tk.table())
            if "PreToolUse" not in doc["hooks"]:
                doc["hooks"].add("PreToolUse", tk.aot())
            if not isinstance(doc["hooks"]["PreToolUse"], tk.items.AoT):
                raise ValueError("请保留自定义 Hook 的原始表结构。")
            group = tk.table()
            group.add("matcher", RX)
            a = tk.aot()
            h = tk.table()
            h.add("type", "command")
            h.add("timeout", 10)
            h.add("statusMessage", f"{PY_MARK} · {m} / {e}")
            h.add("command", cmd)
            a.append(h)
            group.add("hooks", a)
            doc["hooks"]["PreToolUse"].append(group)
        else:
            group = doc["hooks"]["PreToolUse"][match[0]]
            group["matcher"] = RX
            group["hooks"][0]["command"] = cmd
            group["hooks"][0]["statusMessage"] = f"{PY_MARK} · {m} / {e}"
    else:
        arr = doc["hooks"]["PreToolUse"]
        del arr[match[0]]
        if not arr:
            del doc["hooks"]["PreToolUse"]
        if not doc["hooks"]:
            del doc["hooks"]
    return True
