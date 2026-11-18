export type WorkflowStep = 1 | 2 | 3 | 4 | 5

export type AssetKind = 'character' | 'scene' | 'prompt' | 'image' | 'video' | 'storyboard' | 'audio'

export type MaterialKind = 'image' | 'audio' | 'prompt'

export type ProjectStatus = 'draft' | 'writing' | 'storyboard' | 'visual' | 'rendering' | 'completed'

export interface Character {
  id: string
  name: string
  role: string
  gender: string
  age: string
  oneLine: string
  description: string
  personality: string
  appearance: string
  motivation: string
  arc: string
  prompt: string
  imageAssetId?: string
  imagePath?: string
  status: 'empty' | 'prompt' | 'image'
}

export interface Scene {
  id: string
  name: string
  type: string
  description: string
  time: string
  atmosphere: string
  location: string
  prompt: string
  imageAssetId?: string
  imagePath?: string
  status: 'empty' | 'prompt' | 'image'
}

export interface ScriptData {
  title: string
  logline: string
  synopsis: string
  genre: string
  tone: string
  theme: string
  visualStyle: string
  script: string
  characters: Character[]
  scenes: Scene[]
  createdAt: string
}

export interface VideoJob {
  status: 'idle' | 'preparing' | 'awaiting-approval' | 'queued' | 'running' | 'succeeded' | 'failed'
  nodeId?: string
  submitId?: string
  quote?: number
  ceiling?: number
  duration?: number
  resourceId?: string
  assetId?: string
  filePath?: string
  error?: string
  startedAt?: string
  finishedAt?: string
}

export interface Shot {
  id: string
  number: number
  title: string
  sceneName: string
  sceneId?: string
  shotSize: string
  cameraAngle: string
  cameraMove: string
  duration: number
  description: string
  action: string
  dialogue: string
  sound: string
  transition: string
  videoPrompt: string
  negativePrompt: string
  characterIds: string[]
  referenceAssetIds: string[]
  video?: VideoJob
}

export interface StoryboardData {
  shots: Shot[]
  totalDuration: number
  styleNote: string
  notes: string
  createdAt: string
}

export type VideoPromptModel = 'seedance-2.0' | 'seedance-2.5' | 'minimax-h3'

export interface VideoSettings {
  model: string
  mode: 'm2v' | 't2v'
  ratio: string
  resolution: string
  duration: number
  promptLanguage: 'zh' | 'en'
}

/** 参考图出图通道：火山方舟 Seedream，或本机即梦画布 CLI。 */
export type ImageProvider = 'ark' | 'dreamina'

export interface Project {
  id: string
  name: string
  idea: string
  description: string
  status: ProjectStatus
  currentStep: WorkflowStep
  completedSteps: WorkflowStep[]
  ratio: string
  style: string
  duration: number
  audience: string
  brief: string
  script?: ScriptData
  storyboard?: StoryboardData
  promptModel?: VideoPromptModel
  imageProvider?: ImageProvider
  assetCategoryIds?: string[]
  dreaminaProjectId?: string
  dreaminaResources: Record<string, string>
  videoSettings: VideoSettings
  finalVideoPath?: string
  finalVideoAssetId?: string
  createdAt: string
  updatedAt: string
}

