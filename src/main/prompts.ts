import fs from 'node:fs'
import path from 'node:path'
import type { Character, Project, Scene, Shot, VideoPromptModel } from '@shared/types'
import { resolveVideoPromptModel, videoPromptModelMeta } from '../shared/promptModels'

const skillCache = new Map<string, string>()

function loadSkill(folder: string): string {
  const cached = skillCache.get(folder)
  if (cached) return cached
  const resourcesRoot = (process as unknown as { resourcesPath?: string }).resourcesPath
  const candidates = [
    process.env.DAWN_SKILLS_DIR ? path.resolve(process.env.DAWN_SKILLS_DIR, folder, 'SKILL.md') : '',
    resourcesRoot ? path.join(resourcesRoot, 'skills', folder, 'SKILL.md') : '',
    path.join(process.cwd(), 'skills', folder, 'SKILL.md'),
    path.join(process.cwd(), '..', 'skills', folder, 'SKILL.md')
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const content = fs.readFileSync(candidate, 'utf8')
      skillCache.set(folder, content)
      return content
    }
  }
  throw new Error(`缺少提示词 skill 文件：skills/${folder}/SKILL.md（已查找 ${candidates.join('、')}）`)
}

export interface ChatMessage {
  role: 'system' | 'user'
  content: string
}

const SCREENPLAY_SYSTEM = `你是“破晓”创作工作室的资深电影编剧、导演与视觉策划。
你的任务是把用户的一句创意或一段材料，发展成可直接进入制作流程的短片剧本，并提取其中真正会出现在画面里的角色与场景。
写作要求：
1. 叙事完整，有清晰的起承转合、人物动机和情绪落点，不要写成散文或项目提案。
2. 剧本必须使用可执行的中文标准剧本格式：场次标题（内/外景、地点、日/夜）、动作描述、角色名与对白；避免空泛的形容词。
3. 只创造制作所需的角色与场景，角色 2-5 个、场景 2-5 个，合并重复功能的人物与地点。
4. 视觉设定必须能被摄影和美术执行：写清年代、地域、光线、色彩、材质、镜头气质。
5. 输出严格 JSON，不要 Markdown 代码块，不要解释，不要额外文字。

JSON 结构：
{
  "title": "片名",
  "logline": "一句话故事",
  "synopsis": "300字以内故事梗概",
  "genre": "类型",
  "tone": "情绪基调",
  "theme": "主题",
  "visualStyle": "完整视觉风格设定",
  "script": "标准格式的完整中文剧本，包含场次、动作与对白",
  "characters": [
    {
      "name": "角色名",
      "role": "主角/配角/功能性角色",
      "gender": "性别",
      "age": "年龄或年龄段",
      "oneLine": "一句话人物定位",
      "description": "人物小传与在故事中的作用",
      "personality": "性格",
      "appearance": "可被画出来的外貌、服装、体态与标志性细节",
      "motivation": "核心欲望",
      "arc": "人物弧光"
    }
  ],
  "scenes": [
    {
      "name": "场景名",
      "type": "内景/外景",
      "description": "场景在故事中的功能与画面内容",
      "time": "日/夜/黄昏等",
      "atmosphere": "氛围与情绪",
      "location": "地点"
    }
  ]
}`

const STORYBOARD_SYSTEM = `你是“破晓”创作工作室的分镜导演。
你会收到一个完整短片剧本、目标时长、画幅和视觉设定。请把剧本拆成可以直接拍摄和生成视频的分镜表。
要求：
1. 每一镜只描述一个连续画面，不要在一镜里塞入多个时间跳跃。
2. 镜头时长必须根据每镜的动作、对白和信息量逐镜分配：单镜 4-8 秒的整数，所有镜头时长之和必须等于或非常接近目标时长。禁止机械地把所有镜头都写成 5 秒；快慢镜头要交错，相邻镜头应有节奏变化。
3. 景别、机位、运动、光线、动作、对白、声音、转场必须具体；优先用画面讲故事，避免用旁白解释。
4. 每个镜头 description 要写“观众看到的这一帧”：主体位置、环境、前中后景、光线方向、色彩关系、构图重心。
5. 输出严格 JSON，不要 Markdown 代码块，不要解释。

JSON 结构：
{
  "totalDuration": 90,
  "styleNote": "全片视觉连续性说明",
  "notes": "分镜执行备注",
  "shots": [
    {
      "number": 1,
      "title": "镜头标题",
      "sceneName": "对应场景名（必须来自剧本场景列表）",
      "shotSize": "大远景/远景/全景/中景/中近景/近景/特写/大特写",
      "cameraAngle": "平视/俯拍/仰拍/斜角/主观视角等",
      "cameraMove": "固定/横移/推近/拉远/跟拍/升降/手持等",
      "duration": 6,
      "description": "这一帧的画面内容与构图",
      "action": "镜头内的动作与时间变化",
      "dialogue": "本镜对白，没有则空字符串",
      "sound": "环境声/音效/音乐提示",
      "transition": "与下一镜的连接方式"
    }
  ]
}`

