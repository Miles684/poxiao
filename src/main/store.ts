import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type {
  AppSettings,
  AppState,
  Asset,
  AssetCategory,
  AssetKind,
  Character,
  Material,
  MaterialKind,
  Project,
  ProjectCreateInput,
  Shot,
  WorkflowStep
} from '@shared/types'
import { DEFAULT_VIDEO_PROMPT_MODEL, resolveVideoPromptModel } from '../shared/promptModels'

export const APP_NAME = '破晓'

export function uid(prefix = ''): string {
  return `${prefix}${prefix ? '_' : ''}${randomUUID()}`
}

export function now(): string {
  return new Date().toISOString()
}

/** 保证同一项目的 updatedAt 严格递增，避免并发响应在毫秒内相同时被旧快照覆盖。 */
function nextTimestamp(previous: string): string {
  const previousMs = Date.parse(previous)
  const nextMs = Math.max(Date.now(), Number.isFinite(previousMs) ? previousMs + 1 : 0)
  return new Date(nextMs).toISOString()
}

export function defaultCategories(): AssetCategory[] {
  const created = now()
  return [
    { id: 'cat_character', name: '角色参考', color: '#C45632', createdAt: created },
    { id: 'cat_scene', name: '场景参考', color: '#45636B', createdAt: created },
    { id: 'cat_storyboard', name: '分镜画面', color: '#8C744A', createdAt: created },
    { id: 'cat_video', name: '分镜视频', color: '#334155', createdAt: created },
    { id: 'cat_prompt', name: '提示词', color: '#74608A', createdAt: created }
  ]
}

export function defaultVideosSettings(): AppSettings['dreamina'] {
  return {
    cliPath: 'dreamina-canvas',
    videoModel: 'seedance_2.0_vip',
    videoRatio: '16:9',
    videoResolution: '720p',
    videoDuration: 5,
    imageModel: 'high_aes_general_v50_flash',
    imageResolution: '2K',
    ffmpegPath: 'ffmpeg'
  }
}

export function defaultAppState(): AppState {
  return {
    projects: [],
    assets: [],
    categories: defaultCategories(),
    materials: [],
    settings: {
      ark: {
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        chatModel: 'deepseek-v4-1-flash-261017',
        imageModel: 'doubao-seedream-5-0-flash-260915',
        imageResolution: '2K',
        imageRatio: '16:9',
        imageWatermark: false,
        hasApiKey: false,
        apiKeyMasked: ''
      },
      dreamina: defaultVideosSettings(),
      lastProjectId: undefined
    }
  }
}

export function createProject(input: ProjectCreateInput): Project {
  const time = now()
  return {
    id: uid('prj'),
    name: input.name.trim() || '未命名项目',
    idea: input.idea.trim(),
    description: '',
    status: 'draft',
    currentStep: 1,
    completedSteps: [],
    ratio: input.ratio || '16:9',
    style: input.style || '电影写实',
    duration: input.duration || 90,
    audience: input.audience || '大众',
    brief: input.brief || '',
    promptModel: DEFAULT_VIDEO_PROMPT_MODEL,
    imageProvider: 'ark',
    dreaminaResources: {},
    videoSettings: {
      model: 'seedance_2.0_vip',
      mode: 'm2v',
      ratio: input.ratio || '16:9',
      resolution: '720p',
      duration: 5,
      promptLanguage: 'zh'
    },
    createdAt: time,
    updatedAt: time
  }
}

export function normalizeProject(project: Project): Project {
  const base = createProject({
    name: project.name || '未命名项目',
    idea: project.idea || '',
    style: project.style || '电影写实',
    ratio: project.ratio || '16:9',
    duration: project.duration || 90,
    audience: project.audience || '大众',
    brief: project.brief || ''
  })
  const merged: Project = {
    ...base,
    ...project,
    dreaminaResources: { ...(project.dreaminaResources || {}) },
    completedSteps: (project.completedSteps || []).filter((n) => n >= 1 && n <= 5) as WorkflowStep[],
    promptModel: resolveVideoPromptModel(project.promptModel),
    imageProvider: project.imageProvider === 'dreamina' ? 'dreamina' : 'ark',
    videoSettings: { ...base.videoSettings, ...(project.videoSettings || {}) }
  }
  if (merged.storyboard) {
    merged.storyboard.shots = (merged.storyboard.shots || []).map((shot) => normalizeShot(shot))
  }
  if (merged.script) {
    merged.script.characters = (merged.script.characters || []).map((character) => ({
      ...character,
      status: character.imagePath ? 'image' : character.prompt ? 'prompt' : 'empty'
    }))
    merged.script.scenes = (merged.script.scenes || []).map((scene) => ({
      ...scene,
      status: scene.imagePath ? 'image' : scene.prompt ? 'prompt' : 'empty'
    }))
  }
  return merged
}

