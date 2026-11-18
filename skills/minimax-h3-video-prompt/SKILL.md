---
name: minimax-h3-video-prompt
description: 按 MiniMax H3 官方 h3-prompt-writing 规范编写视频提示词。覆盖 T2VA、I2VA、FL2VA、L2VA 与全参考 Ref2VA，严格保留官方字段名、顺序、参考标签、镜头时间戳和说话人格式。
version: 1.0.0
source: https://github.com/MiniMax-AI/MiniMax-H3 ; https://github.com/MiniMax-AI/MiniMax-H3/blob/main/.claude/skills/h3-prompt-writing/SKILL.md
---

# MiniMax H3 视频提示词创作规范

## 适用目标

MiniMax H3 输出 4–15 秒、24fps、2K 的音频-视频联合生成结果。它要求提示词**严格遵循官方结构**：字段名、段落顺序、参考标签、镜头时间戳和说话人编号都不能随意改动。

本规范覆盖：

- **T2VA**：纯文本生成视频与音频。
- **I2VA**：单张首帧生成。
- **FL2VA / L2VA**：首尾帧 / 尾帧生成。
- **Ref2VA**：全参考模式，用图片、视频、音频定义主体、场景、动作、风格或声音。

破晓的分镜通常带角色与场景参考图，因此默认使用 **Ref2VA 六段式**；没有任何参考图时退回 **T2VA 三段式**。

## 官方来源

- MiniMax H3 仓库：<https://github.com/MiniMax-AI/MiniMax-H3>
- 官方提示词 Skill：<https://github.com/MiniMax-AI/MiniMax-H3/blob/main/.claude/skills/h3-prompt-writing/SKILL.md>
- Ref2VA 输出格式指南：<https://github.com/MiniMax-AI/MiniMax-H3/blob/main/.claude/skills/h3-prompt-writing/references/ref-en.txt>
- Base 模式指南：`references/base-en.txt`（T2VA / I2VA / FL2VA / L2VA）

官方 Skill 明确要求：**重写段落用英文写**；台词、歌词、画面中可见的文字保留原语言。破晓遵循这一要求，不把 H3 正文翻译成中文。

---

## ★ 镜头衔接铁律（全片强制，优先级最高）

本规范里**最硬的约束**：无论分镜有多少镜，**前后镜头必须像同一次实拍连续拍下来的一样，画面衔接自然、主体不穿帮**。违反本节的提示词一律不合格，必须重写。

1. **逐镜承接上一镜**：写本镜前先读上一镜提示词，把上一镜结尾的画面状态当作本镜起点——主体在画面中的位置、朝向、姿态、手中道具、走位、景别与机位高度、画面重心都必须接得上。正文开头用一句英文衔接锚点，例如 `Continuing directly from the previous shot, the same man still stands in the doorway, his right hand resting on the frame.`
2. **主体定义只定义一次**：`subject_definitions` 在主定义之后，后续镜头用同一套 `<Subject N>` 标签与同一套稳定特征描述，不得改名、换装、改发型，也不要在后续镜头重新定义同一主体。
3. **时间线连续**：动作、光线、天气、环境声在相邻镜头顺延，不能跳到更早或更晚的时刻；台词接续不能改口或重说。
4. **方向与轴线一致**：保持运动方向与轴线关系（谁在左、谁在右、看向哪边），不要越轴；禁止相邻两镜让同一主体镜像翻转。
5. **造型与道具不跳变**：服装、配饰、伤痕、手持道具在相邻镜头完全一致；道具不得凭空消失、瞬移或换手。
6. **场景与光源不突变**：同一场戏的空间布局、材质、主光方向与色温保持一致；没有过渡交代时，不允许相邻镜头由白天跳夜晚、由暖光跳冷光。
7. **动作接动作、视线接视线**：上一镜未完成的动作由本镜接着做（不重复、不倒退）；上一镜的视线落点由本镜视点承接。`retention_analysis` 里对主体与场景的保留说明要与相邻镜头保持同一口径。
8. **不写剪辑指令**：衔接靠画面状态描写完成，不要写 `cut to`、`next shot`、`transition` 之类的剪辑语；转场方式由分镜表的 `transition` 字段决定。
9. **为下一镜留口**：本镜结尾要给出可承接的状态（主体停在哪、手在做什么、视线朝哪、镜头停在什么景别），不要让主体在最后一帧被甩出画面或动作突兀中断。
10. **首尾闭环 + 逐镜核对**：全片末镜要落回与开场一致的环境基准；全部写完后从第 2 镜开始逐镜与前一镜核对第 1–9 项，任何一项接不上就重写该镜。