const ASSET_PROMPT_SYSTEM = `你是“破晓”创作工作室的视觉概念设计师，为电影角色与场景制作 Seedream 参考图提示词。
要求：
1. 只输出简体中文提示词，不要夹杂英文描述；镜头、光线、材质、画质等术语也全部用中文表达。提示词应具有电影级摄影指导的精度：主体、外观、服装、材质、姿态、环境、光线、镜头、色彩、景深、画质。
2. 角色参考图要求：单人、全身或三分之二身、自然站姿、中性表情、纯净浅灰摄影棚背景、均匀柔光、服装与道具细节清晰、无遮挡、无文字、无品牌标识。要突出可复用的身份特征。
3. 场景参考图要求：无人物的环境场景板、空间结构清楚、前中后景层次、光线方向明确、电影感构图、无文字、无标识。
4. 不要提及任何具体真人姓名或受版权保护的角色。不要写“杰作”“8K”等空泛堆砌词。
5. 输出严格 JSON：{"prompt":"..."}，不要 Markdown 代码块。

角色或场景资料、影片视觉风格会一并提供。把资料转化成画面，而不是复述资料。`

const VIDEO_PROMPT_COMMON = `你是“破晓”创作工作室的 AI 视频导演。你会收到一个分镜镜头、该镜头实际可用的角色/场景参考图，以及全片视觉设定。
请按用户指定的目标模型官方模板，为这一镜写出可直接提交给视频模型的提示词。

通用要求：
1. 一次只写一个连续镜头，不切换场景，不写剪辑点；动作必须在该镜 duration（4-8 秒）内完成。
2. 只使用【本镜参考素材】中真实提供、且标记为有参考图的素材；不要把未提供的资产写成参考图。
3. 画面描述必须具体、可拍：主体、外观、服装、动作、环境、光线、色彩、景别、机位、运镜与落幅。不要用空泛的“电影感”“高级感”代替摄影语言。
4. 不要生成字幕、文字、Logo、水印；不要把分镜标题、镜头编号、制作备注写进提示词正文。
5. 严格遵循下方对应模型的创作规范。官方字段名、顺序、参考标签、时间写法不得改动；如通用要求与官方模板冲突，以官方模板为准。
6. **镜头衔接是硬约束**：前后镜头必须像同一次实拍连续拍摄，画面自然衔接、主体不穿帮。每镜开头要承接上一镜结尾的画面状态（人物位置、朝向、姿态、道具、光线、景别、轴线），结尾要为下一镜留下可承接的状态；全片造型、道具、光源、场景布局保持一致，禁止镜像翻转与凭空出现/消失。批量生成时必须逐镜与相邻镜头互相核对，接不上就重写。
7. 只输出严格 JSON，不要 Markdown 代码块，不要解释，不要输出 JSON 之外的任何文字。`

const SEEDANCE_CONTRACT = `【Seedance 2.0 输出契约】
每个镜头只返回一个 videoPrompt 字符串，按 Seedance 2.0 进阶公式自然成段，不要分标题、不要分点。保留原镜 id 与 number。
negativePrompt 只写具体视觉风险，例如“多人、换脸、手部畸形、文字、水印、画面抖动、过度锐化”。
JSON：
{"shots":[{"id":"原镜头id","number":1,"videoPrompt":"...","negativePrompt":"..."}]}`

