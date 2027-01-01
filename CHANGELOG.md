# 版本记录 · Changelog

[简体中文](README.md) · [English](README.en.md) · [v4.5.0](https://github.com/rong2005/codex-desk/releases/tag/v4.5.0)

## 4.5.0

- 对照所选档位、预计请求和桌宠采集的启动事件。缺失数据单独标注。
- 新增严格锁定开关、旧版调度兼容选项、可用 token 换算和预设换模确认。
- 新增可选的子代理线上自检。确认后才使用账号额度。真实对话、项目文件和 Hook 信任状态不在自检范围内。

Compare effort selection, catalog forecasts and recorded launch events. This release adds project pins, a dispatcher compatibility switch, usable-token conversion and a model-change prompt for presets. An optional online check uses account quota after confirmation only.

## 4.4.0

- 默认跟随 Windows 应用模式，也可固定浅色或深色。六套配色和自选色支持即时预览，应用后同步到桌宠看板。
- 首次升级保留语言、缩放和新手提示，默认外观设为「跟随系统 · 曜石金」。旧版偏好文件继续保留。
- Follow Windows app mode by default or select Light or Dark. Preview six palettes or a custom hex color, then apply it to the editor and companion dashboard.
- The first upgrade keeps language, zoom and onboarding settings. Appearance starts in System mode with Graphite Gold. The previous preferences file stays intact.

## 4.3.1

- 换用炭黑底板、浮雕银色终端符号和暗金色旋钮。Windows 程序、会话看板、动作预览和下载页共用这个图标，保留原有配色设置和桌宠原画。
- New dark graphite icon with a raised brushed silver prompt and a recessed gold control. The Windows app, dashboard, motion preview and downloads now use the same mark. Themes and pet artwork are unchanged.

## 4.3.0

- 原来的 Codex Desk 现名「Codex 配置助手」。更新 Windows 图标、标题栏、文件属性、下载文件名和中英文主页。保留原来的配置、桌宠位置与备份路径。
- 重写模型、子代理、上下文、权限、保存目录和桌宠的小字说明。完全访问按钮会改动哪些权限，点击前就能看到。
- Codex Desk is now Codex Config Manager. Updated the Windows icon, title, file properties, download names and both language editions. Existing settings, pet position and backup paths are preserved.
- Rewrote inline help for models, limits, context, access, output folders and the pet. The permissions page explains both changes made by the full access shortcut.

## 4.2.0

- 白龙娘默认睁眼、眨眼，睡着后闭眼。待命头部摆正，读书、喝茶、打字时各有注视目标。视线、头部、肩膀和手臂分时响应。
- 增加待命时的重心转移和短暂的悬停回应。原画与电脑居中布局保持不变。[研究依据与动画设计](docs/ATTENTION.md)
- Blinking and sleep closure are on by default. The upright character looks toward activity-specific targets with coordinated eyes, head, shoulders and hands.
- Added weight shifts and brief hover acknowledgments. The original portrait and centered laptop are preserved. [Motion design](docs/ATTENTION.md#english)

## 4.1.1

- 笔记本正对角色，键盘和屏幕沿中心线对齐。打字改为手指分组落键，手腕轻压，句间停顿。
- 头部围绕颈部转动，不再跟着每次敲键上下晃。翅膀有抬起、停顿和回落，尾巴各节依次跟随，睡眠时减小幅度。保留原画面容和现有开关。
- Centered the keyboard and display on one horizontal hinge. Separate finger taps, small wrist movements and pauses replace constant arm motion.
- The head turns about the neck, independently of keystrokes. Wings pause and settle. Tail segments follow each other with a delay. Sleeping poses move less. Portrait and preferences are preserved.

## 4.1.0

- 把 16 个白龙娘动作改成实时动画，保留白龙娘原画的脸和笑容，提供独立的眨眼与睡眠闭眼开关。角色会呼吸、摇尾巴、扇翅膀、翻页和打字。切换时从当前姿势连续过渡。
- 新增[双语动作预览](https://rong2005.github.io/codex-desk/pet.html)，支持单动作循环、连续播放、暂停和变速。Windows 版使用 WebView2 共享缓冲区更新透明窗口。
- Replaced static poses with 16 live animations using the original portrait throughout. Blinking and sleeping eyelids are opt-in. A single rig drives breathing, blinks, tail swishes, wing beats, page turns and typing. Pose transitions can be interrupted.
- Added a [bilingual motion studio](https://rong2005.github.io/codex-desk/pet.html?en) with individual loops, a tour, pause and playback speeds. The Windows pet renders through a WebView2 shared buffer.

## 4.0.0

- 新增可选的 Windows 关联启动和透明白龙桌宠。支持 16 个姿势、空闲与连续工作计时、四档大小、位置记忆和预览。
- 双语悬停看板显示会话与子代理状态、总并发、上下文用量估算。支持隐藏标题，按对话调整下一轮的模型、推理和审批策略。
- 新增长会话识别、会话设置回读和 Windows 悬停自检。[操作与停用](docs/COMPANION.md)

- Added an optional Windows startup watcher and a transparent pet with 16 poses, idle and work timers, four sizes, position memory and a preview.
- Added a bilingual hover dashboard with live chat and agent counts, context estimates, hidden titles and per-thread next-turn settings.
- Added long-turn detection, persisted settings checks and a Windows hover self-test. [Usage and removal](docs/COMPANION.md#english)

## 3.0.0

### 简体中文

- 主程序和新版子代理启动检查使用 Python 3.12，Windows 发行包内置运行环境。
- 支持即时切换中英文，切换时保留编辑草稿。新增参数帮助、快速上手指南和四种预设。
- 启用每显示器 DPI 感知和 90%–150% 应用缩放，调整了高分屏与小窗口布局。
- 改进目录分组、独立模型选择、上下文校验和多文件写入失败时的回滚。旧版固定检查可以单独迁移。

### English

- The desktop app and new launch checker use Python 3.12. Windows builds include the runtime.
- Switch between English and Simplified Chinese without losing a draft. New help, a quick start guide and four presets simplify setup.
- Per-monitor DPI awareness and six zoom levels improve high-density and compact layouts.
- Improved project grouping, independent model selection, context validation and rollback after a failed write. Existing fixed rules can be migrated separately.