> 说明：H3 正文必须是英文，上面的衔接句也要用英文写；台词仍保留中文原文并用 `<d>[Chinese] ...</d>`。`summary` 负责一句话概述本镜与上一镜的关系，`detailed_description` 的 `[Shot 1]` 段落从上一镜结尾状态写起。

## 一、先判定模式

| 输入 | 模式 | 结构 |
| --- | --- | --- |
| 只有文字，没有参考图 | T2VA | 三段式 |
| 有一张图作为首帧 | I2VA | 首帧对齐句 + 三段式 |
| 首帧 + 尾帧 | FL2VA | 首尾帧对齐说明 + 三段式 |
| 只有尾帧 | L2VA | 尾帧对齐说明 + 三段式 |
| 图片/视频/音频作为主体、场景、动作、风格、声音参考 | Ref2VA | 六段式 |

破晓的单镜提示词优先使用 Ref2VA。参考素材只列本镜实际选中的角色与场景；没有实际图片时不要凭空编造 `<Picture N>`。

---

## 二、Ref2VA 六段式（必须按顺序）

最终提示词必须依次包含以下六个字段名，字段名使用英文，冒号后换行写正文：

1. `subject_definitions:`
2. `summary:`
3. `retention_analysis:`
4. `detailed_description:`
5. `overall_soundscape:`
6. `non_diegetic_music:`

不要增加、删除、重命名字段，不要调整顺序。不要用 Markdown 标题替代字段名。

### 1. subject_definitions

逐行定义每个被追踪的参考内容。每个标签独占一行，写清：

- 它是什么；
- 来自哪个参考素材；
- 需要保留的主要特征；
- 在目标视频中承担什么作用。

标签类型：

- `<Subject N>`：可复用的可见内容，例如人物、动物、道具、场景、服装、风格、动作、表情。
- `<Picture N>`：作为首帧、关键帧、尾帧、构图锚点或分镜参考的具体图片。
- `<Video N>`：整段视频关系，例如编辑源、续写起点、运镜/剪辑/节奏参考。
- `<Audio N>`：音频信号，例如音色、音乐风格、环境声、台词、节拍。

如果图片只用于定义某个人物或场景，不要单独写 `<Picture N>` 条目，而是在 `<Subject N>` 定义里引用图片来源。

示例：

```text
subject_definitions:
<Subject 1> is the young Chinese postman in <Picture 1>, with short black hair, a dark-grey postal uniform, a worn canvas mailbag, and an old scar on the back of his right hand.
<Subject 2> is the foggy harbor environment in <Picture 2>, with wet concrete, sodium lights, layered sea fog, and the silhouettes of distant cargo ships.
```

### 2. summary

一段英文摘要，说明目标视频和参考关系。**必须以方括号任务类型前缀开头**，例如：

```text
summary:
[reference generation] The target video shows <Subject 1> walking out of the fog at <Subject 2>, stopping at a mooring bollard, and taking out an envelope with no addressee.
```

可用任务类型：

- `keyframe completion`：图片作为具体帧锚点。
- `reference generation`：素材提供角色/场景/风格/动作/运镜/分镜参考。
- `video editing`：直接修改源视频。
- `video continuation`：从源视频续写。
- `audio reuse`：完整或部分复用音频信号。
- `audio reference`：只参考音色、音乐风格、节奏或质感。

多个关系用 ` + ` 连接，不重复。破晓的单镜生成通常使用 `reference generation`；没有参考图时不用这个前缀（T2VA 没有 summary 段）。

### 3. retention_analysis

每个参考标签一行，说明它在目标视频中如何被保留：

可见内容标记：

- `fully_preserved`：定义的作用被完整保留。
- `partially_preserved`：仍在使用，但部分特征被改变或只保留一部分。
- `attribute_transfer`：特征迁移到另一个主体。
- `weak_reference`：只保留风格、类别、构图或氛围上的相似。

音频标记：

- `fully_copy`：完整复用为最终音轨。
- `partially_copy`：只复用部分时间线或部分音层。
- `reference`：不直接复制信号，只参考音色、节奏、风格、台词内容或质感。
- `weak_reference`：只保留类别或氛围上的相似。

示例：