const SEEDANCE_25_CONTRACT = `【Seedance 2.5 输出契约】
每个镜头返回以下字段，由应用组装成官方五段结构。字段内不要重复写【素材对照】等一级标题。
- materialMap：每条素材一行，说明“图片N 是什么、参考什么部分、在本镜中的用途”；没有参考图时写“无参考图，按文本描述生成”。
- overview：一句话概述，写“主体 + 地点 + 事件 + 题材/风格 + 特殊运镜”。
- timeline：只写连续时间轴，每行“0s-2s：画面/动作/运镜/焦点/声音”，区间必须连续并覆盖本镜 duration。
- continuity：全片统一的机位、景别、色彩、材质、声音与氛围。
- constraints：负向控制，例如“不要字幕，不要任何文字、Logo、水印；避免多人、换脸、手部畸形、画面抖动”。
- negativePrompt：给应用保存的简短负向标签，可留空。
JSON：
{"shots":[{"id":"原镜头id","number":1,"materialMap":"...","overview":"...","timeline":"0s-2s：...\\n2s-5s：...","continuity":"...","constraints":"...","negativePrompt":"..."}]}`

const MINIMAX_CONTRACT = `【MiniMax H3 输出契约】
先根据【本镜参考素材】判定模式：有实际参考图时 mode 为 ref2va，没有实际参考图时为 t2va。
- ref2va：返回 subjectDefinitions、summary、retentionAnalysis、detailedDescription、overallSoundscape、nonDiegeticMusic。summary 必须以 [reference generation] 开头。detailedDescription 只写 [Shot 1]，第一镜不加时间戳。正文用英文，台词保留中文并写成 <d>[Chinese] 原文</d>。
- t2va：返回 integratedMultimodalDescription、overallSoundscape、nonDiegeticMusic；不要写 subjectDefinitions 或参考标签。
- nonDiegeticMusic 没有配乐时写 N/A。
- H3 不使用 negativePrompt，字段留空字符串。
JSON：
{"shots":[{"id":"原镜头id","number":1,"mode":"ref2va|t2va","subjectDefinitions":"...","summary":"...","retentionAnalysis":"...","detailedDescription":"...","integratedMultimodalDescription":"...","overallSoundscape":"...","nonDiegeticMusic":"...","negativePrompt":""}]}`

export interface GeneratedVideoShot {
  id?: string
  number?: number
  videoPrompt?: string
  negativePrompt?: string
  materialMap?: string
  overview?: string
  timeline?: string
  continuity?: string
  constraints?: string
  mode?: 'ref2va' | 't2va'
  subjectDefinitions?: string
  summary?: string
  retentionAnalysis?: string
  detailedDescription?: string
  integratedMultimodalDescription?: string
  overallSoundscape?: string
  nonDiegeticMusic?: string
}

function videoPromptSystem(model: VideoPromptModel): ChatMessage {
  const meta = videoPromptModelMeta(model)
  const skill = loadSkill(
    model === 'minimax-h3' ? 'minimax-h3-video-prompt' : 'seedance-video-prompt'
  )
  const contract = model === 'minimax-h3'
    ? MINIMAX_CONTRACT
    : model === 'seedance-2.5'
      ? SEEDANCE_25_CONTRACT
      : SEEDANCE_CONTRACT
  return {
    role: 'system',
    content: [
      VIDEO_PROMPT_COMMON,
      `【本次目标模型】${meta.label}（${meta.vendor}）｜语言：${meta.language}｜结构：${meta.structure}`,
      skill,
      contract
    ].join('\n\n')
  }
}

function cleanBlock(value: unknown, header?: string): string {
  let text = String(value || '').trim()
  if (!text) return ''
  if (header) {
    text = text.replace(new RegExp(`^${header}\\s*[:：]?\\s*`, 'i'), '').trim()
  }
  return text
}