export function normalizeShot(shot: Shot): Shot {
  return {
    id: shot.id || uid('shot'),
    number: Number(shot.number) || 1,
    title: shot.title || `镜头 ${shot.number || 1}`,
    sceneName: shot.sceneName || '主场景',
    sceneId: shot.sceneId,
    shotSize: shot.shotSize || '中景',
    cameraAngle: shot.cameraAngle || '平视',
    cameraMove: shot.cameraMove || '固定机位',
    duration: Number(shot.duration) || 5,
    description: shot.description || '',
    action: shot.action || '',
    dialogue: shot.dialogue || '',
    sound: shot.sound || '环境声',
    transition: shot.transition || '硬切',
    videoPrompt: shot.videoPrompt || '',
    negativePrompt: shot.negativePrompt || '',
    characterIds: shot.characterIds || [],
    referenceAssetIds: shot.referenceAssetIds || [],
    video: shot.video || { status: 'idle' }
  }
}

export class Store {
  readonly dataDir: string
  readonly libraryDir: string
  readonly dbPath: string
  private state: AppState
  private writeChain: Promise<void> = Promise.resolve()

  constructor(dataDir: string) {
    this.dataDir = dataDir
    this.libraryDir = path.join(dataDir, 'library')
    this.dbPath = path.join(dataDir, 'dawn-data.json')
    this.state = defaultAppState()
    fs.mkdirSync(this.libraryDir, { recursive: true })
  }

