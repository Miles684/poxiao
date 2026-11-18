import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import type {
  Asset,
  Character,
  ImageGenerateInput,
  ImageGenerateResult,
  Project,
  Scene,
  Shot,
  StoryboardData,
  TestArkResult,
  VideoPromptsInput
} from '@shared/types'
import { resolveVideoPromptModel } from '../shared/promptModels'
import { EnvService } from './env'
import { Store, normalizeShot, now, uid } from './store'
import {
  assetPromptMessages,
  composeVideoPrompt,
  scriptMessages,
  shotReferences,
  storyboardMessages,
  videoPromptForShotMessages,
  videoPromptMessages,
  type ChatMessage,
  type GeneratedVideoShot
} from './prompts'

export class ArkError extends Error {
  status?: number
  code?: string
  constructor(message: string, status?: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface ChatOptions {
  temperature?: number
  maxTokens?: number
  reasoning?: 'none' | 'low' | 'high' | 'max'
  jsonMode?: boolean
}

export class ArkService {
  private env: EnvService
  private store: Store

  constructor(env: EnvService, store: Store) {
    this.env = env
    this.store = store
  }

  private config() {
    return this.env.read()
  }

  private headers(): Record<string, string> {
    const cfg = this.config()
    if (!cfg.apiKey) throw new ArkError('尚未配置火山方舟 API Key，请到「设置 · 模型管理」中填写。')
    return {
      Authorization: `Bearer ${cfg.apiKey}`,
      'Content-Type': 'application/json'
    }
  }

  async test(): Promise<TestArkResult> {
    const start = Date.now()
    try {
      await this.chat(
        [
          { role: 'system', content: '你是连接测试助手。' },
          { role: 'user', content: '只回复 OK 两个字母。' }
        ],
        { temperature: 0, maxTokens: 32, reasoning: 'none', jsonMode: false }
      )
      return { ok: true, message: '火山方舟连接正常', latencyMs: Date.now() - start }
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : '连接失败',
        latencyMs: Date.now() - start
      }
    }
  }

  async chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    const cfg = this.config()
    const send = async (jsonMode: boolean): Promise<Response> => {
      const body: Record<string, unknown> = {
        model: cfg.chatModel,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 12000
      }
      if (jsonMode) body.response_format = { type: 'json_object' }
      if (options.reasoning) body.reasoning_effort = options.reasoning
      try {
        return await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: this.headers(),
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(300_000)
        })
      } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') {
          throw new ArkError('模型响应超时，请稍后重试。')
        }
        throw new ArkError(`无法连接火山方舟：${error instanceof Error ? error.message : '网络错误'}`)
      }
    }

    const wantsJson = options.jsonMode !== false
    let response = await send(wantsJson)
    let raw = await response.text()
    if (!response.ok && wantsJson && response.status === 400 && /response_format|json/i.test(raw)) {
      response = await send(false)
      raw = await response.text()
    }
    if (!response.ok) {
      throw new ArkError(arkErrorMessage(raw, response.status), response.status)
    }
    let json: {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>
      error?: { message?: string }
    }
    try {
      json = JSON.parse(raw)
    } catch {
      throw new ArkError('火山方舟返回了无法解析的数据。')
    }
    const content = json.choices?.[0]?.message?.content
    const text = typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((part) => part.text || '').join('')
        : ''
    if (!text.trim()) throw new ArkError('模型没有返回文本内容，请检查模型配置。')
    return text
  }

  private async chatJSON<T>(messages: ChatMessage[], options?: ChatOptions): Promise<T> {
    const text = await this.chat(messages, options)
    return parseJSON<T>(text)
  }

  async generateScript(projectId: string): Promise<Project> {
    const project = await this.getProject(projectId)
    if (!project.idea.trim()) throw new ArkError('请先填写你的创意或故事想法。')
    const json = await this.chatJSON<Partial<Project['script']>>(scriptMessages(project), {
      temperature: 0.82,
      maxTokens: 14000,
      reasoning: 'high'
    })
    const script = normalizeScript(json, project)
    const hadDownstream = Boolean(project.storyboard) || (project.completedSteps || []).some((step) => step > 1)
    return this.store.updateProject(projectId, {
      script,
      status: 'writing',
      currentStep: 1,
      completedSteps: [1],
      ...(hadDownstream
        ? {
            storyboard: undefined,
            finalVideoPath: undefined,
            finalVideoAssetId: undefined
          }
        : {})
    })
  }

  async generateStoryboard(projectId: string): Promise<Project> {
    const project = await this.getProject(projectId)
    if (!project.script) throw new ArkError('请先完成第一步的剧本创作。')
    const json = await this.chatJSON<{
      totalDuration?: number
      styleNote?: string
      notes?: string
      shots?: Array<Partial<Shot> & { number?: number }>
    }>(storyboardMessages(project), {
      temperature: 0.65,
      maxTokens: 12000,
      reasoning: 'high'
    })
    if (!json.shots?.length) throw new ArkError('模型没有返回有效的分镜，请重试。')
    const scenes = project.script.scenes
    const characters = project.script.characters
    const shots: Shot[] = json.shots
      .slice(0, 48)
      .map((raw, index) => {
        const scene = findScene(scenes, raw.sceneName || '')
        const base = normalizeShot({
          ...(raw as Shot),
          id: uid('shot'),
          number: index + 1,
          title: raw.title || `镜头 ${index + 1}`,
          sceneName: scene?.name || raw.sceneName || project.script?.scenes[0]?.name || '主场景',
          sceneId: scene?.id,
          characterIds: findCharacterIds(characters, `${raw.description || ''} ${raw.action || ''} ${raw.dialogue || ''}`),
          referenceAssetIds: []
        })
        return base
      })
    const totalDuration = shots.reduce((sum, shot) => sum + shot.duration, 0)
    const storyboard: StoryboardData = {
      shots,
      totalDuration,
      styleNote: String(json.styleNote || project.script.visualStyle || ''),
      notes: String(json.notes || ''),
      createdAt: now()
    }
    return this.store.updateProject(projectId, {
      storyboard,
      status: 'storyboard',
      currentStep: 2,
      completedSteps: [1, 2],
      finalVideoPath: undefined,
      finalVideoAssetId: undefined,
      videoSettings: {
        ...project.videoSettings,
        ratio: project.ratio || project.videoSettings.ratio,
        model: project.videoSettings.model
      }
    })
  }

  async generateAssetPrompt(
    projectId: string,
    targetType: 'character' | 'scene',
    targetId: string
  ): Promise<{ project: Project; prompt: string; asset: Asset }> {
    const project = await this.getProject(projectId)
    if (!project.script) throw new ArkError('请先完成剧本创作。')
    const messages = assetPromptMessages(project, targetType, targetId)
    const json = await this.chatJSON<{ prompt?: string }>(messages, {
      temperature: 0.55,
      maxTokens: 1800,
      reasoning: 'low'
    })
    let prompt = String(json.prompt || '').trim()
    if (!prompt) throw new ArkError('模型没有返回有效的提示词。')
    prompt = await this.localizePrompt(prompt)
    const name =
      targetType === 'character'
        ? project.script.characters.find((character) => character.id === targetId)?.name
        : project.script.scenes.find((scene) => scene.id === targetId)?.name
    if (!name) throw new ArkError('未找到对应的角色或场景。')

    const asset = await this.store.addAsset({
      projectId,
      categoryId: 'cat_prompt',
      name: `${name} · 绘图提示词`,
      kind: 'prompt',
      prompt,
      source: 'ark',
      targetType,
      targetId
    })

    const next = await this.store.mutateProject(projectId, (current) => {
      if (!current.script) throw new ArkError('请先完成剧本创作。')
      const target =
        targetType === 'character'
          ? current.script.characters.find((character) => character.id === targetId)
          : current.script.scenes.find((scene) => scene.id === targetId)
      if (!target) throw new ArkError('未找到对应的角色或场景。')
      target.prompt = prompt
      target.status = target.imagePath ? 'image' : 'prompt'
      current.status = 'visual'
    })
    return { project: next, prompt, asset }
  }

  async localizeAssetPrompt(
    projectId: string,
    targetType: 'character' | 'scene',
    targetId: string
  ): Promise<{ project: Project; prompt: string }> {
    const project = await this.getProject(projectId)
    if (!project.script) throw new ArkError('请先完成剧本创作。')
    const target =
      targetType === 'character'
        ? project.script.characters.find((character) => character.id === targetId)
        : project.script.scenes.find((scene) => scene.id === targetId)
    if (!target) throw new ArkError('未找到对应的角色或场景。')
    const prompt = String(target.prompt || '').trim()
    if (!prompt || !/[A-Za-z]{2,}/.test(prompt)) return { project, prompt }
    const localized = await this.localizePrompt(prompt)
    if (localized === prompt) return { project, prompt }
    const next = await this.store.updateScriptTarget(projectId, targetType, targetId, {
      prompt: localized
    })
    // 历史资产里也可能保存着英文提示词，一并替换，避免资产库继续显示旧内容。
    const promptAssets = this.store
      .get()
      .assets.filter(
        (asset) =>
          asset.projectId === projectId &&
          asset.kind === 'prompt' &&
          asset.targetType === targetType &&
          asset.targetId === targetId
      )
    for (const asset of promptAssets) {
      try {
        await this.store.updateAsset(asset.id, { prompt: localized })
      } catch {
        // 资产可能在本地化期间被删除，不影响角色/场景本身的提示词更新。
      }
    }
    return { project: next, prompt: localized }
  }

  async generateVideoPrompts(input: VideoPromptsInput): Promise<Project> {
    const project = await this.getProject(input.projectId)
    if (!project.storyboard?.shots.length) throw new ArkError('请先完成第二步的分镜设计。')
    const promptModel = resolveVideoPromptModel(project.promptModel)
    const json = await this.chatJSON<{ shots?: GeneratedVideoShot[] }>(videoPromptMessages(project), {
      temperature: 0.55,
      maxTokens: 12000,
      reasoning: 'low'
    })
    if (!json.shots?.length) throw new ArkError('模型没有返回有效的视频提示词。')
    const byId = new Map(json.shots.map((shot) => [shot.id, shot]))
    const byNumber = new Map(json.shots.map((shot) => [Number(shot.number), shot]))
    const next = await this.store.mutateProject(input.projectId, (current) => {
      if (!current.storyboard) throw new ArkError('请先完成第二步的分镜设计。')
      current.storyboard.shots = current.storyboard.shots.map((shot) => {
        const item = byId.get(shot.id) || byNumber.get(shot.number)
        const hasReferences = shotReferences(current, shot, promptModel).some((ref) => ref.hasReference)
        const generated = item ? composeVideoPrompt(promptModel, item, hasReferences) : null
        const characters = current.script?.characters || []
        const scenes = current.script?.scenes || []
        return normalizeShot({
          ...shot,
          videoPrompt: generated?.videoPrompt || shot.videoPrompt,
          negativePrompt:
            promptModel === 'minimax-h3'
              ? shot.negativePrompt
              : generated?.negativePrompt || shot.negativePrompt,
          characterIds: shot.characterIds?.length
            ? shot.characterIds
            : findCharacterIds(characters, `${shot.description} ${shot.action} ${shot.dialogue}`),
          sceneId: shot.sceneId || findScene(scenes, shot.sceneName || '')?.id
        })
      })
      current.completedSteps = Array.from(
        new Set([...(current.completedSteps || []), 4])
      ) as Project['completedSteps']
      current.status = 'visual'
    })
    const promptText = (next.storyboard?.shots || [])
      .map((shot) => `镜头 ${shot.number} · ${shot.title}\n${shot.videoPrompt}`)
      .join('\n\n')
    await this.store.addAsset({
      projectId: project.id,
      categoryId: 'cat_prompt',
      name: `${project.name} · 分镜视频提示词`,
      kind: 'prompt',
      prompt: promptText,
      source: 'ark',
      targetType: 'project',
      targetId: project.id
    })
    return next
  }

  async generateVideoPrompt(projectId: string, shotId: string): Promise<{ project: Project; prompt: string }> {
    const project = await this.getProject(projectId)
    if (!project.storyboard?.shots.length) throw new ArkError('请先完成第二步的分镜设计。')
    const promptModel = resolveVideoPromptModel(project.promptModel)
    const json = await this.chatJSON<{ shots?: GeneratedVideoShot[] }>(
      videoPromptForShotMessages(project, shotId),
      {
        temperature: 0.55,
        maxTokens: 4200,
        reasoning: 'low'
      }
    )
    const item = json.shots?.[0]
    if (!item) throw new ArkError('模型没有返回有效的视频提示词。')
    const shot = project.storyboard.shots.find((candidate) => candidate.id === shotId)
    if (!shot) throw new ArkError('找不到这个分镜镜头。')
    const hasReferences = shotReferences(project, shot, promptModel).some((ref) => ref.hasReference)
    const generated = composeVideoPrompt(promptModel, item, hasReferences)
    if (!generated.videoPrompt.trim()) throw new ArkError('模型没有返回有效的视频提示词。')
    const prompt = generated.videoPrompt.trim()
    const next = await this.store.updateShot(projectId, shotId, (shot) => {
      shot.videoPrompt = prompt
      if (promptModel !== 'minimax-h3' && generated.negativePrompt) {
        shot.negativePrompt = generated.negativePrompt
      }
    })
    return { project: next, prompt }
  }

  async generateImage(input: ImageGenerateInput): Promise<ImageGenerateResult> {
    const project = await this.getProject(input.projectId)
    if (!project.script) throw new ArkError('请先完成角色与场景设定。')
    const target =
      input.targetType === 'character'
        ? project.script.characters.find((character) => character.id === input.targetId)
        : project.script.scenes.find((scene) => scene.id === input.targetId)
    if (!target) throw new ArkError('未找到需要生成图片的角色或场景。')
    const prompt = input.prompt.trim()
    if (!prompt) throw new ArkError('绘画提示词不能为空。')
    const cfg = this.config()
    const allowedResolutions = ['1K', '1.5K', '2K'] as const
    const resolution = (allowedResolutions as readonly string[]).includes(input.resolution)
      ? (input.resolution as (typeof allowedResolutions)[number])
      : cfg.imageResolution
    const size = imagePixels(input.ratio, resolution)
    let response: Response
    try {
      response = await fetch(`${cfg.baseUrl}/images/generations`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({
          model: cfg.imageModel,
          prompt,
          size,
          response_format: 'url',
          watermark: cfg.imageWatermark
        }),
        signal: AbortSignal.timeout(240_000)
      })
    } catch (error) {
      throw new ArkError(`无法连接 Seedream：${error instanceof Error ? error.message : '网络错误'}`)
    }
    const raw = await response.text()
    if (!response.ok) throw new ArkError(arkErrorMessage(raw, response.status), response.status)
    let json: { data?: Array<{ url?: string; b64_json?: string; output_format?: string }>; error?: { message?: string } }
    try {
      json = JSON.parse(raw)
    } catch {
      throw new ArkError('Seedream 返回了无法解析的数据。')
    }
    const item = json.data?.[0]
    if (!item?.url && !item?.b64_json) throw new ArkError('Seedream 没有返回图片，请稍后重试。')
    const ext = item.output_format === 'jpeg' ? '.jpg' : '.png'
    const filePath = this.store.createAssetPath(project.id, input.targetType === 'character' ? 'characters' : 'scenes', ext)
    if (item.b64_json) {
      await fsp.writeFile(filePath, Buffer.from(item.b64_json, 'base64'))
    } else {
      const imageResponse = await fetch(item.url!, { signal: AbortSignal.timeout(120_000) })
      if (!imageResponse.ok) throw new ArkError('图片下载失败，请重试。')
      const bytes = Buffer.from(await imageResponse.arrayBuffer())
      await fsp.writeFile(filePath, bytes)
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) throw new ArkError('图片保存失败。')

    const asset = await this.store.addAsset({
      projectId: project.id,
      categoryId: input.targetType === 'character' ? 'cat_character' : 'cat_scene',
      name:
        input.targetType === 'character'
          ? `${(target as Character).name} · 角色参考`
          : `${(target as Scene).name} · 场景参考`,
      kind: input.targetType,
      prompt,
      filePath,
      source: 'ark',
      targetType: input.targetType,
      targetId: input.targetId,
      meta: { ratio: input.ratio, resolution: input.resolution, model: cfg.imageModel }
    })

    const next = await this.store.mutateProject(project.id, (current) => {
      if (!current.script) throw new ArkError('请先完成角色与场景设定。')
      const currentTarget =
        input.targetType === 'character'
          ? current.script.characters.find((character) => character.id === input.targetId)
          : current.script.scenes.find((scene) => scene.id === input.targetId)
      if (!currentTarget) throw new ArkError('未找到需要生成图片的角色或场景。')
      currentTarget.prompt = prompt
      currentTarget.imageAssetId = asset.id
      currentTarget.imagePath = filePath
      currentTarget.status = 'image'
      current.completedSteps = Array.from(
        new Set([...(current.completedSteps || []), 3])
      ) as Project['completedSteps']
      current.status = 'visual'
    })
    return { project: next, asset, filePath }
  }

  /**
   * Seedream 目前对中文提示词同样有效，但模型偶尔会沿用英文术语。
   * 统一在返回前做一次中文本地化，确保界面上显示和编辑的都是中文。
   */
  private async localizePrompt(prompt: string): Promise<string> {
    if (!/[A-Za-z]{2,}/.test(prompt)) return prompt
    try {
      const json = await this.chatJSON<{ prompt?: string }>(
        [
          {
            role: 'system',
            content:
              '你是影视视觉提示词的中文本地化编辑。把用户给出的画面提示词完整改写为简体中文，' +
              '保留主体、外观、服装、环境、光线、镜头、色彩、景深和画质信息，' +
              '不要遗漏任何限制条件；不要保留英文单词、英文缩写或英文短语；' +
              '只输出严格 JSON：{"prompt":"..."}，不要 Markdown 代码块。'
          },
          { role: 'user', content: prompt }
        ],
        { temperature: 0.2, maxTokens: 1600, reasoning: 'low' }
      )
      const localized = String(json.prompt || '').trim()
      if (localized && /[\u4e00-\u9fff]/.test(localized)) return localized
    } catch {
      // 本地化失败时保留原始提示词，图片仍可生成，用户也可以手动编辑。
    }
    return prompt
  }

  private async getProject(id: string): Promise<Project> {
    const project = this.store.get().projects.find((item) => item.id === id)
    if (!project) throw new ArkError('项目不存在或已被删除。')
    return project
  }
}