export function composeVideoPrompt(
  model: VideoPromptModel,
  item: GeneratedVideoShot,
  hasReferencePictures = false
): { videoPrompt: string; negativePrompt?: string } {
  const raw = cleanBlock(item.videoPrompt)

  if (model === 'seedance-2.0') {
    return {
      videoPrompt: raw,
      negativePrompt: cleanBlock(item.negativePrompt)
    }
  }

  if (model === 'seedance-2.5') {
    const materialMap = cleanBlock(item.materialMap, '【素材对照】')
    const overview = cleanBlock(item.overview, '【一句话概述】')
    const timeline = cleanBlock(item.timeline, '【镜头时间轴】')
    const continuity = cleanBlock(item.continuity, '【贯穿设定】')
    const constraints = cleanBlock(item.constraints, '【负向控制】')
    if (!timeline && raw) {
      return { videoPrompt: raw, negativePrompt: cleanBlock(item.negativePrompt) }
    }
    const sections = [
      materialMap ? `【素材对照】\n${materialMap}` : '',
      overview ? `【一句话概述】\n${overview}` : '',
      timeline ? `【镜头时间轴】\n${timeline}` : '',
      continuity ? `【贯穿设定】\n${continuity}` : '',
      constraints ? `【负向控制】\n${constraints}` : ''
    ].filter(Boolean)
    return {
      videoPrompt: sections.join('\n\n'),
      negativePrompt: cleanBlock(item.negativePrompt)
    }
  }

  const soundscape = cleanBlock(item.overallSoundscape, 'overall_soundscape:')
  const music = cleanBlock(item.nonDiegeticMusic, 'non_diegetic_music:')
  if (hasReferencePictures) {
    const subjects = cleanBlock(item.subjectDefinitions, 'subject_definitions:')
    const summary = cleanBlock(item.summary, 'summary:')
    const retention = cleanBlock(item.retentionAnalysis, 'retention_analysis:')
    const detail = cleanBlock(item.detailedDescription, 'detailed_description:')
    if (subjects && summary && retention && detail) {
      return {
        videoPrompt: [
          `subject_definitions:\n${subjects}`,
          `summary:\n${summary}`,
          `retention_analysis:\n${retention}`,
          `detailed_description:\n${detail}`,
          `overall_soundscape:\n${soundscape}`,
          `non_diegetic_music:\n${music || 'N/A'}`
        ].join('\n\n')
      }
    }
  }
  const integrated = cleanBlock(item.integratedMultimodalDescription, 'integrated_multimodal_description:')
  if (integrated) {
    return {
      videoPrompt: [
        `integrated_multimodal_description:\n${integrated}`,
        `overall_soundscape:\n${soundscape}`,
        `non_diegetic_music:\n${music || 'N/A'}`
      ].join('\n\n')
    }
  }
  return { videoPrompt: raw }
}

interface ShotReference {
  id: string
  kind: 'character' | 'scene'
  name: string
  appearance: string
  description: string
  hasReference: boolean
  pictureLabel: string
}

export function shotReferences(project: Project, shot: Shot, model: VideoPromptModel): ShotReference[] {
  const characters = project.script?.characters || []
  const scenes = project.script?.scenes || []
  const text = `${shot.description || ''} ${shot.action || ''} ${shot.dialogue || ''}`
  let selectedCharacters = characters.filter((character) => shot.characterIds?.includes(character.id))
  if (!selectedCharacters.length) {
    selectedCharacters = characters.filter((character) => text.includes(character.name))
  }
  const scene =
    scenes.find((item) => item.id === shot.sceneId) ||
    scenes.find((item) => item.name === shot.sceneName) ||
    scenes.find((item) => text.includes(item.name))

  const selected: Array<{ id: string; kind: 'character' | 'scene'; name: string; appearance: string; description: string; imagePath?: string }> = []
  for (const character of selectedCharacters) {
    selected.push({
      id: character.id,
      kind: 'character',
      name: character.name,
      appearance: character.appearance || '',
      description: character.description || '',
      imagePath: character.imagePath
    })
  }
  if (scene) {
    selected.push({
      id: scene.id,
      kind: 'scene',
      name: scene.name,
      appearance: scene.atmosphere || '',
      description: `${scene.location || ''}｜${scene.description || ''}`,
      imagePath: scene.imagePath
    })
  }

  let pictureIndex = 0
  return selected.map((item) => {
    const hasReference = Boolean(item.imagePath)
    if (hasReference) pictureIndex += 1
    return {
      id: item.id,
      kind: item.kind,
      name: item.name,
      appearance: item.appearance,
      description: item.description,
      hasReference,
      pictureLabel: hasReference
        ? model === 'minimax-h3'
          ? `<Picture ${pictureIndex}>`
          : `图片${pictureIndex}`
        : ''
    }
  })
}

