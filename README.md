# 破晓 · Dawn Studio

> 从一句话，走向一部片子。  
> 面向独立创作者与小型工作室的本地 AI 影像工作台。

破晓是一个 Windows 桌面客户端，把「剧本 → 分镜 → 角色/场景资产 → 视频提示词 → 成片」串成一条五步工作流。大模型来自火山方舟，视频生成直接调用本机即梦 AI 画布 CLI，项目、图片、视频与提示词全部保存在本机。

## 功能

- **项目**：新建、重命名、删除项目；每个项目保留完整的剧本、分镜、资产与生成记录。
- **工作区（五步）**
  1. 剧本创作：DeepSeek V4.1 Flash 把创意写成完整剧本，并提取角色、场景与视觉风格。
  2. 分镜设计：自动载入第 1 步剧本，拆成逐镜画面，包含景别、机位、运动、光线、对白、声音、转场与时长。
  3. 视觉资产：为角色/场景单独生成或编辑绘图提示词，调用 Seedream 5.0 Flash 生成参考图并保存到本地。
  4. 视频提示词：把每一镜转换成一个连续镜头的视频提示词，可逐镜编辑；可先选择适配模型（即梦 Seedance 2.0 / 2.5 或 MiniMax H3），按对应官方模板生成。
  5. 分镜成片：选择角色/场景资产、视频模型、分辨率、画幅、时长，逐镜提交即梦；确认积分报价后生成，并在本地用 FFmpeg 合成完整成片。
- **资产**：角色参考、场景参考、提示词、视频统一归档；支持自定义分类、搜索、预览、编辑与删除。
- **素材**：批量导入图片、音频、TXT/MD 提示词；支持重新编辑提示词、删除素材、预览与播放。
- **设置**：
  - 火山方舟 API Key、Base URL、DeepSeek 模型 ID、Seedream 模型 ID、清晰度、画幅与水印。
  - 即梦画布 CLI 设备授权登录、账号/积分状态、CLI 路径、FFmpeg 路径。
  - API Key 只写入本机 `.env`，不会打进客户端；模型请求只由本机主进程发给你配置的方舟接口。

## 五步工作流

```
创意 / 剧本
   ↓  DeepSeek V4.1 Flash
完整剧本 + 角色 + 场景
   ↓  DeepSeek V4.1 Flash
逐镜分镜表
   ↓  DeepSeek + Seedream 5.0 Flash
角色参考图 / 场景参考图 / 绘图提示词
   ↓  DeepSeek V4.1 Flash
逐镜视频提示词
   ↓  即梦 AI 画布 CLI
逐镜视频 → 本地 FFmpeg 合成完整成片
```

每一步页面都会自动带入上一步生成的数据；未来的步骤在前置步骤完成前处于锁定状态。

## 环境要求

- Windows 10/11 x64
- 火山方舟账号与 API Key（已开通 DeepSeek V4.1 Flash 与 Seedream 5.0 Flash）
- 本机已安装并登录 `dreamina-canvas` CLI（即梦 AI 画布 CLI）
- FFmpeg（用于合成完整成片）

当前构建环境中的版本：
- `dreamina-canvas` 1.3.0
- FFmpeg 9.x

## 快速开始

### 开发运行

```bash
npm install
npm run dev
```

### 构建 Windows 便携版

```bash
npm run dist
```

产物在 `release/` 下，例如 `Dawn-1.0.0-Windows-x64.zip`。解压后直接运行其中的 `Dawn.exe`，不需要安装。
当前构建未做代码签名，首次启动时 Windows SmartScreen 可能提示“未知发布者”，选择“更多信息 → 仍要运行”即可。

如需尝试生成 NSIS 安装包，可运行 `npm run dist:portable`（在部分受限环境中 NSIS 可能因内存映射限制失败）。

### 打包后的首次配置

1. 打开「设置 · 模型管理」，填入火山方舟 API Key，保存。Key 会写入：
   - 开发环境：项目根目录 `.env`
   - 打包客户端：`%APPDATA%\破晓\.env`
2. 点「测试连接」确认方舟模型可用。
3. 打开「设置 · 即梦 AI 画布」，检查 CLI 状态，点「登录即梦」，在浏览器完成设备授权。
4. 检查 FFmpeg 路径（默认 `ffmpeg`，也可填完整 `ffmpeg.exe` 路径）。

## 模型配置

`.env` 示例：