export function parseJSON<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  try {
    return JSON.parse(cleaned) as T
  } catch {
    const first = cleaned.indexOf('{')
    const last = cleaned.lastIndexOf('}')
    if (first >= 0 && last > first) {
      const candidate = cleaned.slice(first, last + 1)
      try {
        return JSON.parse(candidate) as T
      } catch {
        // try repairing common trailing commas
        try {
          return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1')) as T
        } catch {
          // fall through
        }
      }
    }
    throw new ArkError('模型返回的 JSON 格式不完整，请重试或降低创作难度。')
  }
}

function arkErrorMessage(raw: string, status: number): string {
  try {
    const json = JSON.parse(raw) as { error?: { message?: string; code?: string } }
    if (json.error?.message) return `火山方舟：${json.error.message}`
  } catch {
    // ignore
  }
  if (status === 401) return '火山方舟鉴权失败，请检查 API Key。'
  if (status === 404) return '模型不存在或未开通，请检查模型 ID。'
  if (status === 429) return '请求过于频繁或额度不足，请稍后重试。'
  return `火山方舟请求失败（HTTP ${status}）。`
}

function normalizeScript(input: Partial<Project['script']>, project: Project): NonNullable<Project['script']> {
  if (!input || typeof input !== 'object') throw new ArkError('模型没有返回有效的剧本数据。')
  const characters: Character[] = (input.characters || []).slice(0, 12).map((character) => ({
    id: uid('chr'),
    name: String(character?.name || '未命名角色'),
    role: String(character?.role || '主要角色'),
    gender: String(character?.gender || '未设定'),
    age: String(character?.age || '未设定'),
    oneLine: String(character?.oneLine || ''),
    description: String(character?.description || ''),
    personality: String(character?.personality || ''),
    appearance: String(character?.appearance || ''),
    motivation: String(character?.motivation || ''),
    arc: String(character?.arc || ''),
    prompt: '',
    status: 'empty'
  }))
  const scenes: Scene[] = (input.scenes || []).slice(0, 12).map((scene) => ({
    id: uid('scn'),
    name: String(scene?.name || '未命名场景'),
    type: String(scene?.type || '场景'),
    description: String(scene?.description || ''),
    time: String(scene?.time || ''),
    atmosphere: String(scene?.atmosphere || ''),
    location: String(scene?.location || ''),
    prompt: '',
    status: 'empty'
  }))
  if (!characters.length) throw new ArkError('模型没有提取出角色，请重试。')
  if (!scenes.length) throw new ArkError('模型没有提取出场景，请重试。')
  return {
    title: String(input.title || project.name),
    logline: String(input.logline || ''),
    synopsis: String(input.synopsis || ''),
    genre: String(input.genre || ''),
    tone: String(input.tone || ''),
    theme: String(input.theme || ''),
    visualStyle: String(input.visualStyle || project.style),
    script: String(input.script || ''),
    characters,
    scenes,
    createdAt: now()
  }
}