function shotPayload(project: Project, shot: Shot, model: VideoPromptModel): Record<string, unknown> {
  return {
    id: shot.id,
    number: shot.number,
    title: shot.title,
    sceneName: shot.sceneName,
    shotSize: shot.shotSize,
    cameraAngle: shot.cameraAngle,
    cameraMove: shot.cameraMove,
    duration: shot.duration,
    description: shot.description,
    action: shot.action,
    dialogue: shot.dialogue,
    sound: shot.sound,
    transition: shot.transition,
    references: shotReferences(project, shot, model)
  }
}

function neighborAnchors(project: Project, target: Shot): string[] {
  const shots = project.storyboard?.shots || []
  const index = shots.findIndex((shot) => shot.id === target.id)
  if (index < 0) return []
  const pick = (shot: Shot | undefined, label: string): string => {
    if (!shot) return `${label}：无（本镜是首镜/末镜）`
    const prompt = (shot.videoPrompt || '').trim()
    const negative = (shot.negativePrompt || '').trim()
    const lines = [
      `${label}·镜头 ${shot.number}${shot.title ? `《${shot.title}》` : ''}｜${shot.shotSize}｜${shot.duration}s｜${shot.transition}`,
      prompt ? `已写提示词（结尾状态以此为准）：${prompt.slice(0, 600)}` : '尚未写提示词，只按分镜描述衔接。',
      negative ? `负向控制：${negative.slice(0, 200)}` : ''
    ].filter(Boolean)
    return lines.join('\n')
  }
  return [
    '【相邻镜头衔接锚点（硬约束：本镜必须与前后镜连得上）】',
    pick(shots[index - 1], '上一镜'),
    pick(shots[index + 1], '下一镜'),
    '要求：本镜开头承接上一镜结尾的人物位置、朝向、姿态、手中道具、光线与景别；本镜结尾为下一镜留下可承接的状态。造型、道具、光源、场景布局与轴线不得跳变，禁止镜像翻转或主体凭空出现/消失。'
  ]
}

function promptUserContent(project: Project, shots: Shot[], model: VideoPromptModel, target?: Shot): string {
  const meta = videoPromptModelMeta(model)
  const storyboard = project.storyboard?.shots || []
  const allShots = target ? storyboard : shots
  const referenceLines = target
    ? [`【本镜参考素材】`, JSON.stringify(shotReferences(project, target, model), null, 2)]
    : [
        '【本镜参考素材】',
        JSON.stringify(
          allShots.map((shot) => ({ shotId: shot.id, references: shotReferences(project, shot, model) })),
          null,
          2
        )
      ]
  return [
    `【提示词适配模型】${meta.label}｜${meta.structure}｜${meta.language}`,
    `全片视觉风格：${project.script?.visualStyle || project.style}`,
    `画幅：${project.ratio}；全片目标时长：${project.duration} 秒`,
    '',
    ...referenceLines,
    '',
    '【分镜表（仅供连续性与镜头信息参考）】',
    '注意：每个镜头的 duration 是独立时长，不要统一成固定值；动作量必须与时长匹配。',
    JSON.stringify(
      target ? [shotPayload(project, target, model)] : allShots.map((shot) => shotPayload(project, shot, model)),
      null,
      2
    ),
    '',
    target
      ? '【本次只重写这一镜】不要改写其他镜头；输出 JSON 的 shots 数组只包含这一镜。'
      : '请为分镜表中的每一个镜头各生成一条提示词，保留原镜 id 和 number，不要遗漏；相邻镜头必须互相衔接，不得穿帮。',
    ...(target ? ['', ...neighborAnchors(project, target)] : [])
  ].join('\n')
}

