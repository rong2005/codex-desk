# 验证记录 · Verification

[简体中文](../README.md) · [English](../README.en.md)

## 4.5.0

使用 Windows x64、Codex CLI 0.180.0-alpha.5.1 和临时配置测试。8 款可见模型共 46 种档位组合，不含 6.3。客户端测试使用本机模拟响应，无新增付费模型调用。此前 4.4 的线上结果未计入本轮。

| 范围 / Scope | 结果 / Results |
| --- | --- |
| 全局及项目写回 / Global and project round trips | 46 + 46 |
| 非法输入拦截 / Invalid saves rejected | 36 + 36 |
| 已有对话切换及重开 / Change and resume | 46 |
| 默认调度与严格锁定 / Default and pinned launches | 46 + 46 |
| 错模型、错档位或继承全部历史 / Invalid launches blocked | 138 |
| 自检流程 / Check protocol | 46 + 5 with a legacy primary and the new dispatcher |
| 默认窗口和自定义窗口 / Default and custom contexts | 8 + 8 |

In this client build, five Ultra combinations yielded `xhigh` and one yielded `max`. The app labels estimates separately from launch events. These checks use loopback fixtures. They do not measure server reasoning budgets, saturate 32 slots or fill an 828K context. The optional online check uses your quota only after confirmation.

Run `qa/test_checks.py` for the isolated UI and confirmation tests. The mock replaces the quota-using function. The two language variants cover the preset picker, cancellation, window conversion, inline Max action, dispatcher, strict pin, confirmation and failure states. Both packaged Windows views passed their startup checks.

## 4.4.0

在 Windows 深色环境中验证了 EXE 的跟随系统、浅色和深色三种模式。系统切换由隔离测试模拟，包括应用模式和任务栏模式不一致的情况。未修改本机 Windows 主题。测试覆盖配色预览、取消、恢复默认、手动覆盖、旧版迁移、自选色输入校验、重启后读回、未保存的项目草稿和桌宠看板。

- 6 套预设与 8 个自选色样本 × 2 种模式 × 15 组文字与背景搭配，共 420 项对比度检查。抽查的文字和按钮对比度均高于 4.5∶1。
- 8 组窗口尺寸 × 2 种语言 × 6 档缩放 × 7 个页面，共 672 组布局检查。
- 22 项配置和 11 项桌宠逻辑测试通过，14 组编辑流程及中英文会话面板检查通过。

Verified the packaged app on Windows in dark mode. Tests simulated Windows mode changes and different app and taskbar preferences without changing the host theme. Coverage includes preview and cancel, reset, fixed modes, migration, custom input validation, persistence, unsaved project drafts and the pet dashboard. All 420 sampled contrast checks and 672 main-window layout checks passed.

## 4.3.1

已核对 EXE 内的 10 个图标尺寸，从 16 到 256 像素。中英文主界面与桌宠窗口均通过原生自检。576 组主界面布局和 16 组看板布局通过检查。

Verified all ten embedded Windows icon sizes from 16 to 256 pixels. Both native self-checks, 576 main window layouts and 16 dashboard layouts passed.

## 4.3.0

新版通过 22 项配置测试、11 项桌宠逻辑测试、14 组界面流程、576 组主界面布局和 16 组会话面板布局检查。EXE 包含两种语言的产品名称和 10 档图标。Windows 原生自检覆盖标题、图标、语言、显示缩放、桌宠绘制和悬停。

The build passed 22 configuration tests, 11 pet tests, 14 interface workflows, 576 main-window layouts and 16 dashboard layouts. The EXE contains localized Windows version resources and 10 icon sizes. Native checks covered the title, icon, language, display scale, animation and hover.

## 4.2.0

检查所有 16 个动作和 240 个有向过渡，共采样 13,808 帧，无空帧或边缘裁切。自动检查包括原画中立位校平、眨眼开关、睡眠闭眼、眼神先于头和上身移动、阅读换行、屏幕与键盘切换、悬停回应和睡眠时不被打扰。另验证原有配置、保存回读、双语设置和主窗口布局。

打包版在 175% Windows 缩放下通过四档尺寸和原生悬停自检。面板隐藏时，2.2 秒样本约 31 帧/秒。测试验证轨迹、状态和窗口行为。自然感没有经过用户实验评分。

All 16 actions and 240 ordered transitions passed across 13,808 sampled frames. Checks include neutral head alignment, blink controls, sleeping eyelids, eye and torso timing, line returns, keyboard checks, hover response and undisturbed sleep. Existing configuration, persistence, localization and layout tests were also run.

The packaged app passed native checks at four sizes and 175% display scaling. It rendered around 31 fps in a 2.2-second sample with the dashboard hidden. Tests assess timing and window behavior. No human-subject realism score was collected.

## 4.1.1

测试使用 512 × 512 的绘制坐标。对 16 个动作各采样 128 帧，另对 240 个有向切换各采样 49 帧。共检查 13,808 帧，没有空帧或边缘裁切。检查了切换中途收到新动作的连续性、尾巴各节总长度、睡眠时翅膀和尾尖的活动范围，以及笔记本的中线与转轴。

