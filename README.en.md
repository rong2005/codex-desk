# Codex Desk · Codex 配置台

[简体中文](README.md)　|　**English**　|　[Download for Windows](https://github.com/rong2005/codex-desk/releases/latest)　|　[Build and test](docs/BUILD.en.md)　|　[MIT License](LICENSE)

**Set different models, reasoning levels and subagent limits for each Codex project in one Windows app.** Change a single project while keeping your other defaults intact. Review exactly which files and values will change before saving.

## Key features

| What you want to do | How Codex Desk helps |
| --- | --- |
| **Manage multiple projects** | Discover local projects and session folders. Check which settings come from global defaults and which have project overrides. |
| **Choose separate models and effort levels** | Configure the primary agent and subagents independently. For example, use Ultra for planning and Max for delegated tasks. |
| **Set a limit of 1–32 subagents** | Drag the slider or choose one of four presets. Use project instructions and an optional hook to check the subagent model and effort at launch. |
| **Estimate usable context** | Set the window size and automatic compaction threshold. A model catalog that specifies an 872,000-token window and 95% usable context yields an estimate of 828,400 tokens. |
| **Control access and file placement** | Choose file access, command approvals and networking. Direct deliverables, working files and temporary data to `outputs`, `work` and `work/tmp` in the project. |
| **Preview and restore changes** | Compare old and new values before saving. Get automatic backups and prevent overwrites if another program changes the file. |

**English / 中文** · Light and dark themes · 90%–150% zoom · High-DPI support · Runs locally

[![Codex Desk in English, showing a sample project's concurrency, models and context window](docs/images/desk-en.png)](docs/images/desk-en.png)

## Get started

1. Download **CodexDesk-Python-3.0.exe** from [Releases](https://github.com/rong2005/codex-desk/releases/latest), or choose the Windows ZIP for the app, instructions and third-party notices. The executable bundles Python. It requires Windows 10/11 x64 and the Microsoft Edge WebView2 Runtime.
2. Switch to **EN** at the top right. Select a project in the sidebar and check the path below its name. Choose **Global settings** for defaults shared by projects without their own overrides.
3. Pick a preset or adjust the primary and subagent settings separately. Choose **Review & save**, check the files and values, then confirm. Opening the app, switching languages and selecting presets leave your Codex files unchanged.
4. Start a new Codex chat in the project. If you changed a pinned hook, review and trust it in Codex using `/hooks`. Existing sessions may retain earlier settings.

> This is an independent third-party utility. The Windows executable is unsigned. Download it from this repository’s release page and check it against the published `SHA256SUMS.txt`.

## Choosing a preset

| Preset | Subagent limit | Effort | Suggested use |
| --- | ---: | --- | --- |
| Light | 2 | Medium | Short tasks and first runs |
| Everyday | 4 | High | Code reading and routine development |
| In-depth | 8 | Max | Multi-module analysis and reviews |
| High concurrency | 32 | Ultra | Many independent tasks |

**Saving a limit does not start any agents.** Presets prefer your current model when it supports the selected effort. The primary agent has separate controls. Model availability, actual concurrency and usage depend on your account, client and task. High concurrency with Ultra can consume quota quickly.

<details>
<summary>View preset options and keyboard shortcuts</summary>

![Preset options in dark mode](docs/images/presets-en.png)

The **中文 / EN** switch changes languages without losing a draft. The adjacent display control offers six zoom levels from 90% to 150%. Your UI preferences are saved separately.

| Shortcut | Action |
| --- | --- |
| Ctrl + F | Find a project |
| F5 | Refresh |
| Ctrl + S | Review changes |
| Ctrl + plus or minus | Adjust display size |
| Ctrl + 0 | Reset to 100% |

</details>

## Delegation and local data

- **Defaults only** writes `config.toml`. Explicit launch options and custom roles can override those defaults.
- **Sync project guide** maintains a marked section in `AGENTS.md`. New instructions follow the selected UI language.
- **Pin with a hook** installs a local Python checker for the subagent model, reasoning effort and independent context. Existing rules stay in place until you confirm a change. Choose **Use bundled Python hook** to migrate a recognized older rule.
- The app reads local project metadata and settings. It queries only the working-directory column in the session database and makes no model requests. Project settings live in `.codex/config.toml`. User settings live under `CODEX_HOME`, which defaults to `%USERPROFILE%\.codex`.
- Backups are stored under `backups/CodexDesk` in each configuration directory. **Keep backups out of public repositories.** They may contain private settings. Full access allows networking and file changes outside the project, so reserve it for trusted workspaces.

## Run from source

Use PowerShell in the repository root with Python 3.12 x64.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r src\requirements.txt
.\.venv\Scripts\python.exe src\build_guard.py
.\.venv\Scripts\python.exe src\desk.py
```

[Build and test](docs/BUILD.en.md) · [Bilingual verification report](docs/QA.md) · [Release notes](CHANGELOG.md) · [Third-party notices](src/THIRD_PARTY.txt)

## License

The original code in Codex Desk is available under the [MIT License](LICENSE). Include the copyright and permission notices in copies or substantial portions of the software. Third-party components retain their [respective licenses](src/THIRD_PARTY.txt).