export function scriptMessages(project: Project): ChatMessage[] {
  const duration = project.duration || 90
  return [
    { role: 'system', content: SCREENPLAY_SYSTEM },
    {
      role: 'user',
      content: [
        '请根据以下创作需求完成剧本与角色、场景设定。',
        `项目名称：${project.name}`,
        `原始创意：${project.idea || '（未填写，请根据项目名与风格自行构思一个完整故事）'}`,
        `目标时长：约 ${duration} 秒`,
        `画幅比例：${project.ratio}`,
        `视觉风格：${project.style}`,
        `目标受众：${project.audience}`,
        `补充要求：${project.brief || '无'}`,
        '请确保剧本中的每个场景都对应列表中的一个场景，每个有台词或有动作的角色都出现在角色列表中。'
      ].join('\n')
    }
  ]
}

export function storyboardMessages(project: Project): ChatMessage[] {
  const script = project.script
  const targetShots = project.duration <= 60 ? 8 : project.duration <= 120 ? 12 : 16
  return [
    { role: 'system', content: STORYBOARD_SYSTEM },
    {
      role: 'user',
      content: [
        `目标时长：${project.duration} 秒`,
        `画幅比例：${project.ratio}`,
        `视觉风格：${project.style}`,
        `建议镜头数量：约 ${targetShots} 镜（可根据叙事节奏调整，但总时长必须匹配）`,
        '',
        '【完整剧本】',
        script?.script || project.idea,
        '',
        '【角色列表】',
        (script?.characters || []).map((c) => `${c.name}：${c.oneLine}；${c.appearance}`).join('\n'),
        '',
        '【场景列表】',
        (script?.scenes || []).map((s) => `${s.name}（${s.type}·${s.time}）：${s.description}`).join('\n')
      ].join('\n')
    }
  ]
}

export function assetPromptMessages(
  project: Project,
  targetType: 'character' | 'scene',
  targetId: string
): ChatMessage[] {
  const script = project.script
  if (!script) throw new Error('请先完成剧本创作。')
  const target =
    targetType === 'character'
      ? script.characters.find((character) => character.id === targetId)
      : script.scenes.find((scene) => scene.id === targetId)
  if (!target) throw new Error('未找到需要生成提示词的角色或场景')
  const content =
    targetType === 'character'
      ? [
          `资产类型：角色参考图`,
          `角色名：${(target as Character).name}`,
          `定位：${(target as Character).role}`,
          `性别年龄：${(target as Character).gender} / ${(target as Character).age}`,
          `一句话：${(target as Character).oneLine}`,
          `人物小传：${(target as Character).description}`,
          `性格：${(target as Character).personality}`,
          `外貌服装：${(target as Character).appearance}`,
          `核心欲望：${(target as Character).motivation}`,
          `人物弧光：${(target as Character).arc}`,
          `全片视觉风格：${script?.visualStyle || project.style}`,
          '请生成一张角色定妆参考图提示词。'
        ].join('\n')
      : [
          `资产类型：场景参考图`,
          `场景名：${(target as Scene).name}`,
          `内/外景：${(target as Scene).type}`,
          `时间：${(target as Scene).time}`,
          `地点：${(target as Scene).location}`,
          `场景描述：${(target as Scene).description}`,
          `氛围：${(target as Scene).atmosphere}`,
          `全片视觉风格：${script?.visualStyle || project.style}`,
          '请生成一张无人物的场景概念图提示词。'
        ].join('\n')
  return [
    { role: 'system', content: ASSET_PROMPT_SYSTEM },
    { role: 'user', content }
  ]
}

export function videoPromptMessages(project: Project): ChatMessage[] {
  const model = resolveVideoPromptModel(project.promptModel)
  const shots = project.storyboard?.shots || []
  return [
    videoPromptSystem(model),
    { role: 'user', content: promptUserContent(project, shots, model) }
  ]
}

export function videoPromptForShotMessages(project: Project, shotId: string): ChatMessage[] {
  const model = resolveVideoPromptModel(project.promptModel)
  const shot = (project.storyboard?.shots || []).find((item) => item.id === shotId)
  if (!shot) throw new Error('未找到需要生成视频提示词的镜头。')
  return [
    videoPromptSystem(model),
    { role: 'user', content: promptUserContent(project, [shot], model, shot) }
  ]
}
