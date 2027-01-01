# 白龙娘的视线与动作 · Gaze and motion

[动作预览](https://rong2005.github.io/codex-desk/pet.html) · [English](#english) · [代码](../src/motion.js)

## 设计依据

读书、喝茶和打字各有自己的注视目标。眼睛先找到目标，头部跟进，幅度较大的动作才带动肩膀和重心。设计保留原画的笑容与发型，在同一套头部模型上改变视线、俯仰和转向。以下是研究中的观察和本项目的动画取舍。

| 场景 | 研究观察 | 在桌宠上的实现 |
| --- | --- | --- |
| 待命与转头 | 视线转移时眼、头、躯干可以有不同的起动时刻。[Pejsa 等，2015](https://graphics.cs.wisc.edu/Papers/2015/PAGM15/tiis15-pejsa.pdf) | 头部中立位以原画双眼连线为水平基准。待命时环顾两侧、偶尔换脚承重。眼睛先动，转头滞后约 82 毫秒，上身约 175 毫秒。 |
| 拿杯子、翻书 | 操作实物时，视线常先定位将接触的位置。[Johansson 等，2001](https://pmc.ncbi.nlm.nih.gov/articles/PMC6763066/) | 先看杯沿，再抬手喝茶。翻页前看向页角，手靠近时肩膀跟随。 |
| 多行阅读 | 读到行末时，视线会迅速回到下一行的开头。[Parker 等，2019](https://doi.org/10.1016/j.visres.2018.12.007) | 视线在一行内分段停留，行末快速回扫。头部只参与一部分横向运动。 |
| 打字 | 不同打字者在屏幕与键盘之间分配注意力的方式有差异。[Feit 等，2016](https://userinterfaces.aalto.fi/how-we-type/resources/HowWeType_CHI16.pdf) | 主要注视屏幕，偶尔低头确认按键，停手时抬眼检查结果。手指有独立的落键节奏。 |
| 眨眼时机 | 一项视频观看研究发现，自发眨眼常集中在注意需求暂时降低时。[Nakano 等，2009](https://pubmed.ncbi.nlm.nih.gov/19640888/) | 把这一观察应用到打字停顿和阅读间隙。检查按键接触时段，避免频繁遮挡视线。 |
| 闭眼与睁眼 | 高速摄影记录的自发眨眼中，闭合阶段短于重新睁开的阶段。[高速眨眼测量研究](https://pubmed.ncbi.nlm.nih.gov/19157026/) | 基础节奏约为闭合 94 毫秒、短暂停留 24 毫秒、重新睁眼 187 毫秒。疲惫时延长，睡着时保持闭眼。 |
| 动作切换 | 平面手臂运动研究以加速度变化的平滑性解释伸手轨迹。[Flash 与 Hogan，1985](https://pubmed.ncbi.nlm.nih.gov/4020415/) | 伸手和转头使用缓起缓停的五次曲线。中途切换时保留当下的关节位置。 |

这些时间和角度是为小尺寸角色选择的动画参数。资料来自不同任务与实验条件，不能把这些参数当成适用于所有人的固定数值。翅膀和尾巴使用虚构角色的动作设计。

### 怎样验证

1. 在预览中选「直立待命」。最初保持水平，稍后先侧看，再转头。鼠标短暂进入角色区域会触发一次回应。
2. 选「看书翻页」或「专心打字」，以 0.5 倍速查看视线、手和肩膀的先后关系。
3. 选「蜷起来睡」。眼睛保持闭合，呼吸持续，悬停不会叫醒她。关闭眨眼开关可以让眼睛保持睁开。
4. 桌宠只使用本地动作时钟、任务状态和悬停时的相对方向。眼神来自预设目标，不需要摄像头或眼动设备。

## English

The portrait stays recognizable across all 16 activities. A curved head surface carries the original artwork. Horizontal turns, downward looks and sideways tilt are independent. Eye movements can lead the head and upper body. The timing below is an animation choice for a small character.

- **Attention shifts.** A glance can lead head movement by about 82 ms and the torso by about 175 ms. Larger shifts recruit the shoulders. [Pejsa et al.](https://graphics.cs.wisc.edu/Papers/2015/PAGM15/tiis15-pejsa.pdf)
- **Reaching.** The character looks at the rim or page corner before reaching. [Johansson et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6763066/)
- **Reading and typing.** Short fixations and line returns guide reading. Typing alternates between the display and occasional keyboard checks. [Parker et al.](https://doi.org/10.1016/j.visres.2018.12.007) [Feit et al.](https://userinterfaces.aalto.fi/how-we-type/resources/HowWeType_CHI16.pdf)
- **Blinks.** We use lower-demand moments as opportunities to blink. Closing is faster than reopening. Blinks slow when tired and the eyelids stay closed during sleep. [Nakano et al.](https://pubmed.ncbi.nlm.nih.gov/19640888/) [High-speed blink measurements](https://pubmed.ncbi.nlm.nih.gov/19157026/)
- **Reach and release.** A fifth-order curve eases joint motion in and out. [Flash and Hogan](https://pubmed.ncbi.nlm.nih.gov/4020415/)

Try the [motion studio](https://rong2005.github.io/codex-desk/pet.html?en) at half speed. Hover once over the standing character, then try the same while she sleeps. The pet uses local task state, animation time and the relative direction of a hover. It does not use a camera or eye tracker.
