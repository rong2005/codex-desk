# 验证记录 · Verification

[简体中文](../README.md) · [English](../README.en.md)

## 3.0.0

Windows x64 · Python 3.12 · Microsoft Edge WebView2

| 项目 / Check | 结果 / Result |
| --- | --- |
| 配置模块 / Configuration tests | 22 / 22 |
| 界面流程 / UI flows | 14 / 14 |
| 布局检查 / Layout checks | 576 / 576 |
| 离线启动规则 / Offline hook checks | 24 / 24 |
| 程序启动 / Packaged app | 175% Windows DPI · 中文 → EN → 中文 · 125% app zoom |

### 验证范围

配置写入和恢复测试在临时项目中进行，覆盖全局继承、主从模型独立设置、并发上限、压缩阈值、目录、审批、旧版迁移、写入冲突和多文件回滚。界面测试使用示例项目，系统目录选择和资源管理器操作以测试路径代替。

布局测试包含 8 组窗口尺寸与设备像素比例、两种语言、6 档应用缩放及 6 个界面。包含 3840 × 2160 的模拟渲染。实体设备验证使用 175% Windows 缩放。

离线联调分别在普通路径和带中文、空格的路径下验证 12 组参数。正确的模型、Ultra 档位和独立上下文组合通过启动检查，其他 11 组被拒绝。测试验证了 32 个子代理名额加 1 个主代理的配置。未进行 32 个在线子代理满载测试。

### Scope

Configuration writes and restores ran in disposable projects. Tests cover inheritance, independent models, concurrency, compaction, directories, approval settings, migration, write conflicts and multi-file rollback. UI tests use sample projects and simulated folder selections.

Layout tests combine eight viewport and device-scale pairs, two languages, six app zoom levels and six screens. They include a simulated 3840 × 2160 render. The desktop app was tested at 175% Windows scaling.

Twelve offline cases ran on each of two path types, including spaces and Chinese characters. The matching model, Ultra effort and independent context passed the hook. Eleven mismatched cases were rejected on each path. Codex recognized 32 subagent slots plus the primary. This test does not demonstrate live throughput with 32 agents.
