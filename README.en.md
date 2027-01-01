<p align="center">
  <a href="README.md">简体中文</a>　·　<strong>English</strong>　·　<a href="https://rong2005.github.io/codex-desk/en/">Website</a>　·　<a href="https://rong2005.github.io/codex-desk/en/#limits">Try the calculator</a>　·　<a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0">All downloads</a>
</p>

<p align="center">
  <a href="https://rong2005.github.io/codex-desk/en/"><img src="docs/brand/banner-en.png" width="100%" alt="Codex Config Manager for Windows · Set a limit of 32 Ultra subagents and preview approximately 828K usable tokens"></a>
</p>

<p align="center">
  <a href="https://github.com/rong2005/codex-desk/releases/download/v4.5.0/Codex-Config-Manager-4.5.0-Windows-x64.exe"><img src="docs/brand/exe-en.png" width="336" alt="Download for Windows · EXE"></a>&nbsp;&nbsp;<a href="https://github.com/rong2005/codex-desk/releases/download/v4.5.0/Codex-Config-Manager-4.5.0-Windows-x64.zip"><img src="docs/brand/zip-en.png" width="226" alt="Download portable ZIP for Windows x64"></a>
</p>

<p align="center">
  <a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0"><img src="docs/brand/v4.svg" width="93" alt="v4.5.0"></a> <a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0"><img src="docs/brand/badge-win.png" width="140" alt="Windows x64"></a> <a href="docs/BUILD.en.md"><img src="docs/brand/badge-py.png" width="130" alt="Python 3.12"></a> <a href="LICENSE"><img src="docs/brand/badge-mit.png" width="78" alt="MIT"></a> <a href="README.md"><img src="docs/brand/badge-lang.png" width="108" alt="中文 / English"></a>
</p>

**Codex Config Manager** lets you choose models, subagent limits and file access per project on Windows. Review changes before saving, restore a backup, or hover over the pet to check active chats. Previously called Codex Desk. Your saved projects and backups still work.

## 4.5 · Verify the launch effort

Choose the primary and subagent under Models & limits. The app shows the selection and an estimate from the model catalog. **Ultra** supports delegation. Some models report `xhigh` or `max` at launch. Choose **Set subagent to Max** for a `max` request.

- **Keep the model**. With Luna selected, 32 × Ultra offers 32 × Max on Luna or a choice of supported models. Cancel to leave the draft untouched.
- **Strict pin**. Save both fields in the project. Review changed checks in Codex under `/hooks`. The hook checks launch arguments. Codex still controls subsequent effort mapping.
- **Convert usable tokens**. A target of 828,400 at 95% gives a raw window of 872,000. A primary using legacy dispatch, such as some versions of GPT-5.6 Luna, can opt into the new dispatcher.
- **Check subagent**. Confirm to spend account quota on one short test via the signed-in Codex client. A temporary read-only chat asks one subagent for a unique reply. This uses a blank directory and the current selections. It does not read project conversations or verify trust in project hooks.
- **Desktop pet**. Select a subagent to compare thread settings, launch events and current rules. Missing events are marked as unrecorded. [View an example](docs/images/launch-en.png)

[![Keep Luna at Max or explicitly switch to another model](docs/images/checks-en.png)](docs/images/checks-en.png)

## Choose your app colors

Open **Appearance** in the top right. **System** follows the Windows app mode, or choose **Light** or **Dark** to keep it fixed. The editor, dialogs and pet dashboard share the palette. Preview a change, then choose **Apply** to keep it. Escape cancels the preview.

Choose Graphite Gold, Titanium, Walnut, Terracotta, Garnet or Dusty Rose. You can also pick a custom color or enter six hex digits. Button and text colors adapt for readability.

[![Appearance controls and color previews](docs/images/appearance-en.png)](docs/images/palettes-en.png)

[Compare light and dark palettes](docs/images/palettes-en.png) · [Dark workspace](docs/images/desk-en.png) · [Pet dashboard](docs/images/dashboard-en.png)

## Desktop pet and conversation dashboard