```dotenv
ARK_API_KEY=
ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
ARK_CHAT_MODEL=deepseek-v4-1-flash-261017
ARK_IMAGE_MODEL=doubao-seedream-5-0-flash-260915
ARK_IMAGE_RESOLUTION=2K
ARK_IMAGE_RATIO=16:9
ARK_IMAGE_WATERMARK=false

DREAMINA_CLI_PATH=dreamina-canvas
FFMPEG_PATH=ffmpeg
```

说明：
- 剧本、分镜、绘图提示词、视频提示词走 `ARK_CHAT_MODEL`。
- 角色参考图、场景参考图走 `ARK_IMAGE_MODEL`，接口为 `/images/generations`。
- 模型 ID 可在客户端设置中直接修改，适配火山方舟后续版本。
- Seedream 5.0 Flash 的官方 Model ID 为 `doubao-seedream-5-0-flash-260915`。

## 视频提示词适配模型

第 4 步顶部可选择提示词目标模型，选择结果会持久化到项目：

| 模型 | 输出结构 | 语言 |
| --- | --- | --- |
| 即梦 Seedance 2.5（默认） | 素材对照 / 一句话概述 / 镜头时间轴 / 贯穿设定 / 负向控制 | 中文 |
| 即梦 Seedance 2.0 | 主体 → 动作 → 环境 → 光影 → 运镜 → 风格 → 画质 → 约束，一段式 | 中文 |
| MiniMax H3 | 有参考图时 Ref2VA 六段式，无参考图时 T2VA 三段式 | 英文正文，台词保留中文 |

切换模型只影响之后生成的提示词，不会自动改写已有内容。要更新已有镜头，使用镜头卡上的“重写这一镜”或页面右上角的“重新生成全部提示词”。

两份生成规范位于：

- `skills/seedance-video-prompt/SKILL.md`
- `skills/minimax-h3-video-prompt/SKILL.md`

主进程从 `resources/skills` 读取这两份文件，并拼接进视频导演系统提示。官方依据：

- [Seedance 2.0 提示词指南](https://www.volcengine.com/docs/82379/2222480?lang=zh)
- [Seedance 2.5 提示词指南](https://docs.volcengine.com/docs/ark/seedance-2-5-prompt-guide?lang=zh)
- [MiniMax H3 官方仓库](https://github.com/MiniMax-AI/MiniMax-H3)

## 即梦画布与积分

- 视频节点由本机 `dreamina-canvas` 创建，客户端会先取得服务端积分报价，展示后由你确认上限，再提交生成。
- 客户端不会自动确认积分，也不会在未确认报价的情况下扣费。
- 生成任务的身份（`nodeId` / `submitId`）会保存在本机项目数据中，应用重启后可继续查看同一个任务，不会无意义地重复提交。
- 视频下载后会进入本地资产库；FFmpeg 合成成片后也会生成一条视频资产。
- 即梦登录授权在系统默认浏览器完成，授权链接由 CLI 返回。

## 本地数据

- 项目数据库：客户端用户数据目录下的 `dawn-data.json`
- 本地资产与素材：同目录下的 `library/`
- 可在「设置 · 本地目录」中直接打开数据目录和 `.env`
- 删除项目会同时移除该项目目录下的资产文件；删除单个资产只移除该文件。

## 项目结构

```
src/
  main/       Electron 主进程：数据存储、方舟 API、即梦 CLI、文件与 FFmpeg
  preload/    安全 IPC 桥
  renderer/   React 界面（项目 / 工作区 / 资产 / 素材 / 设置）
  shared/     主进程与界面共享的类型和 IPC API
build/        应用图标
skills/       视频提示词创作规范（Seedance / MiniMax H3）
scripts/      界面预览与截图验证脚本（开发辅助）
```

开发辅助脚本使用 Playwright Core + 本机 Chrome 对构建产物做无头截图，不会进入正式客户端。

## 备注

- API Key 是本地敏感信息。不要把带 Key 的 `.env` 提交到公开仓库或发给他人。
- 视频生成会产生即梦积分消耗，请在报价弹窗中确认后再继续。
- 火山方舟与即梦 AI 的接口、模型 ID、权益以官方控制台和服务端实时状态为准。
- 参考文档：
  - [火山方舟 DeepSeek V4.1 Flash](https://docs.volcengine.com/docs/ark/deepseek-v4-1-flash?lang=zh)
  - [火山方舟 Seedream 5.0 Pro / Flash](https://docs.volcengine.com/docs/ark/seedream-5-0-pro?lang=zh)
  - [火山方舟图片生成 API](https://docs.volcengine.com/docs/ark/image-generation-api?lang=zh)
