# Codex 配置台 · Codex Desk

**简体中文**　|　[English](README.en.md)　|　[下载 Windows 版](https://github.com/rong2005/codex-desk/releases/latest)　|　[构建与测试](docs/BUILD.zh-CN.md)　|　[MIT 许可证](LICENSE)

**在一个窗口里，给不同的 Codex 项目设置不同的模型、推理强度和子代理数量。** 可以只改当前项目，保留其他项目的默认值。每次保存前都能看到改动了哪些文件和参数。

A bilingual Windows settings editor for Codex. [Read the English guide →](README.en.md)

## 主要功能

| 你想做什么 | 在配置台里怎么做 |
| --- | --- |
| **管理多个项目** | 自动发现本机项目和会话目录。查看哪些设置继承全局默认值，哪些被项目单独覆盖。 |
| **分开设置主代理和子代理** | 给两者分别选择模型和推理档位。例如，主代理选 Ultra 负责规划，子代理选 Max 处理分工。 |
| **控制 1–32 个子代理** | 拖动滑块调整并发上限，或选用四种预设。可通过项目指令和可选 Hook 校验子代理模型与档位。 |
| **看清可用上下文** | 设置窗口和自动压缩阈值。若本机模型目录给出的窗口是 872,000、有效比例是 95%，界面就会显示预计可用 828,400 tokens。 |
| **设置权限和保存位置** | 调整文件访问、命令审批和联网策略。可将项目成果、工作文件与临时文件分别放在 `outputs`、`work` 和 `work/tmp`。 |
| **预览和恢复修改** | 保存前对比原值与新值，自动备份。若其他程序改动了文件，配置台会停止覆盖。 |

**中文 / English** · 明暗主题 · 90%–150% 界面缩放 · 高分屏适配 · 本机运行

[![Codex 配置台中文界面，展示示例项目的并发上限、模型分配和上下文窗口](docs/images/desk-zh.png)](docs/images/desk-zh.png)

## 第一次使用

1. 在 [Releases](https://github.com/rong2005/codex-desk/releases/latest) 下载 **CodexDesk-Python-3.0.exe**，或下载包含说明和第三方许可的 Windows 压缩包。程序内置 Python，使用 Windows 10/11 x64 和 Microsoft Edge WebView2 Runtime。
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

**保存并发上限不会启动代理。** 预设会优先选用支持该强度的当前模型，主代理的模型与档位可以单独调整。可用档位、实际并发和用量取决于客户端、账户和任务。高并发搭配 Ultra 可能很快消耗额度。

<details>
<summary>查看新手指南与快捷键</summary>

![新手指南](docs/images/guide-zh.png)

右上角的「中文 / EN」切换界面语言，旁边的显示大小按钮提供 90%–150% 缩放。语言、主题和缩放偏好单独保存。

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
- **固定档位**会安装本机 Python 检查程序，校验子代理模型、档位和上下文继承方式。已有规则只在确认更改后更新。旧版用户可选择「换用内置 Python 检查」单独迁移。
- 配置台读取本机目录和配置，扫描时只查询会话的工作目录列。应用本身不发起模型请求。项目配置位于 `.codex/config.toml`，用户配置位于 `CODEX_HOME` 下，默认是 `%USERPROFILE%\.codex`。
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

## 许可证

Codex 配置台的原创代码采用 [MIT 许可证](LICENSE)。使用、修改和分发时，请在软件副本或重要部分中保留版权声明和许可声明。第三方组件沿用各自的[许可条款](src/THIRD_PARTY.txt)。