[**Try the 16 interactive animations**](https://rong2005.github.io/codex-desk/pet.html?en) · [Watch the full video](https://rong2005.github.io/codex-desk/en/#companion) · [Startup, privacy and removal](docs/COMPANION.md#english)

She stands upright, glances to each side and shifts her weight. Her eyes follow a line of text, look down at the keyboard or turn briefly toward a hover before returning to the task. Blinks and closed eyelids during sleep are on by default. [Gaze and motion research](docs/ATTENTION.md#english)

<p align="center"><a href="https://rong2005.github.io/codex-desk/pet.html?en"><img src="docs/images/dragon-live.gif" alt="Animated dragon typing, slowing down, and falling asleep" width="292"></a></p>

Open **Pet & startup → Show desktop pet**. Hover to see chat and subagent activity and estimated context use. Pick a supported conversation to edit the model, reasoning level or approval policy for the next turn. Move away to leave just the character. The pet and login watcher are off on a fresh install. [See the settings](docs/images/pet-settings-en.png).

## 17-second demo · From 4 High to 32 Ultra subagents

Choose **32 × Ultra** to set a limit of **32 concurrent Ultra subagents**, then select **Use max**. The example model has an 872,000-token window. At 95%, that gives **828,400 usable tokens (about 828K)**.

[![English demonstration of 32 × Ultra, an 872,000-token window with 828,400 usable tokens, and the save preview](docs/images/demo-en.gif)](https://rong2005.github.io/codex-desk/en/#demo)

<p align="center">
  <a href="https://rong2005.github.io/codex-desk/en/#demo">Watch with playback controls</a>　·　<a href="docs/images/demo-zh.gif">中文演示</a>　·　<a href="docs/images/desk-en.png">Full-size screenshot</a>
</p>

> This demo uses a sample project. The primary agent has its own slot, for a total of 33. Concurrency and usable context depend on the model, client, account and task. Saving starts no agents.

## Key features

| What you want to do | How Codex Config Manager helps |
| --- | --- |
| **Manage multiple projects** | Discover local projects and session folders. Check which settings come from global defaults and which have project overrides. |
| **Choose separate models and effort levels** | Configure the primary agent and subagents independently. For example, use Ultra for planning and Max for delegated tasks. |
| **Set a limit of 1–32 subagents** | Drag the slider or choose one of four presets. Use project instructions and an optional hook to check the subagent model and effort at launch. |
| **Estimate usable context** | Set the window size and automatic compaction threshold. A model catalog that specifies an 872,000-token window and 95% usable context yields an estimate of 828,400 tokens. |
| **Control access and file placement** | Choose file access, command approvals and networking. Direct deliverables, working files and temporary data to `outputs`, `work` and `work/tmp` in the project. |
| **Preview and restore changes** | Compare old and new values before saving. Get automatic backups and prevent overwrites if another program changes the file. |

## Get started

1. Download **Codex-Config-Manager-4.5.0-Windows-x64.exe** from [Releases](https://github.com/rong2005/codex-desk/releases/latest), or choose the Windows ZIP for the app, instructions and third-party notices. The executable bundles Python. It requires Windows 10/11 x64 and the Microsoft Edge WebView2 Runtime.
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

Try four High-effort subagents first. Increase concurrency when tasks can run independently. High concurrency with Ultra can consume quota quickly.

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
- The app reads local project metadata and settings. The project scanner queries the working-directory column. The optional [pet](docs/COMPANION.md#english) also reads chat titles, task states, settings and token counts locally. Opening the app makes no model requests. Project settings live in `.codex/config.toml`. User settings live under `CODEX_HOME`, which defaults to `%USERPROFILE%\.codex`.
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

## Contribute and share

Share feedback in [Issues](https://github.com/rong2005/codex-desk/issues). Use our [bilingual descriptions, demos and cover images](docs/SHARE.md) to introduce the project.

## License

The original code in Codex Config Manager is available under the [MIT License](LICENSE). Include the copyright and permission notices in copies or substantial portions of the software. Third-party components retain their [respective licenses](src/THIRD_PARTY.txt).
