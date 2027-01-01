<p align="center">
  <strong>简体中文</strong>　·　<a href="README.en.md">English</a>　·　<a href="https://rong2005.github.io/codex-desk/">产品主页</a>　·　<a href="https://rong2005.github.io/codex-desk/#limits">在线试算</a>　·　<a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0">全部下载</a>
</p>

<p align="center">
  <a href="https://rong2005.github.io/codex-desk/"><img src="docs/brand/banner-zh.png" width="100%" alt="Codex 配置助手 · 最多 32 个 Ultra 子代理并发，预计可用上下文约 828K"></a>
</p>

<p align="center">
  <a href="https://github.com/rong2005/codex-desk/releases/download/v4.5.0/Codex-Config-Manager-4.5.0-Windows-x64.exe"><img src="docs/brand/exe-zh.png" width="290" alt="直接下载 Windows 版 EXE"></a>&nbsp;&nbsp;<a href="https://github.com/rong2005/codex-desk/releases/download/v4.5.0/Codex-Config-Manager-4.5.0-Windows-x64.zip"><img src="docs/brand/zip-zh.png" width="212" alt="下载 Windows x64 便携 ZIP"></a>
</p>

<p align="center">
  <a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0"><img src="docs/brand/v4.svg" width="93" alt="v4.5.0"></a> <a href="https://github.com/rong2005/codex-desk/releases/tag/v4.5.0"><img src="docs/brand/badge-win.png" width="140" alt="Windows x64"></a> <a href="docs/BUILD.zh-CN.md"><img src="docs/brand/badge-py.png" width="130" alt="Python 3.12"></a> <a href="LICENSE"><img src="docs/brand/badge-mit.png" width="78" alt="MIT"></a> <a href="README.en.md"><img src="docs/brand/badge-lang.png" width="108" alt="中文 / English"></a>
</p>

**Codex 配置助手** 可以为每个项目单独选模型、调子代理数量、改文件权限。保存前能对比新旧设置，改错了可以从备份恢复。想随时看进度，就打开桌宠。原名 Codex Desk，已有项目和备份可以继续使用。

## 4.5 · 核对子代理的实际启动档位

在「模型与并发」页选择主模型和子模型。界面分别显示所选档位与预计请求值。**Ultra** 可以自动分工，部分模型的启动事件会显示 `xhigh` 或 `max`。需要明确请求 `max` 时，可以直接点「子代理改用 Max」。

- **保留模型**　选 Luna 后再点「32 × Ultra」，可以保留 Luna 并使用 32 × Max，也可明确选择另一款模型。取消会保留原设置。
- **严格锁定**　把模型与档位固定在项目里。变更后在 Codex 的 `/hooks` 审核规则。Hook 拦截不符合规则的启动参数，后续档位转换由 Codex 决定。
- **按可用量换算**　有效比例为 95% 时，输入目标 828,400，助手会填入原始窗口 872,000。若主模型采用旧版调度，如部分版本的 GPT-5.6 Luna，可在此页开启「新版调度」。
- **子代理自检**　确认后通过本机 Codex 账号启动临时只读对话，派一个子代理回复随机测试码。会消耗额度。测试使用当前选择和空目录，不读取所选项目的对话内容，也不验证该项目的 Hook 信任状态。
- **桌宠看板**　选中子代理，查看线程档位、启动事件和当前规则的差异。缺少事件时显示「未记录」。[查看看板示例](docs/images/launch-zh.png)

[![选择保留 Luna，或确认更换支持 Ultra 的模型](docs/images/checks-zh.png)](docs/images/checks-zh.png)

## 跟随系统，或自己选一套配色

点右上角的 **外观**。默认跟随 Windows 的应用模式，也可以固定用浅色或深色。选好配色后点 **应用外观**，主窗口、弹窗和桌宠看板都会更新。按 Esc 可以取消预览。

