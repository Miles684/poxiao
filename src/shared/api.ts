import type {
  AppState,
  Asset,
  AssetCategory,
  BootstrapPayload,
  ComposeResult,
  DreaminaStatus,
  DreaminaVideoModel,
  ImageGenerateInput,
  ImageGenerateResult,
  LoginChallenge,
  LoginWaitResult,
  Material,
  Project,
  ProjectCreateInput,
  SaveArkInput,
  SaveDreaminaInput,
  ShotAssetPatch,
  ShotPromptPatch,
  TestArkResult,
  VideoPollResult,
  VideoPrepareInput,
  VideoPrepareResult,
  VideoStartInput
} from './types'

export interface SaveArkResult {
  settings: AppState['settings']
  envPath: string
}

export interface DawnAPI {
  bootstrap(): Promise<BootstrapPayload>
  createProject(input: ProjectCreateInput): Promise<Project>
  updateProject(id: string, patch: Partial<Project>): Promise<Project>
  saveAssetPrompt(
    projectId: string,
    targetType: 'character' | 'scene',
    targetId: string,
    prompt: string
  ): Promise<Project>
  updateShotPrompt(projectId: string, shotId: string, patch: ShotPromptPatch): Promise<Project>
  updateShotAssets(projectId: string, shotId: string, patch: ShotAssetPatch): Promise<Project>
  deleteProject(id: string): Promise<AppState>
  addPromptAsset(input: { projectId: string; name: string; prompt: string; categoryId?: string }): Promise<Asset>
  updateAsset(id: string, patch: { name?: string; categoryId?: string; prompt?: string }): Promise<Asset>
  deleteAsset(id: string): Promise<AppState>
  addCategory(name: string, color: string): Promise<AssetCategory>
  deleteCategory(id: string): Promise<AppState>
  importMaterials(files: string[]): Promise<{ imported: Material[]; state: AppState }>
  addPromptMaterial(name: string, prompt: string): Promise<Material>
  updateMaterial(id: string, patch: { name?: string; prompt?: string }): Promise<Material>
  deleteMaterial(id: string): Promise<AppState>
  saveArk(input: SaveArkInput): Promise<SaveArkResult>
  testArk(): Promise<TestArkResult>
  saveDreamina(input: SaveDreaminaInput): Promise<AppState['settings']>
  openEnv(): Promise<string>
  openPath(target: string): Promise<boolean>
  openDataDir(): Promise<void>
  pickFiles(kind: 'image' | 'audio' | 'prompt' | 'all'): Promise<string[]>
  generateScript(projectId: string): Promise<Project>
  generateStoryboard(projectId: string, shotCount?: number): Promise<Project>
  generateAssetPrompt(projectId: string, targetType: 'character' | 'scene', targetId: string): Promise<{ project: Project; prompt: string; asset: Asset }>
  localizeAssetPrompt(projectId: string, targetType: 'character' | 'scene', targetId: string): Promise<{ project: Project; prompt: string }>
  generateVideoPrompts(projectId: string): Promise<Project>
  generateVideoPrompt(projectId: string, shotId: string): Promise<{ project: Project; prompt: string }>
  generateImage(input: ImageGenerateInput): Promise<ImageGenerateResult>
  dreaminaStatus(): Promise<DreaminaStatus>
  dreaminaLogin(): Promise<LoginChallenge>
  dreaminaWaitLogin(deviceCode: string): Promise<LoginWaitResult>
  dreaminaModels(): Promise<DreaminaVideoModel[]>
  prepareVideo(input: VideoPrepareInput): Promise<VideoPrepareResult>
  startVideo(input: VideoStartInput): Promise<VideoPollResult>
  pollVideo(projectId: string, shotId: string): Promise<VideoPollResult>
  compose(projectId: string): Promise<ComposeResult>
  revealAsset(id: string): Promise<void>
  fileUrl(filePath: string): string
  minimize(): Promise<void>
  toggleMaximize(): Promise<boolean>
  close(): Promise<void>
  isMaximized(): Promise<boolean>
  onMaximized(callback: (maximized: boolean) => void): () => void
}