  async load(): Promise<AppState> {
    try {
      if (fs.existsSync(this.dbPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.dbPath, 'utf8')) as Partial<AppState>
        const base = defaultAppState()
        this.state = {
          ...base,
          ...parsed,
          projects: (parsed.projects || []).map(normalizeProject),
          assets: parsed.assets || [],
          categories: parsed.categories?.length ? parsed.categories : base.categories,
          materials: parsed.materials || [],
          settings: {
            ...base.settings,
            ...(parsed.settings || {}),
            ark: { ...base.settings.ark, ...(parsed.settings?.ark || {}) },
            dreamina: { ...base.settings.dreamina, ...(parsed.settings?.dreamina || {}) }
          }
        }
      } else {
        this.state = defaultAppState()
        await this.persist()
      }
    } catch (error) {
      console.error('读取数据失败，使用空数据启动', error)
      this.state = defaultAppState()
    }
    return this.state
  }

  get(): AppState {
    return this.state
  }

  async update(mutator: (state: AppState) => void | Promise<void>): Promise<AppState> {
    await mutator(this.state)
    await this.persist()
    return this.state
  }

  private async persist(): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      const temp = `${this.dbPath}.tmp`
      await fsp.writeFile(temp, JSON.stringify(this.state, null, 2), 'utf8')
      try {
        await fsp.rename(temp, this.dbPath)
      } catch {
        await fsp.rm(this.dbPath, { force: true })
        await fsp.rename(temp, this.dbPath)
      }
    })
    await this.writeChain
  }

  async createProject(input: ProjectCreateInput): Promise<Project> {
    const project = createProject(input)
    await this.update((state) => {
      state.projects.unshift(project)
      state.settings.lastProjectId = project.id
    })
    return project
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.state.projects.find((project) => project.id === id)
  }

  async updateProject(id: string, patch: Partial<Project>): Promise<Project> {
    let result: Project | undefined
    await this.update((state) => {
      const index = state.projects.findIndex((project) => project.id === id)
      if (index === -1) throw new Error('项目不存在')
      const current = state.projects[index]
      result = normalizeProject({
        ...current,
        ...patch,
        id: current.id,
        createdAt: current.createdAt,
        updatedAt: nextTimestamp(current.updatedAt)
      })
      state.projects[index] = result
      state.settings.lastProjectId = id
    })
    return result as Project
  }

  /**
   * 在最新项目快照上做局部修改。长任务完成时使用它，
   * 避免多个并发任务用旧快照互相覆盖。
   */
  async mutateProject(id: string, mutator: (project: Project) => void): Promise<Project> {
    let result: Project | undefined
    await this.update((state) => {
      const index = state.projects.findIndex((project) => project.id === id)
      if (index === -1) throw new Error('项目不存在')
      const current = state.projects[index]
      const draft = JSON.parse(JSON.stringify(current)) as Project
      mutator(draft)
      result = normalizeProject({
        ...draft,
        id: current.id,
        createdAt: current.createdAt,
        updatedAt: nextTimestamp(current.updatedAt)
      })
      state.projects[index] = result
      state.settings.lastProjectId = id
    })
    return result as Project
  }

  async updateScriptTarget(
    projectId: string,
    targetType: 'character' | 'scene',
    targetId: string,
    patch: Partial<Pick<Character, 'prompt' | 'imagePath' | 'imageAssetId' | 'status'>>
  ): Promise<Project> {
    return this.mutateProject(projectId, (project) => {
      if (!project.script) throw new Error('请先完成剧本创作。')
      const target =
        targetType === 'character'
          ? project.script.characters.find((item) => item.id === targetId)
          : project.script.scenes.find((item) => item.id === targetId)
      if (!target) throw new Error('未找到对应的角色或场景。')
      Object.assign(target, patch)
      target.status = target.imagePath ? 'image' : target.prompt ? 'prompt' : 'empty'
    })
  }

  async updateShot(
    projectId: string,
    shotId: string,
    mutator: (shot: Shot, project: Project) => void
  ): Promise<Project> {
    return this.mutateProject(projectId, (project) => {
      if (!project.storyboard) throw new Error('请先完成分镜设计。')
      const shot = project.storyboard.shots.find((item) => item.id === shotId)
      if (!shot) throw new Error('未找到对应的镜头。')
      mutator(shot, project)
      project.storyboard.totalDuration = project.storyboard.shots.reduce(
        (sum, item) => sum + (Number(item.duration) || 0),
        0
      )
    })
  }

  async deleteProject(id: string): Promise<void> {
    await this.update((state) => {
      state.projects = state.projects.filter((project) => project.id !== id)
      state.assets = state.assets.filter((asset) => asset.projectId !== id)
      if (state.settings.lastProjectId === id) {
        state.settings.lastProjectId = state.projects[0]?.id
      }
    })
    await removeDirSafe(path.join(this.libraryDir, id))
  }

  async addAsset(input: Omit<Asset, 'id' | 'createdAt' | 'updatedAt'>): Promise<Asset> {
    const time = now()
    const categoryId = this.state.categories.some((category) => category.id === input.categoryId)
      ? input.categoryId
      : this.state.categories[0]?.id || input.categoryId
    const asset: Asset = { ...input, categoryId, id: uid('ast'), createdAt: time, updatedAt: time }
    await this.update((state) => {
      state.assets.unshift(asset)
    })
    return asset
  }

  async updateAsset(id: string, patch: Partial<Asset>): Promise<Asset> {
    let result: Asset | undefined
    await this.update((state) => {
      const index = state.assets.findIndex((asset) => asset.id === id)
      if (index === -1) throw new Error('资产不存在')
      result = { ...state.assets[index], ...patch, id, updatedAt: now() }
      state.assets[index] = result
    })
    return result as Asset
  }

  async deleteAsset(id: string): Promise<void> {
    let filePath: string | undefined
    await this.update((state) => {
      filePath = state.assets.find((asset) => asset.id === id)?.filePath
      state.assets = state.assets.filter((asset) => asset.id !== id)
    })
    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => undefined)
  }

  async addCategory(name: string, color: string): Promise<AssetCategory> {
    const category: AssetCategory = { id: uid('cat'), name, color, createdAt: now() }
    await this.update((state) => {
      state.categories.push(category)
    })
    return category
  }

  async deleteCategory(id: string): Promise<void> {
    await this.update((state) => {
      state.categories = state.categories.filter((category) => category.id !== id)
      const fallback = state.categories[0]?.id || 'cat_prompt'
      state.assets = state.assets.map((asset) =>
        asset.categoryId === id ? { ...asset, categoryId: fallback } : asset
      )
    })
  }

  async addMaterial(input: {
    name: string
    kind: MaterialKind
    filePath?: string
    prompt?: string
    mime?: string
    size?: number
  }): Promise<Material> {
    const time = now()
    const material: Material = {
      id: uid('mat'),
      name: input.name,
      kind: input.kind,
      filePath: input.filePath,
      prompt: input.prompt,
      mime: input.mime,
      size: input.size,
      createdAt: time,
      updatedAt: time
    }
    await this.update((state) => {
      state.materials.unshift(material)
    })
    return material
  }

  async updateMaterial(id: string, patch: Partial<Material>): Promise<Material> {
    let result: Material | undefined
    await this.update((state) => {
      const index = state.materials.findIndex((material) => material.id === id)
      if (index === -1) throw new Error('素材不存在')
      result = { ...state.materials[index], ...patch, id, updatedAt: now() }
      state.materials[index] = result
    })
    return result as Material
  }

  async deleteMaterial(id: string): Promise<void> {
    let filePath: string | undefined
    await this.update((state) => {
      filePath = state.materials.find((material) => material.id === id)?.filePath
      state.materials = state.materials.filter((material) => material.id !== id)
    })
    if (filePath) await fsp.rm(filePath, { force: true }).catch(() => undefined)
  }

  createAssetPath(projectId: string, subDir: string, extension: string): string {
    const dir = path.join(this.libraryDir, projectId, subDir)
    fs.mkdirSync(dir, { recursive: true })
    return path.join(dir, `${Date.now()}-${randomUUID().slice(0, 8)}${extension || '.bin'}`)
  }

  createMaterialPath(extension: string): string {
    const dir = path.join(this.libraryDir, 'materials')
    fs.mkdirSync(dir, { recursive: true })
    return path.join(dir, `${Date.now()}-${randomUUID().slice(0, 8)}${extension || '.bin'}`)
  }

  assetKindCategory(kind: AssetKind): string {
    if (kind === 'character') return 'cat_character'
    if (kind === 'scene') return 'cat_scene'
    if (kind === 'storyboard') return 'cat_storyboard'
    if (kind === 'video') return 'cat_video'
    return 'cat_prompt'
  }
}

async function removeDirSafe(dir: string): Promise<void> {
  try {
    await fsp.rm(dir, { recursive: true, force: true })
  } catch {
    // ignore cleanup failure
  }
}
