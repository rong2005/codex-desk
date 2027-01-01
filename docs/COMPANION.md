# GPT 娘桌宠 · Desktop companion

[中文首页](../README.md) · [English home](../README.en.md) · [English guide](#english) · [Windows x64](https://github.com/rong2005/codex-desk/releases/tag/v4.5.0)

## 简体中文

这是 Codex Config Manager 的原创白龙程序员桌宠，拥有 16 个连续动画。首次使用时，桌宠和跟随启动默认关闭。工具使用本机 Codex 的任务记录，无需另外填写 API 密钥。

1. 将 EXE 放在固定目录。打开配置助手左侧的 **桌宠与启动**，勾选 **显示桌宠**。选定大小后点击 **保存设置**。
2. 若要与 Codex 一同启动和退出，再勾选 **跟随 Codex 启动**。只勾选跟随时，下一次检测到 Codex 会打开配置助手主窗口。只勾选显示时，桌宠立即出现，以后打开配置助手时也会出现。
3. 按住左键拖动角色。悬停约 0.2 秒展开看板。指针可以移到面板里，离开两者约 0.6 秒后看板收起。右键菜单可打开配置助手、关闭显示或本次退出。
4. **眨眼与睡眠闭眼** 默认开启，可单独关闭。待命时头摆正，视线先于头和肩膀移动。读书会换行，打字主要看屏幕，喝茶先看杯沿。悬停时她会短暂回应，睡着时保持休息。[动作设计与研究依据](ATTENTION.md)
5. 设置页选 **连续播放** 预览全部动画，停止连播后，选中的动作仍会继续。也可以在[动作小剧场](https://rong2005.github.io/codex-desk/pet.html)切换动作、暂停或调节速度。

[观看中文视频](https://rong2005.github.io/codex-desk/#companion) · [查看动图](images/dragon-live.gif)

| 状态 | 触发条件 | 姿势 |
| --- | --- | --- |
| 待命 | 空闲不足 2 分钟 | 直立等待 |
| 放松 | 空闲 2 分钟至不足 10 分钟 | 伸懒腰、喝茶、读书 |
| 犯困 | 空闲满 10 分钟 | 打哈欠、揉眼、抱尾打盹、蜷睡 |
| 自信 | 连续工作不足 30 分钟 | 打开电脑、举拳、专心打字 |
| 疲惫 | 连续工作 30 分钟至不足 1 小时 | 揉肩、托腮工作 |
| 累趴 | 连续工作满 1 小时 | 头顶出现眩晕符号、趴在键盘旁 |
| 收工 | 所有活动结束 | 合上电脑、松一口气，再回到待命 |

空闲从桌宠打开或所有任务结束时起算。若启动时已有任务，尽量沿用最早的在途任务起点。多个任务重叠时只累计一次，等审批或等回复的在途任务也算活动。姿势只改变显示，不会暂停任务。状态通常每 2–4 秒刷新。长时间没有更新的记录会标记为待确认。短于刷新间隔的变化可能看不到。

### 从旧版升级

在旧版关闭显示和跟随，保存后退出旧版。将 4.5.0 放在固定目录，打开「桌宠与启动」重新启用。程序会记住原来的桌宠位置和偏好。如果旧版保存了关闭眨眼的偏好，请重新勾选并保存。

### 看板和权限

- **总并发** 统计未归档且仍在进行的主对话和子代理。选择主对话后可横向滚动查看各级子代理。分母是本地配置的子代理上限，未知显示为破折号。
- **上下文估算** 采用最近一次请求的 token 用量与该会话报告的窗口。累计用量单独展示。压缩后若还没有新样本，百分比暂时空缺。
- **应用到下一轮** 仅修改所选主对话。支持按需询问、自动审核、从不询问。自动审核或从不询问需再次点击确认。更改审批方式会保留原文件权限。待处理的实际审批请在 Codex 内完成。
- 设置通过本机 Codex CLI 的 app-server 接口提交，成功后核对记录。若会话仍在运行且没有可用的共享服务、被其他窗口占用或版本不支持，请使用 **转到对话**。归档对话和子代理只读。仅当本机有可用的模型目录时才能选择对应的模型与推理档位。

### 隐私和停用

点击子代理名称查看「线程」和「启动」。看板只提取父对话中与子代理编号匹配的启动事件。没有事件时标记「未记录」。估算值取自当前本机模型目录，规则按当前项目文件对照，历史设置可能已经改变。启动档位无法反推出服务端内部推理预算。

桌宠读取 `CODEX_HOME` 下的本地状态库、会话历史、最近用量和任务事件，以及项目并发配置。标题可能包含首条提示的文字。录屏时建议勾选 **隐藏对话与项目名称**。看板不会展示对话正文。软件不上传这些记录，不会自动提交模型任务。桌宠偏好和位置保存在 `%LOCALAPPDATA%\CodexDesk`。

关联启动会添加当前用户的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 值 `CodexDeskCompanion`，在登录后运行 `--watch-codex`，每约 3 秒检查同一个 Windows 会话中的 Codex 进程。取消 **跟随 Codex 启动** 并保存即可移除。彻底停用时同时取消 **显示桌宠**。移动或删除程序前先关闭这两个选项，然后在新位置重新启用。无需管理员权限。

## English

This original white dragon programmer has 16 animations. Both the desktop pet and the Windows login watcher are off on a fresh install.

1. Keep the EXE in a permanent folder. Select **Pet & startup** in the sidebar, turn on **Show desktop pet**, choose a size and save.
2. Turn on **Start with Codex** to follow Codex and exit when it closes. With only that switch on, the watcher opens the settings window when it detects Codex. With only the pet enabled, it appears now and whenever you launch Codex Config Manager.
3. Drag to move. Hover for about 0.2 seconds, then move into the dashboard. After the pointer leaves both surfaces for 0.6 seconds, the dashboard hides. Right-click to open settings, hide the pet or quit until the next launch.
4. **Blink and close eyes during sleep** is on by default. You can turn it off. The pet stands upright, looks at task targets and briefly acknowledges a hover when awake. [Motion design and sources](ATTENTION.md#english)
5. Choose **Play all** to preview the full set. Stop the tour to keep a single action moving. The [motion studio](https://rong2005.github.io/codex-desk/pet.html?en) lets you switch, slow down and pause animations. [Watch the 57-second video](https://rong2005.github.io/codex-desk/en/#companion).

| State | Trigger | Poses |
| --- | --- | --- |
| Ready | Under 2 minutes idle | Standing by |
| Rest | 2 to under 10 minutes idle | Stretching, drinking tea, reading |
| Sleepy | At least 10 minutes idle | Yawning, rubbing one eye, hugging her tail, curled up |
| Confident | Under 30 minutes of continuous work | Opening the laptop, raising a fist, typing |
| Tired | 30 to under 60 minutes of work | Rubbing her neck, resting on one hand |
| Worn out | At least 60 minutes of work | Seeing stars, slumped beside the keyboard |
| Done | All active tasks finished | Closing the laptop, then standing by |

Idle time begins when the pet opens or all tasks finish. The pet uses the earliest available active start time when joining ongoing work. Overlapping tasks count once. Turns waiting for approval or input count as active. Poses never pause work. Status normally refreshes every 2–4 seconds. A long gap in updates marks the state as unknown. Very short tasks can fall between samples.

### Upgrading from earlier builds

Turn off both options in the old app, save and exit. Put the new EXE in a permanent folder. Re-enable both options in 4.5.0. Your position and preferences are preserved. If a previous version saved blinking as off, enable it once and save.

### Conversations and approvals

- **Total active** counts live, non-archived main conversations and subagents. Select a parent and scroll sideways through its descendants. The agent limit comes from local configuration. A dash means unknown.
- **Context** estimates usage from the latest request and its reported window. Cumulative tokens appear separately. After compaction, the estimate waits for a fresh sample.
- **Apply next turn** only affects the selected main chat. Auto review and Never ask require another click. File access stays unchanged. Resolve pending requests in Codex itself.
- Edits use the local Codex CLI app-server interface and are checked after saving. Use **Open in Codex** for a locked thread, an active turn without a shared service, or an unsupported client. Subagents and archived chats are read only. Model and effort choices require the local model catalog.

### Privacy and removal

The pet reads local state and history databases, recent usage and task events under `CODEX_HOME`, plus project concurrency settings. Titles can include part of a first prompt. Turn on **Hide chat and project names** before sharing a screen. The dashboard does not show message bodies. The app does not upload records or start model tasks automatically. Preferences and position are stored in `%LOCALAPPDATA%\CodexDesk`.

**Start with Codex** registers `CodexDeskCompanion` under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` for the current user. The `--watch-codex` process checks the same Windows session about every three seconds. Turn off the option and save to remove the registration. Turn off both switches before moving or deleting the EXE. Re-enable them at its new location. Administrator access is unnecessary.


### Launch records in 4.5

Select a child in the dashboard. The thread setting and the launch event from its parent are shown separately. The app matches thread IDs and labels absent events as unrecorded. Estimates come from the current local catalog. Current project rules may differ from historical settings. The event does not measure the server’s internal reasoning budget.
