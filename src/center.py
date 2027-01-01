"""Local-only catalog and changeset coordinator."""

from core import *
import hooks


class Center:
    def __init__(self, home=None, store=None, documents=None):
        self.home = norm(home or os.environ.get("CODEX_HOME") or Path.home() / ".codex")
        self.store = store or Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "CodexDesk"
        self.docs = documents or Path.home() / "Documents/Codex"
        self.lock = threading.RLock()
        self.cancel = False
        self.dirty = False
        self.entries = {}
        self.plan = None
        self.progress = ""
        self.manual = set()
        raw = json_read(self.store / "folders.json", [])
        if type(raw) == list:
            for p in raw:
                if type(p) == str and re.match(r"^[a-zA-Z]:[\\/]", p):
                    self.manual.add(str(norm(p)))

    def remember(self):
        safe(self.store, self.store / "folders.json")
        atomic(
            self.store / "folders.json",
            json.dumps(sorted(self.manual), ensure_ascii=False).encode("utf8"),
        )

    def add_folder(self, path, deep=False):
        base = norm(path)
        if not base.is_dir() or linked(base) or not re.match(r"^[A-Za-z]:[\\/]", str(base)):
            raise ValueError("请选择本机本地文件夹。")
        if base == self.home:
            return dict(found=1, key="global", skipped=0)
        if not deep:
            before = set(self.manual)
            try:
                self.manual.add(str(base))
                self.remember()
            except Exception:
                self.manual = before
                raise
            return dict(found=1, key=key_for(base), skipped=0)
        found = []
        skipped = 0

        def skip(e):
            nonlocal skipped
            skipped += 1

        omit = {
            ".git",
            ".codex",
            ".hg",
            ".svn",
            "node_modules",
            ".venv",
            "venv",
            ".cache",
            "__pycache__",
            "$recycle.bin",
            "system volume information",
            "windows",
            "program files",
            "program files (x86)",
            "appdata",
            "programdata",
        }
        for n, (s, dirs, files) in enumerate(
            os.walk(base, topdown=True, onerror=skip, followlinks=False)
        ):
            if self.cancel:
                break
            p = Path(s)
            if n % 30 == 0:
                self.progress = f"已检查 {n + 1:,} 个目录 · 发现 {len(found)} 个项目"
            try:
                names = set(x.lower() for x in dirs + files)
                if (
                    (
                        ".codex" in names
                        and (
                            (p / ".codex/config.toml").is_file()
                            or (p / ".codex/hooks.json").is_file()
                            or (p / ".codex/agents").is_dir()
                        )
                    )
                    or ".git" in names
                    or "agents.md" in names
                    or "agents.override.md" in names
                ):
                    if p != self.home:
                        found.append(str(p))
                dirs[:] = [x for x in dirs if x.lower() not in omit and not linked(p / x)]
            except OSError:
                skipped += 1
                dirs[:] = []
        self.progress = ""
        if self.cancel:
            return dict(found=0, key="", skipped=skipped, cancel=True)
        before = set(self.manual)
        try:
            self.manual.update(found)
            self.remember()
        except Exception:
            self.manual = before
            raise
        return dict(
            found=len(found),
            key=key_for(found[0]) if found else "",
            skipped=skipped,
            cancel=self.cancel,
        )

    def scan(self):
        self.plan = None
        h = self.home
        main = h / "config.toml"
        self.catalog, fromcache = model_list(h)
        notes = []
        allroots = {}

        def add(path, src, name=None, trust=None):
            if type(path) != str or not path:
                return
            path = path.removeprefix("\\\\?\\")
            if not re.match(r"^[A-Za-z]:[\\/]", path) or "\x00" in path:
                return
            p = norm(path)
            if (
                p == h
                or p == self.store
                or p.is_relative_to(h / "sessions")
                or p.is_relative_to(h / "plugins")
            ):
                return
            uid = key_for(p)
            tmp = allroots.setdefault(
                uid, dict(key=uid, path=str(p), name=p.name or str(p), sources=[], trust=None)
            )
            if src not in tmp["sources"]:
                tmp["sources"].append(src)
            if name and isinstance(name, str):
                tmp["name"] = name
            if trust:
                tmp["trust"] = trust

        try:
            cfg = tomllib.loads(unpack(read(main)))
            for p, v in cfg.get("projects", {}).items():
                if isinstance(v, dict):
                    add(p, "已登记", trust=v.get("trust_level"))
        except Exception as exc:
            notes.append("全局配置读取失败。" + safe_err(exc))

        def collect(pack):
            if type(pack) == dict:
                pack = list(pack.values())
            for item in pack if isinstance(pack, list) else []:
                if isinstance(item, str):
                    add(item, "桌面端")
                    continue
                if not isinstance(item, dict):
                    continue
                paths = item.get("rootPaths", []) or [item.get("path") or item.get("rootPath")]
                if not isinstance(paths, list):
                    continue
                for p in paths:
                    add(p, "桌面端", item.get("name") or item.get("label"))

        old = json_read(h / ".codex-global-state.json", {}) or {}
        if isinstance(old, dict):
            for name in ("local-projects", "electron-saved-workspace-roots", "workspace-roots"):
                collect(old.get(name))
        db = h / ".codex-global-state.sqlite"
        if db.is_file():
            try:
                with closing(connect(db)) as conn:
                    for (val,) in conn.execute(
                        "SELECT value FROM settings WHERE key IN ('local-projects','electron-saved-workspace-roots','workspace-roots')"
                    ):
                        collect(json.loads(val))
            except Exception:
                notes.append("桌面端项目索引不可用，已使用其他来源。")
        state_files = [
            f for f in h.glob("state*.sqlite") if re.fullmatch(r"state(_\d+)?\.sqlite", f.name)
        ]
        for db in sorted(state_files, reverse=True):
            try:
                with closing(connect(db)) as conn:
                    for (p,) in conn.execute("SELECT DISTINCT cwd FROM threads WHERE cwd IS NOT NULL"):
                        add(p, "会话目录")
            except sqlite3.Error:
                notes.append(db.name + " 目录索引读取失败。")
        for path in sorted(self.manual):
            add(path, "手动添加")
        if (h / "worktrees").is_dir():
            try:
                for g in (h / "worktrees").glob("*/*/.git"):
                    add(str(g.parent), "工作树")
            except OSError:
                notes.append("部分工作树不可读。")
        # Include nested .codex layers on known working paths, without walking every drive.
        for row in list(allroots.values()):
            p = Path(row["path"])
            if (p / ".git").exists():
                continue
            for parent in p.parents:
                if parent == h.parent or parent == self.docs.parent:
                    break
                if (parent / ".codex/config.toml").is_file() and parent != h.parent:
                    add(str(parent), "父目录")
                if (parent / ".git").exists():
                    break
        g = dict(
            key="global", path=str(h), name="全局设置", sources=["用户配置"], trust=None, group="global"
        )
        for row in allroots.values():
            p = Path(row["path"])
            scratch = p.parent.parent.name.lower() == "codex" and bool(
                re.fullmatch(r"\d{4}-\d\d-\d\d", p.parent.name)
            )
            has = any(
                (p / n).exists()
                for n in (
                    ".git",
                    "AGENTS.md",
                    "AGENTS.override.md",
                    ".codex/config.toml",
                    ".codex/hooks.json",
                )
            )
            row["group"] = (
                "history" if row["sources"] == ["会话目录"] and scratch and not has else "project"
            )
        listing = [g] + sorted(
            allroots.values(),
            key=lambda q: (
                q["group"] != "project",
                not (Path(q["path"]) / ".codex/config.toml").is_file(),
                q["name"].casefold(),
                q["path"].lower(),
            ),
        )
        self.entries = {}
        for row in listing:
            p = Path(row["path"])
            isglobal = row["key"] == "global"
            f = (p if isglobal else p / ".codex") / "config.toml"
            row.update(config=str(f), exists=p.is_dir(), file=f.is_file(), manual=str(p) in self.manual)
            row["summary"] = {}
            try:
                safe(p, f)
                doc = tomllib.loads(unpack(read(f)))
                vals = values(doc)
                row["summary"] = {
                    "override": len(vals),
                    "n": vals.get(N),
                    "effort": vals.get(SE),
                    "model": vals.get(SM),
                    "lock": bool(hooks.detect(doc)[0]),
                }
            except Exception as ex:
                row["problem"] = safe_err(ex)
            self.entries[row["key"]] = row
        return dict(
            rows=listing,
            catalog=self.catalog,
            cache=fromcache,
            home=str(h),
            notes=notes,
            py=bool(shutil.which("py.exe")),
        )

    def item(self, key):
        if key not in self.entries:
            raise ValueError("项目已变化，请重新扫描。")
        return self.entries[key]

    def paths(self, key):
        p = Path(self.item(key)["path"])
        return {"config.toml": Path(self.item(key)["config"]), "AGENTS.md": p / "AGENTS.md"}

    def bases(self, key):
        g = self.home / "config.toml"
        if key == "global":
            return []
        p = Path(self.item(key)["path"])
        parents = []
        if not (p / ".git").exists():
            for q in p.parents:
                if q == self.home.parent or q == self.docs.parent:
                    break
                if (q / ".codex/config.toml").is_file():
                    parents.insert(0, q / ".codex/config.toml")
                if (q / ".git").exists():
                    break
        return [g] + parents

    def snapshot(self, key):
        item = self.item(key)
        p = Path(item["path"])
        paths = self.paths(key)
        if not p.is_dir() and not (key == "global" and not p.exists()):
            raise ValueError("此目录已移动、被删除或暂时不可用。")
        for path in paths.values():
            safe(p, path)
        g = key == "global"
        cfg = paths["config.toml"]
        deps = self.bases(key)
        for file in deps:
            if linked(file) or linked(file.parent):
                raise ValueError("上级配置是链接，无法安全合并。")
        others = [cfg.parent / "hooks.json", p / "AGENTS.override.md"]
        if not g:
            others += [self.home / "hooks.json"]
        blob = {f: read(f) for f in [*deps, *paths.values(), *others] if not linked(f)}
        hashes = {str(f): file_digest(b) for f, b in blob.items()}
        rev = hashlib.sha256(json.dumps(hashes, sort_keys=True).encode()).hexdigest()
        docs = {f: tomllib.loads(unpack(blob[f])) for f in deps + [cfg]}
        doc = docs[cfg]
        text = unpack(blob[paths["AGENTS.md"]]).replace("\r\n", "\n")
        local = values(doc)
        parent = {}
        origin = {}
        notes = []
        for f in deps:
            parent.update(values(docs[f]))
            origin.update(
                {k: "全局" if f == self.home / "config.toml" else "上级项目" for k in values(docs[f])}
            )
        marks, unknown = hooks.detect(doc)
        marker = guide_info(text)
        if not g:
            if item.get("trust") == "untrusted":
                notes.append("此项目明确未受信任，Codex 会跳过项目配置。请在 Codex 内自行核对项目。")
            elif not item.get("trust"):
                notes.append("未找到该目录的直接信任记录。Codex 只加载受信任项目的本地设置。")
            if len(deps) > 1:
                notes.append("存在上级项目配置。已按目录层级估算继承值，请注意实际工作区根目录。")
        inherited = [list(mark[1:3]) for f in deps for mark in hooks.detect(docs[f])[0]]
        hook_disabled = False
        for layer in docs.values():
            value = nested(layer, "features.hooks")
            if type(value) is bool:
                hook_disabled = not value
        if len(marks) > 1:
            notes.append("检测到多条固定规则，已停用自动同步。")
        if (
            unknown
            or any(hooks.detect(docs[f])[0] or hooks.detect(docs[f])[1] for f in deps)
            or any(f.is_file() for f in others if f.name == "hooks.json")
        ):
            notes.append("项目已有其他 Hook，可能影响子代理。助手会保留这些规则。")
        if (p / "AGENTS.override.md").exists():
            notes.append("AGENTS.override.md 优先于 AGENTS.md，请手动核对指令。")
        if (STAMP in text or END in text) and not marker:
            notes.append("调度标记不完整，已禁止自动修改调度规则。")
        if "spawn_agent" in text and not marker:
            notes.append("AGENTS.md 有自定义代理指令，保存时将保留原文。")
        if any("default_permissions" in j for j in docs.values()):
            notes.append("检测到命名权限配置。为避免冲突，此范围不直接改写沙箱模式。")
        if nested(doc, LEG) != None:
            notes.append("检测到旧版 max_threads，调整并发上限时会转换为新版键。")
        if not g and (self.home / "AGENTS.md").exists():
            try:
                if not linked(self.home / "AGENTS.md") and "spawn_agent" in unpack(
                    read(self.home / "AGENTS.md")
                ):
                    notes.append("用户级 AGENTS.md 包含调度指令，可能叠加生效。")
            except (OSError, ValueError):
                pass
        if any(
            "approval_policy" in j and isinstance(j["approval_policy"], dict) for j in docs.values()
        ):
            notes.append("检测到细分审批策略。该策略保留原样。")
        dirs = cfg.parent / "agents"
        roles = sorted([k for k, v in (doc.get("agents") or {}).items() if type(v) == dict])
        if dirs.is_dir() and not linked(dirs):
            roles.extend(x.name for x in dirs.glob("*.toml") if x.is_file())
        if roles:
            notes.append("自定义角色可覆盖默认模型或推理设置。")
        temps = {k: nested(doc, "shell_environment_policy.set." + k) for k in ("TEMP", "TMP", "TMPDIR")}
        has_dirs = all(v and pc(v) == pc(join_path_info(p)) for v in temps.values())
        allow_dirs = not any(temps.values())
        folder = known_folders(text, p)
        fixedfiles = ("## 项目文件保存位置" in text or PDIR in text or PEND in text) and not folder
        allow_dirs = allow_dirs or bool(has_dirs and folder)
        invalid_marker = (STAMP in text or END in text or OLD in text) and not marker
        guard_kind = marks[0][3] if len(marks) == 1 else ""
        guard_missing = bool(
            guard_kind in ("python", "rust")
            and not Path(marks[0][4].rsplit(" ", 2)[0].removeprefix("& '").removesuffix("'")).is_file()
        )
        if guard_missing:
            notes.append("启动检查程序缺失，请重新生成。")
        if guard_kind == "py3" and not shutil.which("py.exe"):
            notes.append("旧检查需要 py -3，可换用内置 Python 检查。")
        if fixedfiles and not has_dirs:
            notes.append("项目已有自定义文件保存规则。现有规则保留原样。")
        profile = any("default_permissions" in j for j in docs.values())
        aps = any(isinstance(j.get(AP), dict) for j in docs.values())
        view = dict(
            key=key,
            rev=rev,
            local=local,
            parent=parent,
            origin=origin,
            notes=notes,
            roles=roles,
            guardKind=guard_kind,
            guardMissing=guard_missing,
            inheritedLocks=inherited,
            hooksDisabled=hook_disabled,
            lock=list(marks[0][1:3]) if len(marks) == 1 else [],
            mode=("lock" if marks else "guide" if marker else "config"),
            syncAllowed=len(marks) < 2
            and not invalid_marker
            and not (p / "AGENTS.override.md").exists(),
            folders=bool(has_dirs and (folder or fixedfiles)),
            dirsAllowed=allow_dirs
            and not g
            and not fixedfiles
            and not p.joinpath("AGENTS.override.md").is_file(),
            fixedfiles=fixedfiles,
            temp=next((str(v) for v in temps.values() if v), ""),
            profile=profile,
            customApproval=aps,
            backups=self.backups(key),
            rules=bool(marker),
            guideFile=paths["AGENTS.md"].is_file(),
            hasConfig=blob[cfg] is not None,
        )
        return view, doc, blob, marks, text, marker

    def describe(self, key):
        self.plan = None
        return self.snapshot(key)[0]

    def vault(self, key):
        return self.paths(key)["config.toml"].parent / "backups" / "CodexDesk"

    def backups(self, key):
        folder = self.vault(key)
        safe(Path(self.item(key)["path"]), folder)
        if not folder.is_dir():
            return []
        items = []
        for sub in sorted(folder.iterdir(), key=lambda q: q.lstat().st_mtime_ns, reverse=True):
            if (
                not re.fullmatch(r"\d{8}-\d{6}-[0-9a-f]{8,20}", sub.name)
                or not sub.is_dir()
                or linked(sub)
            ):
                continue
            f = sub / "manifest.json"
            if not f.is_file() or linked(f) or f.stat().st_size > 18000:
                continue
            info = json_read(f, {})
            if (
                not isinstance(info, dict)
                or info.get("key") != key
                or not isinstance(info.get("files"), dict)
                or not info["files"]
            ):
                continue
            if not set(info["files"]) <= set(self.paths(key)):
                continue
            paths = self.paths(key)
            if not all(type(x) == dict for x in info["files"].values()):
                continue
            ok = all(file_digest(read(paths[k])) == m.get("after") for k, m in info["files"].items())
            items.append(
                dict(
                    id=sub.name,
                    time=str(info.get("when", ""))[:19],
                    files=list(info["files"]),
                    canRestore=ok,
                    kind=info.get("kind", "save"),
                )
            )
        return items

    def preview(self, key, client):
        self.plan = None
        v, raw, blob, marks, s, marker = self.snapshot(key)
        paths = self.paths(key)
        cfg = paths["config.toml"]
        guidefile = paths["AGENTS.md"]
        p = guidefile.parent
        if v["rev"] != client.get("rev"):
            raise ValueError("磁盘上的文件已更改，请重新扫描再编辑。")
        patchset = client.get("changes", {})
        valid_patch(patchset, self.catalog)
        patchset = dict(patchset)
        if v["profile"] and SB in patchset or v["customApproval"] and AP in patchset:
            raise ValueError("已有细分权限策略，已保留原配置。")
        if v["profile"] and client.get("full"):
            raise ValueError("已有命名权限配置。")
        mode = client.get("mode", v["mode"])
        folders = client.get("folders", v["folders"])
        if mode not in ("config", "guide", "lock") or type(folders) != bool:
            raise ValueError("无效选项。")
        if key == "global" and mode != v["mode"]:
            raise ValueError("仅项目可生成调度指令。")
        if mode == "lock" and key != "global" and (
            mode != v["mode"] or client.get("migrate") or {SM, SE, N, EN, V2}.intersection(patchset)
        ):
            # Materialize both fields locally, even if they were inherited at selection time.
            local = {**v["local"], **patchset}
            effective = {**v["parent"], **{k: x for k, x in local.items() if x is not None}}
            _, _, sm, se = resolved_agents(effective, self.catalog)
            if sm not in self.catalog or se not in self.catalog[sm]["levels"]:
                raise ValueError("请先明确选择可用的子代理模型与推理档位。")
            if v["hooksDisabled"]:
                raise ValueError("当前配置禁用了 Hook，请先在 Codex 中核对设置。")
            if any(pair != [sm, se] for pair in v["inheritedLocks"]):
                raise ValueError("上级固定规则与所选模型或档位冲突，请先统一两处设置。")
            patchset.update({SM: sm, SE: se})
        if not v["dirsAllowed"] and folders != v["folders"]:
            raise ValueError("已有目录规则，无法自动覆盖。")
        try:
            doc = tk.parse(unpack(blob[cfg]))
        except Exception:
            raise ValueError("无法无损编辑此 TOML 文件。")
        changes = []
        warn = []
        modified = set()
        result = {}

        def record(name, old, new, file="config.toml"):
            changes.append(dict(field=name, before=as_string(old), after=as_string(new), file=file))

        for k in LABELS:
            if k not in patchset:
                continue
            a = v["local"].get(k)
            b = patchset[k]
            if a == b and not (k == N and nested(raw, LEG) != None):
                continue
            if k == N and nested(raw, LEG) != None:
                patch(doc, LEG, None)
            patch(doc, k, b)
            modified.add(k)
            record(LABELS[k], a, b)
        current = {**v["parent"], **values(doc.unwrap())}
        model_check(current, self.catalog, modified)
        lang = client.get("lang", "zh")
        migrate = client.get("migrate") is True
        if migrate and not (mode == "lock" and len(marks) == 1 and key != "global"):
            raise ValueError("无效选项。")
        sync = (
            migrate
            or mode != v["mode"]
            or bool(modified.intersection({SM, SE, N}))
            or (M in modified and SM not in current)
            or (E in modified and SE not in current and SM not in current)
        )
        if key == "global" and (marker or marks) and sync:
            raise ValueError("全局存在固定代理规则。为避免改写跨项目指令，需手工核对规则。")
        text = s
        did_hook = False
        if sync and key != "global":
            if not v["syncAllowed"] and (v["mode"] != "config" or mode != "config"):
                raise ValueError("存在重复或不完整的代理规则，请先手动核对。")
            if mode != "config" and (p / "AGENTS.override.md").is_file():
                raise ValueError(
                    "发现 AGENTS.override.md。请保留为仅配置模式，或在项目里处理指令优先级。"
                )
            sm = current.get(SM) or current.get(M) or MODEL
            se = current.get(SE) or (
                self.catalog.get(sm, {}).get("default")
                if current.get(SM)
                else current.get(E) or self.catalog.get(sm, {}).get("default")
            )
            n = current.get(N)
            if mode != "config" and (
                not re.fullmatch(r"[a-zA-Z0-9_.-]{1,90}", sm)
                or se not in EFFORTS
                or sm not in self.catalog
            ):
                raise ValueError("请先明确选择可用的子代理模型与推理档位。")
            if mode != "config" and se not in self.catalog[sm]["levels"]:
                raise ValueError("当前模型不支持选择的子代理档位。")
            newguide = guide(n, sm, se, lang) if mode != "config" else ""
            if newguide != marker and not (migrate and not modified and marker):
                text = change_block(text, marker, newguide)
                record(
                    "子代理调度指令",
                    "已有规则" if marker else "未管理",
                    f"{sm} / {se} · 上限 {n or '自动'}" if newguide else "移除托管段落",
                    "AGENTS.md",
                )
            match = marks[0] if marks else None
            fixed = (sm, se) if mode == "lock" else None
            did_hook = hooks.update(doc, match, fixed, self.store, migrate)
            if did_hook:
                record(
                    "启动检查 Hook",
                    display_pair(v["lock"]) + ((" · " + v["guardKind"]) if v["guardKind"] else ""),
                    display_pair(fixed) + (" · Python 3" if fixed else ""),
                )
                if fixed:
                    warn.append("保存时会安装内置 Python 检查程序。")
                    warn.append(
                        "启动检查已更改。保存后在 Codex 的 /hooks 中审核并信任，未信任时该检查会被跳过。"
                    )
                else:
                    warn.append("将移除本工具识别的固定启动检查，创建时可以覆盖默认值。")
            if mode != "config" and not {SM, SE} <= set(values(doc.unwrap())):
                warn.append(
                    "调度指令使用当前模型与档位的固定值。以后修改全局设置时，请复查本项目指令。"
                )
        if folders != v["folders"]:
            for name in ["TEMP", "TMP", "TMPDIR"]:
                patch(
                    doc,
                    "shell_environment_policy.set." + name,
                    str(join_path_info(p)) if folders else None,
                )
            text = change_block(text, known_folders(text, p), folder_guide(lang) if folders else "")
            record("命令临时目录", v["temp"] or "默认", str(join_path_info(p)) if folders else "默认")
            record(
                "成果保存规则",
                "项目目录" if v["folders"] else "无",
                "outputs 与 work" if folders else "移除托管段落",
                "AGENTS.md",
            )
        if text != s:
            result["AGENTS.md"] = reencode(blob[guidefile], text)
        if modified or did_hook or folders != v["folders"]:
            b = reencode(blob[cfg], tk.dumps(doc))
            saved = tomllib.loads(unpack(b))
            if did_hook and mode == "lock" and len(hooks.detect(saved)[0]) != 1:
                raise ValueError("变更值校验未通过。")
            if saved != doc.unwrap():
                raise ValueError("序列化验证失败，未写入。")
            for k in modified:
                if nested(saved, k) != patchset[k]:
                    raise ValueError("变更值校验未通过。")
            if b != blob[cfg]:
                result["config.toml"] = b
        if current.get(SB) == "danger-full-access" and modified.intersection({SB, AP}):
            warn.append("完全访问允许读写项目外文件、执行命令和联网。请仅用于你信任的工作区。")
        if (
            current.get(EN, True)
            and (current.get(N, 0) >= 16 or current.get(SE) == "ultra")
            and modified.intersection({SM, SE, EN, N})
        ):
            warn.append("高并发和 Ultra 可能快速消耗额度。保存只设置上限，不会创建子代理。")
        if V2 in modified and current.get(V2):
            warn.append("新版调度将在新对话中生效。建议保存后执行一次子代理自检。")
        if (current.get(EN, True) and self.catalog.get(current.get(M), {}).get("agentVersion") == "v1"
                and not current.get(V2) and modified.intersection({V2, M, EN, N, SM, SE})):
            warn.append("主模型使用旧版调度，可能无法派发子代理。可在模型分配中启用新版调度。")
        if key == "global":
            warn.append("影响所有沿用这些默认值的本地会话。明确的项目设置和当前会话选择可能优先。")
        if not result:
            raise ValueError("当前没有需要写入的变化。")
        return self.prepare(
            key, v["rev"], result, changes, warn, "save", folders and folders != v["folders"]
        )

    def prepare(self, key, rev, result, changes, warn, kind, dirs=False):
        token = secrets.token_hex(16)
        self.plan = (token, key, rev, result, kind, dirs)
        return dict(token=token, changes=changes, notes=warn, kind=kind, files=list(result))

    def restore_preview(self, key, ident):
        self.plan = None
        v, raw, blob, marks, s, marker = self.snapshot(key)
        if not any(b["id"] == ident and b["canRestore"] for b in v["backups"]):
            raise ValueError("当前文件已被其他操作修改，不能直接恢复该版本。")
        folder = self.vault(key) / ident
        safe(Path(self.item(key)["path"]), folder)
        meta = json_read(folder / "manifest.json")
        if (
            not isinstance(meta, dict)
            or meta.get("key") != key
            or not isinstance(meta.get("files"), dict)
            or not meta["files"]
        ):
            raise ValueError("备份不完整或校验失败。")
        paths = self.paths(key)
        restore = {}
        details = []
        for name, m in meta["files"].items():
            if (
                not isinstance(m, dict)
                or name not in paths
                or file_digest(blob[paths[name]]) != m.get("after")
            ):
                raise ValueError("文件状态已变化。")
            bak = folder / (name + ".before")
            safe(folder, bak)
            b = read(bak) if m.get("before") != "-" else None
            if file_digest(b) != m.get("before"):
                raise ValueError("备份不完整或校验失败。")
            if name == "config.toml":
                target = values(tomllib.loads(unpack(b)))
                for k, label in LABELS.items():
                    if v["local"].get(k) != target.get(k):
                        details.append(
                            dict(
                                file=name,
                                field=label,
                                before=as_string(v["local"].get(k)),
                                after=as_string(target.get(k)),
                            )
                        )
            details.append(
                dict(
                    file=name,
                    field="恢复整个文件",
                    before="当前版本",
                    after="保存前不存在，将撤销创建" if b is None else "恢复至 " + meta["when"],
                )
            )
            restore[name] = b
        return self.prepare(
            key,
            v["rev"],
            restore,
            details,
            ["仅恢复本次备份包含的文件。当前版本也将备份，恢复后请复查权限与 Hook 信任状态。"],
            "restore",
        )

    def commit(self, token):
        if not self.plan or self.plan[0] != token:
            raise ValueError("预览已失效，请重新预览。")
        _, key, rev, edits, kind, dirs = self.plan
        self.plan = None
        v, raw, blob, marks, s, marker = self.snapshot(key)
        if v["rev"] != rev:
            raise ValueError("检测到其他程序改动，请重新扫描。没有覆盖文件。")
        files = self.paths(key)
        base = files["AGENTS.md"].parent
        now = dt.datetime.now()
        folder = self.vault(key) / (now.strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(4))
        safe(base, folder)
        folder.mkdir(parents=True)
        meta = dict(when=now.isoformat(sep=" ", timespec="seconds"), key=key, kind=kind, files={})
        for name, b in edits.items():
            path = files[name]
            safe(base, path)
            prev = blob[path]
            if prev is not None:
                bak = folder / (name + ".before")
                atomic(bak, prev)
                if read(bak) != prev:
                    raise ValueError("备份校验失败，原文件保持不变。")
            meta["files"][name] = {"before": file_digest(prev), "after": file_digest(b)}
        atomic(folder / "pending.json", json.dumps(meta, ensure_ascii=False, indent=2).encode("utf8"))
        if edits.get("config.toml") is not None:
            changed = hooks.detect(tomllib.loads(unpack(edits["config.toml"])))[0]
            if changed and len(changed) == 1 and changed[0][3] == "python":
                new = changed[0]
                if new[4] == hooks.command(self.store, new[1], new[2]) and (
                    not marks or marks[0][4] != new[4] or not hooks.program(self.store).exists()
                ):
                    hooks.install(self.store)
        if dirs:
            for d in (base / "work", base / "work/tmp", base / "outputs"):
                safe(base, d)
                d.mkdir(exist_ok=True)
        written = []
        try:
            for name, b in edits.items():
                path = files[name]
                safe(base, path)
                if read(path) != blob[path]:
                    raise ValueError("文件已变化，已停止保存。")
                if b is not None:
                    atomic(path, b)
                elif path.is_file():
                    path.unlink()
                written.append(name)
                if read(path) != b:
                    raise ValueError("回读校验失败。")
            os.rename(folder / "pending.json", folder / "manifest.json")
        except Exception as exc:
            lost = []
            for name in reversed(written):
                path = files[name]
                try:
                    safe(base, path)
                    if read(path) != edits[name]:
                        lost.append(name)
                        continue
                    if blob[path] is None:
                        path.unlink(missing_ok=True)
                    else:
                        atomic(path, blob[path])
                except Exception:
                    lost.append(name)
            if lost:
                raise ValueError("部分回滚失败，请核对备份 " + str(folder)) from exc
            raise ValueError("未完成保存，已回滚写入。" + safe_err(exc)) from exc
        self.dirty = False
        return {"backup": str(folder), "key": key, "files": list(edits), "kind": kind}