export interface Asset {
  id: string
  projectId: string
  categoryId: string
  name: string
  kind: AssetKind
  prompt: string
  filePath?: string
  source: 'ark' | 'dreamina' | 'upload' | 'manual' | 'compose'
  targetType?: 'character' | 'scene' | 'shot' | 'project'
  targetId?: string
  meta?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface AssetCategory {
  id: string
  name: string
  color: string
  createdAt: string
}

export interface Material {
  id: string
  name: string
  kind: MaterialKind
  filePath?: string
  prompt?: string
  mime?: string
  size?: number
  createdAt: string
  updatedAt: string
}

export interface ArkPublicSettings {
  baseUrl: string
  chatModel: string
  imageModel: string
  imageResolution: '1K' | '1.5K' | '2K'
  imageRatio: string
  imageWatermark: boolean
  hasApiKey: boolean
  apiKeyMasked: string
}

export interface DreaminaSettings {
  cliPath: string
  videoModel: string
  videoRatio: string
  videoResolution: string
  videoDuration: number
  imageModel: string
  imageResolution: string
  ffmpegPath: string
}

export interface AppSettings {
  ark: ArkPublicSettings
  dreamina: DreaminaSettings
  lastProjectId?: string
}

export interface AppPaths {
  dataDir: string
  libraryDir: string
  envPath: string
  projectRoot: string
}

export interface DreaminaStatus {
  installed: boolean
  loggedIn: boolean
  version?: string
  expiresAt?: string
  account?: {
    displayName?: string
    availableCredits?: string
    isVip?: boolean
    vipLevel?: string
  }
  error?: string
}

export interface DreaminaModelMode {
  name: string
  ratio: string[]
  resolution: string[]
  durationMin: number
  durationMax: number
  referencesMin: number
  referencesMax: number
}

export interface DreaminaVideoModel {
  model: string
  displayName: string
  modes: DreaminaModelMode[]
}

export interface AppState {
  projects: Project[]
  assets: Asset[]
  categories: AssetCategory[]
  materials: Material[]
  settings: AppSettings
}

export interface BootstrapPayload {
  state: AppState
  paths: AppPaths
  appVersion: string
  platform: string
}

export interface ProjectCreateInput {
  name: string
  idea: string
  style: string
  ratio: string
  duration: number
  audience: string
  brief: string
}

export interface ScriptGenerateInput {
  projectId: string
}

export interface StoryboardGenerateInput {
  projectId: string
  shotCount?: number
}

export interface AssetPromptInput {
  projectId: string
  targetType: 'character' | 'scene'
  targetId: string
}

export interface VideoPromptsInput {
  projectId: string
}

export interface ShotPromptPatch {
  videoPrompt?: string
  negativePrompt?: string
}

export interface ShotAssetPatch {
  characterIds: string[]
  sceneId?: string
}

export interface ImageGenerateInput {
  projectId: string
  targetType: 'character' | 'scene'
  targetId: string
  prompt: string
  ratio: string
  resolution: '1K' | '1.5K' | '2K' | '4K'
  provider?: ImageProvider
}

export interface ImageGenerateResult {
  project: Project
  asset: Asset
  filePath: string
}

export interface VideoPrepareInput {
  projectId: string
  shotId: string
  prompt: string
  negativePrompt: string
  model: string
  ratio: string
  resolution: string
  duration: number
  characterAssetIds: string[]
  sceneAssetIds: string[]
}

export interface VideoPrepareResult {
  project: Project
  shotId: string
  nodeId: string
  quote: number
  preview: string
}

export interface VideoStartInput {
  projectId: string
  shotId: string
  nodeId: string
  ceiling: number
}

export interface VideoPollResult {
  project: Project
  shotId: string
  state: string
  message?: string
  filePath?: string
}

export interface LoginChallenge {
  status: 'logged_in' | 'authorization_required' | 'error'
  loggedIn: boolean
  verificationUri?: string
  verificationUriComplete?: string
  userCode?: string
  deviceCode?: string
  expiresIn?: number
  message?: string
}

export interface LoginWaitResult {
  loggedIn: boolean
  status: string
  message?: string
}

export interface ComposeResult {
  project: Project
  filePath: string
  asset: Asset
}

export interface SaveArkInput {
  apiKey?: string
  baseUrl: string
  chatModel: string
  imageModel: string
  imageResolution: '1K' | '1.5K' | '2K'
  imageRatio: string
  imageWatermark: boolean
}

export interface SaveDreaminaInput {
  cliPath: string
  videoModel: string
  videoRatio: string
  videoResolution: string
  videoDuration: number
  imageModel: string
  imageResolution: string
  ffmpegPath: string
}

export interface TestArkResult {
  ok: boolean
  message: string
  latencyMs?: number
}
