# 版本记录 · Changelog

[简体中文](README.md) · [English](README.en.md) · [v4.0.0](https://github.com/rong2005/codex-desk/releases/tag/v4.0.0)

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