12 秒打字样本中检测到 39 次落键。头部横向移动范围约为 0.91 个绘制单位，转动范围约 0.72°，手腕上下移动范围为 2.85 个绘制单位。Windows 打包版在本次 175% 缩放、面板收起的 2.2 秒测试里约 31 帧/秒，实际表现随设备与负载变化。

Tests use a 512 × 512 drawing grid. Sampling 128 frames per action and 49 frames per transition produced 13,808 frames across 16 actions and 240 ordered transitions, with no empty or clipped samples. Checks cover interruptions, the length of the articulated tail, reduced movement during sleep, and alignment of the laptop hinge.

A 12-second typing sample had 39 keystrokes. Head travel was about 0.91 drawing units horizontally, with 0.72° of roll. The wrist moved through 2.85 vertical units. The packaged app ran at about 31 fps in a 2.2-second test with the dashboard hidden at 175% Windows scaling. Performance depends on hardware and load.

## 4.1.0

| 检查 / Check | 结果 / Result |
| --- | --- |
| 独立动作 / Moving poses | 16 / 16 |
| 不同动作间的切换和中途打断 / Transitions and interruptions | 240 / 240 |
| 采样画面 / Sampled frames | 3,488 · 0 clipped or empty samples |
| Windows 原生窗口 / Native Windows self-check | 86 sampled frames · 4 sizes · 175% DPI |
| 双语动作预览页 / Motion studio | 16 buttons × 2 languages · pause, speed, tour |
| 配置与桌宠逻辑 / Configuration and companion tests | 22 + 11 |
| 设置与看板 / Settings and dashboard | 14 workflows · 576 main + 16 dashboard layouts |
| 离线 Hook 与会话改动 / Offline hook and settings | 24 + 3 |
| 中英文推广页 / Website | 16 layouts · 2 videos |

通过 `qa/test_motion.py` 验证固定脸状态的眼部像素在眨眼时刻和睡眠时保持一致，并测试开启眨眼后的眼皮动作、交替落键与睡眠呼吸。每个动作采样 128 帧，检查像素变化和画面边缘。每一对动作检查起始、终点、运动中途打断的参数连续性。Windows 发行版在本次 175% 缩放、看板隐藏的 2.2 秒自检中约为 31 帧/秒。结果会受设备、负载和节能模式影响。双语视频时长各 57.2 秒，使用同一套矢量角色代码。

The canvas test checks that the same portrait keeps its eyes unchanged by default, and verifies the optional eyelids, alternating keystrokes and breathing. It samples 128 frames per pose, checks boundaries and motion, then tests every ordered pair of distinct poses including an interruption. The packaged Windows build rendered around 31 fps over 2.2 seconds with the dashboard hidden at 175% DPI. Results vary with hardware, load and power settings. Both 57.2-second videos use the same character renderer as the app.

## 4.0.0

Windows x64 · Python 3.12 · WebView2 · 175% desktop DPI

| 检查 / Check | 结果 / Result |
| --- | --- |
| 配置模块 / Configuration tests | 22 / 22 |
| 桌宠逻辑 / Companion tests | 11 / 11 |
| 原有界面流程 / Settings workflows | 14 / 14 |
| 主界面布局 / Main window layout | 576 / 576 |
| 桌宠看板 / Dashboard layouts | 16 / 16 |
| 普通路径与含空格路径的离线 Hook / Offline hooks | 24 / 24 |
| 会话设置写入与核对 / Thread changes and readback | 3 / 3 |
| EXE 自检 / Packaged tests | `--self-check` · `--pet-check` |
| 中英文推广页 / Website layouts | 16 / 16 |

桌宠计时使用可控时钟跑过 5,500 个模拟秒，覆盖 2、10、30、60 分钟边界、重叠任务和全部 16 个姿势。测试包括长日志中超出常规读取范围的任务起点、已结束子代理、压缩后缺失用量、隐私开关、启动项写入失败回滚和防止重复运行。原生自检使用虚构会话和模拟指针位置检查透明窗口、悬停、焦点保持和收起。单独验证登录监听注册、在 Codex 已运行时启动监听并自动拉起桌宠。未重启或注销 Windows。

本地 Codex 联调使用隔离用户目录和回环模拟服务，切换模型、推理和审批策略后重开会话确认生效。没有对真实对话执行设置写入或审批。没有进行 32 个在线子代理的满载测试。两种语言的演示均使用虚构会话。

A controlled clock covered 5,500 simulated seconds including all four boundaries, overlapping tasks and all 16 poses. Tests include long logs, completed children, missing counts after compaction, redaction, startup rollback and single-instance handling. The native self-check uses a fictional chat and simulated pointer coordinates to test the layered surface, hover, focus and dismissal. A separate Windows check verified sign-in registration and automatic pet launch when the watcher detected an existing Codex process. No Windows restart or sign-out was performed.

The local Codex integration used an isolated home and loopback stub. Model, effort and approval changes were verified after reopening the test conversation. Tests did not change settings or resolve approvals in real threads. There was no live 32-agent load test. Both language demos use fictional chats.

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