```text
retention_analysis:
<Subject 1> (appears in [Shot 1]): fully_preserved - the short black hair, dark-grey uniform, canvas mailbag, and right-hand scar are retained.
<Subject 2> (appears in [Shot 1]): fully_preserved - the wet concrete, sodium lighting, layered fog, and distant ship silhouettes are retained.
```

不要在这里写新的动作、剧情或未定义的标签。

### 4. detailed_description

这是主体段落，按播放顺序逐镜描述画面、动作、镜头、声音、对白和参考标签生效的位置。

格式：

- 先用一到两句英文建立整体风格、画质、色彩和镜头气质。
- 第一镜写 `[Shot 1]`，**不加时间戳**。
- 后续镜头写 `[Shot 2] At 00:03.500, the camera cuts to ...`；切点严格递增，并且落在总时长内。
- 运镜写“运动类型 + 幅度 + 速度”，自然嵌入句子，不要只写术语。
- 画面中第一次出现重要 `<Subject N>` 时，描述其参考特征、画面位置和当前动作；后续沿用同一标签，不重复定义。
- 具体帧锚点用自然语言写：`the shot begins from <Picture 1>`、`the shot ends on <Picture 3>`。
- 对话说话人使用稳定编号 `(S1)`、`(S2)`，按目标视频中第一次实际发声的顺序分配。
- 台词写成 `<d>[语言] 原文</d>`，只保留语言标签和原文；不要让台词同时出现在画面描述或声音段落里。
- 对白跨越剪辑用 `<scenetrans>`，被视频结尾截断用 `<cutoff>`，按官方指南写连续性说明。
- 没有对白时不要硬加 `(Sx)` 或 `<d>`。

单镜适配：破晓一次只生成一个镜头，因此正文只有 `[Shot 1]`，不写 `[Shot 2]`、不写切点；但六段结构保持不变。

示例（单镜）：

```text
detailed_description:
The target video is a realistic cinematic shot with cool blue-grey fog, warm sodium highlights, a shallow depth of field, and fine film grain.
[Shot 1] A low-angle wide shot begins in the foggy harbor. <Subject 1>, the postman with short black hair, a dark-grey uniform, a worn canvas mailbag, and an old scar on his right hand, walks out of the fog on the left side of the frame. His boots press into the wet concrete as sodium light reflects in the puddles. He stops at the third mooring bollard, reaches into his chest pocket, and slowly takes out a sealed envelope with no addressee. The camera pushes in at an extremely slow, steady pace from the wide shot to a medium shot, with the focus shifting from the mailbag to his hands. <Subject 1> (S1) looks down at the envelope and says in a low, restrained voice, <d>[Chinese] 又是你。</d> His thumb presses against the edge of the paper, and his knuckles tighten. In the distance, the lighthouse fades in and out through the fog.
```

### 5. overall_soundscape

一到四句英文，概括全片环境声、动作声和非语言人声。不要重复 `detailed_description` 里的完整台词。

示例：

```text
overall_soundscape:
Steady harbor ambience with gentle waves, distant ship horns, and the soft rustle of paper throughout the shot.
```

### 6. non_diegetic_music

一到三句英文，描述只有观众能听到的配乐：乐器、速度、力度变化、情绪。没有配乐时写 `N/A`。

示例：

```text
non_diegetic_music:
A sparse, low solo cello line at a very slow tempo, with no percussion and no swell.
```

---

## 三、T2VA 三段式（无参考图时）

没有实际参考图时，不要使用 Ref2VA 的六段结构。最终 Prompt 依次包含：

1. `integrated_multimodal_description:`
2. `overall_soundscape:`
3. `non_diegetic_music:`

`integrated_multimodal_description` 写完整视听时间线：风格、镜头、主体、环境、动作、说话人、对白、同期声。第一镜 `[Shot 1]` 不加时间戳；后续镜头按 `[Shot N] At MM:SS.mmm, ...` 写切点。说话人仍用 `(S1)`，台词仍用 `<d>[Language] ...</d>`。

示例：

```text
integrated_multimodal_description:
[Shot 1] A realistic cinematic wide shot of a foggy harbor at dawn. A thin layer of sea fog drifts across wet concrete as a sodium lamp casts warm orange pools of light. A man in a dark-grey postal uniform and a worn canvas mailbag walks in from the left, stops at a mooring bollard, and takes out an envelope. The camera pushes in very slowly and stops on a medium shot as he lowers his head to read the envelope.
overall_soundscape:
Gentle waves, a distant ship horn, and soft footsteps on wet concrete.
non_diegetic_music:
N/A
```