function findScene(scenes: Scene[], name: string): Scene | undefined {
  const text = name.trim().toLowerCase()
  if (!text) return undefined
  return (
    scenes.find((scene) => scene.name.toLowerCase() === text) ||
    scenes.find((scene) => scene.name.toLowerCase().includes(text) || text.includes(scene.name.toLowerCase()))
  )
}

function findCharacterIds(characters: Character[], text: string): string[] {
  return characters
    .filter((character) => character.name && text.includes(character.name))
    .map((character) => character.id)
}

export function imagePixels(ratio: string, resolution: '1K' | '1.5K' | '2K'): string {
  const map: Record<string, Record<string, string>> = {
    '1K': {
      '1:1': '1024x1024',
      '4:3': '1152x864',
      '3:4': '864x1152',
      '16:9': '1424x800',
      '9:16': '800x1424',
      '3:2': '1248x832',
      '2:3': '832x1248',
      '21:9': '1568x672'
    },
    '1.5K': {
      '1:1': '1536x1536',
      '4:3': '1792x1344',
      '3:4': '1344x1792',
      '16:9': '2048x1152',
      '9:16': '1152x2048',
      '3:2': '1872x1248',
      '2:3': '1248x1872',
      '21:9': '2352x1008'
    },
    '2K': {
      '1:1': '2048x2048',
      '4:3': '2368x1776',
      '3:4': '1776x2368',
      '16:9': '2816x1584',
      '9:16': '1584x2816',
      '3:2': '2496x1664',
      '2:3': '1664x2496',
      '21:9': '3136x1344'
    }
  }
  return map[resolution]?.[ratio] || map['2K']['16:9']
}

export function pathExtensionForMime(mime?: string): string {
  if (!mime) return ''
  if (mime.includes('png')) return '.png'
  if (mime.includes('jpeg') || mime.includes('jpg')) return '.jpg'
  if (mime.includes('webp')) return '.webp'
  if (mime.includes('mp4')) return '.mp4'
  if (mime.includes('mpeg')) return '.mp3'
  if (mime.includes('wav')) return '.wav'
  return ''
}

export function assetNameForFile(filePath: string): string {
  return path.basename(filePath).replace(/\.[^.]+$/, '')
}