内置曜石金、钛银灰、胡桃木、赤陶橙、石榴红和雾玫瑰。也可以点色块自己选，或输入六位十六进制色值。助手会根据背景调整按钮和文字的明暗。

[![外观与配色设置，图中选择了跟随系统和曜石金](docs/images/appearance-zh.png)](docs/images/palettes-zh.png)

[六套配色深浅对照图](docs/images/palettes-zh.png) · [深色主窗口](docs/images/desk-dark.png) · [桌宠看板](docs/images/dashboard-zh.png)

## 桌宠与会话看板

[**在线试玩全部 16 个动作**](https://rong2005.github.io/codex-desk/pet.html) · [看完整演示](https://rong2005.github.io/codex-desk/#companion) · [使用、隐私与停用](docs/COMPANION.md)

她会直立待命，偶尔侧看、换脚放松。读书时视线沿文字移动，打字时看着屏幕、偶尔确认按键。悬停时她会短暂看向你，再回到手头的事。眨眼与睡眠闭眼默认开启，随时可以关闭。[动作研究与设计](docs/ATTENTION.md)

<p align="center"><a href="https://rong2005.github.io/codex-desk/pet.html"><img src="docs/images/dragon-live.gif" alt="白龙娘从待命、打字、疲劳到入睡的连续动作" width="292"></a></p>

打开 **桌宠与启动 → 显示桌宠**。悬停查看总并发、对话和子代理状态、上下文用量估算。支持的对话可以调整下一轮的模型、推理档位和审批方式。移开鼠标后只留下角色。桌宠和 Windows 登录监听均默认关闭。[查看设置截图](docs/images/pet-settings-zh.png)。

## 17 秒演示 · 从 4 个 High 到 32 个 Ultra

点击 **32 × Ultra**，将子代理并发上限设为 **32**，再点击「使用上限」。示例模型的窗口为 872,000 tokens，按 95% 折算，预计可用 **828,400 tokens（约 828K）**。

[![中文操作演示：选择 32 × Ultra，使用 872,000 tokens 窗口上限，查看预计可用的 828,400 tokens，再预览更改](docs/images/demo-zh.gif)](https://rong2005.github.io/codex-desk/#demo)

<p align="center">
  <a href="https://rong2005.github.io/codex-desk/#demo">播放可暂停的视频</a>　·　<a href="docs/images/demo-en.gif">English demo</a>　·　<a href="docs/images/desk-zh.png">查看高清界面</a>
</p>

> 这是示例项目的配置演示。主代理单独计数，32 个子代理加上主代理共 33 个名额。实际并发和可用窗口受模型、客户端、账户和任务影响。保存不会启动代理。

## 主要功能

| 你想做什么 | 在配置助手里怎么做 |
| --- | --- |
| **管理多个项目** | 自动发现本机项目和会话目录。查看哪些设置继承全局默认值，哪些被项目单独覆盖。 |
| **分开设置主代理和子代理** | 给两者分别选择模型和推理档位。例如，主代理选 Ultra 负责规划，子代理选 Max 处理分工。 |
| **控制 1–32 个子代理** | 拖动滑块调整并发上限，或选用四种预设。可通过项目指令和可选 Hook 校验子代理模型与档位。 |
| **看清可用上下文** | 设置窗口和自动压缩阈值。若本机模型目录给出的窗口是 872,000、有效比例是 95%，界面就会显示预计可用 828,400 tokens。 |
| **设置权限和保存位置** | 调整文件访问、命令审批和联网策略。可将项目成果、工作文件与临时文件分别放在 `outputs`、`work` 和 `work/tmp`。 |
| **预览和恢复修改** | 保存前对比原值与新值，自动备份。若其他程序改动了文件，配置助手会停止覆盖。 |

## 第一次使用

1. 在 [Releases](https://github.com/rong2005/codex-desk/releases/latest) 下载 **Codex-Config-Manager-4.5.0-Windows-x64.exe**，或下载包含说明和第三方许可的 Windows 压缩包。程序内置 Python，使用 Windows 10/11 x64 和 Microsoft Edge WebView2 Runtime。
2. 左侧选中项目，核对项目名下的配置路径。只改一个项目时选它的文件夹。想为所有未单独设置的项目提供默认值时，选「全局设置」。
3. 点击「推荐预设」，或手动设置主代理与子代理。选择「预览并保存」查看涉及哪些文件和字段，再确认。打开程序、切换语言和选择预设都不会直接改写 Codex 配置。
4. 在该项目中新建 Codex 对话。若修改了固定检查，请在 Codex 的 `/hooks` 中审核并信任新规则。旧对话可能保留原来的参数。

> 这是独立的第三方工具。Windows 版本目前未签名。请从本仓库发布页下载，并使用随版本提供的 `SHA256SUMS.txt` 核对下载文件。

## 预设怎么选

| 预设 | 子代理上限 | 推理强度 | 适合 |
| --- | ---: | --- | --- |
| 轻量起步 | 2 | Medium | 熟悉工具、简单任务 |
| 日常协作 | 4 | High | 阅读代码、整理资料 |
| 深度分析 | 8 | Max | 多模块分析与复核 |
| 高并发 | 32 | Ultra | 可以拆分的大量独立任务 |

初次使用建议从 4 个 High 开始。任务可以独立完成时再提高并发。高并发搭配 Ultra 可能很快消耗额度。

<details>
<summary>查看新手指南与快捷键</summary>

![新手指南](docs/images/guide-zh.png)

右上角的「中文 / EN」切换界面语言，旁边的显示大小按钮提供 90%–150% 缩放。语言、外观和缩放偏好只保存在本机，不会改动 Codex 的项目配置。

| 快捷键 | 操作 |
| --- | --- |
| Ctrl + F | 查找项目 |
| F5 | 重新扫描 |
| Ctrl + S | 预览修改 |
| Ctrl + 加号 / 减号 | 调整显示大小 |
| Ctrl + 0 | 恢复 100% |

</details>

## 调度规则与数据

- **仅默认值**会写入 `config.toml`。启动时显式指定的参数或自定义角色可以覆盖默认值。
- **同步项目指令**会维护 `AGENTS.md` 中带标记的段落。新生成的说明使用当前界面语言。
- **严格锁定**会安装本机 Python 检查程序，校验子代理模型、档位和上下文继承方式。已有规则只在确认更改后更新。旧版用户可选择「修复或更新检查程序」单独迁移。
- 配置助手读取本机目录和配置，项目扫描只查询会话的工作目录列。启用[桌宠](docs/COMPANION.md)后还会在本机读取标题、任务状态、会话设置和 token 用量。应用本身不发起模型请求。项目配置位于 `.codex/config.toml`，用户配置位于 `CODEX_HOME` 下，默认是 `%USERPROFILE%\.codex`。
- 备份位于对应配置目录的 `backups/CodexDesk`。**备份可能含有私密信息，请勿提交到公开仓库。** 完全访问允许在项目外读写文件及联网，请仅在可信环境中使用。

## 从源码运行

在仓库根目录打开 PowerShell，使用 Python 3.12 x64。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r src\requirements.txt
.\.venv\Scripts\python.exe src\build_guard.py
.\.venv\Scripts\python.exe src\desk.py
```

[中文构建与测试说明](docs/BUILD.zh-CN.md) · [双语验证报告](docs/QA.md) · [版本记录](CHANGELOG.md) · [第三方许可](src/THIRD_PARTY.txt)

## 参与和分享

欢迎在 [Issues](https://github.com/rong2005/codex-desk/issues) 反馈使用体验。分享项目时可使用[双语介绍、动图和分享封面](docs/SHARE.md)。

## 许可证

Codex 配置助手的原创代码采用 [MIT 许可证](LICENSE)。使用、修改和分发时，请在软件副本或重要部分中保留版权声明和许可声明。第三方组件沿用各自的[许可条款](src/THIRD_PARTY.txt)。