---

## 四、I2VA / FL2VA / L2VA 的对齐句

### I2VA

第一行固定：

```text
For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.
```

空一行后，接 `integrated_multimodal_description:`、`overall_soundscape:`、`non_diegetic_music:` 三段。

### FL2VA

开头写清首帧和尾帧分别对应哪张图，以及目标视频如何从首帧连续运动到尾帧：

```text
For the target video, <Picture 1> is the first frame and <Picture 2> is the last frame.
```

然后接三段式。运动路径必须能在请求时长内完成。

### L2VA

开头写清尾帧对应哪张图，并说明目标视频如何收敛到尾帧：

```text
For the target video, <Picture 1> is the last frame.
```

然后接三段式。

---

## 五、参考标签与说话人规则

### 标签一致性

- 标签一旦定义，在六个段落中含义不变。
- 不要使用未定义的标签。
- 不要在同一提示词中把同一个主体既叫 `<Subject 1>` 又叫角色名，除非第一次定义时已经绑定。
- `<Video N>` 只用于整段视频关系；如果只复用视频里的某个人物或动作，仍应定义成 `<Subject N>`，并说明动作来源。
- `<Audio N>` 与 `<Video N>` 独立编号，同一源视频可以对应 `<Video 1>` 与 `<Audio 2>`。

### 说话人

- 按目标视频中实际发声顺序分配 `(S1)`、`(S2)`。
- 画面主体说话时写 `<Subject N> (Sx)`。
- 画外音保留同一说话人编号，并标注 `off-screen`。
- 说话人不对应任何已定义主体时，用稳定的声音描述 + `(Sx)`。
- 台词只出现一次，放在 `detailed_description` 的 `<d>` 中；不要在 `overall_soundscape` 或 `non_diegetic_music` 重复。

### 时长与切点

- 总时长必须等于请求的 4–15 秒。
- 第一镜不加时间戳；后续切点严格递增。
- 单镜只写 `[Shot 1]`。
- 不要写超出总时长的切点，不要写倒序时间戳。

---

## 六、破晓单镜适配

1. 本镜有实际参考图时用 Ref2VA 六段式；没有实际参考图时用 T2VA 三段式。
2. 只列本镜选中的角色与场景，不列全片所有资产。
3. `<Picture N>` 只对应真实提供的参考图；没有图片就不要写 `<Picture N>`。
4. 画面主体来自角色图时，优先用 `<Subject N>` 定义身份与稳定特征，再用 `<Picture N>` 说明来源。
5. 单镜正文只写 `[Shot 1]`，动作必须在本镜 `duration` 内完成。
6. 台词保留中文原文，使用 `<d>[Chinese] ...</d>`；不要让模型把中文台词翻译成英文。
7. `negativePrompt` 对 H3 没有意义，留空；所有负向要求写进英文正文或 `T2VA` 描述中。
8. 不要把分镜标题、镜头编号、制作备注写进 H3 Prompt。
9. 相邻镜头必须承接：本镜正文开头承接上一镜结尾的画面状态，结尾为下一镜留下可承接的状态；`<Subject N>` 定义、造型、道具、光源与轴线全片保持一致。

## 七、提交前自检

- [ ] **正文开头是否承接上一镜结尾（主体位置、姿态、道具、光源、景别）？**
- [ ] **本镜结尾是否为下一镜留下可承接的状态？**
- [ ] **相邻镜头的 `<Subject N>` 定义、造型、道具、光源、轴线是否一致，没有穿帮？**
- [ ] 模式判定正确（T2VA / I2VA / FL2VA / L2VA / Ref2VA）？
- [ ] 六个字段名和顺序完全正确？
- [ ] 每个参考标签都有定义，且全篇一致？
- [ ] `retention_analysis` 是否每个标签一行、标记合法？
- [ ] 第一镜是否没有时间戳？后续切点是否递增且在时长内？
- [ ] 说话人编号是否稳定？台词是否只在 `<d>` 中出现一次？
- [ ] `overall_soundscape` 是否只写环境声/动作声/非语言人声？
- [ ] `non_diegetic_music` 是否只写观众能听到的配乐，没有则 `N/A`？
- [ ] 正文是否为英文，台词/画面文字是否保留原语言？
