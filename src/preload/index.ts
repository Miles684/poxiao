import { contextBridge, ipcRenderer } from 'electron'
import type { DawnAPI } from '../shared/api'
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
} from '../shared/types'

const invoke = <T>(channel: string, ...args: unknown[]): Promise<T> => ipcRenderer.invoke(channel, ...args)

const api: DawnAPI = {
  bootstrap: () => invoke<BootstrapPayload>('app:bootstrap'),
  createProject: (input: ProjectCreateInput) => invoke<Project>('project:create', input),
  updateProject: (id: string, patch: Partial<Project>) => invoke<Project>('project:update', id, patch),
  saveAssetPrompt: (projectId, targetType, targetId, prompt) =>
    invoke<Project>('project:saveAssetPrompt', projectId, targetType, targetId, prompt),
  updateShotPrompt: (projectId: string, shotId: string, patch: ShotPromptPatch) =>
    invoke<Project>('project:updateShotPrompt', projectId, shotId, patch),
  updateShotAssets: (projectId: string, shotId: string, patch: ShotAssetPatch) =>
    invoke<Project>('project:updateShotAssets', projectId, shotId, patch),
  deleteProject: (id: string) => invoke<AppState>('project:delete', id),
  addPromptAsset: (input) => invoke<Asset>('asset:addPrompt', input),
  updateAsset: (id, patch) => invoke<Asset>('asset:update', id, patch),
  deleteAsset: (id) => invoke<AppState>('asset:delete', id),
  addCategory: (name: string, color: string) => invoke<AssetCategory>('category:add', name, color),
  deleteCategory: (id: string) => invoke<AppState>('category:delete', id),
  importMaterials: (files: string[]) => invoke<{ imported: Material[]; state: AppState }>('material:import', files),
  addPromptMaterial: (name: string, prompt: string) => invoke<Material>('material:addPrompt', name, prompt),
  updateMaterial: (id, patch) => invoke<Material>('material:update', id, patch),
  deleteMaterial: (id: string) => invoke<AppState>('material:delete', id),
  saveArk: (input: SaveArkInput) => invoke('settings:saveArk', input),
  testArk: () => invoke<TestArkResult>('settings:testArk'),
  saveDreamina: (input: SaveDreaminaInput) => invoke('settings:saveDreamina', input),
  openEnv: () => invoke<string>('settings:openEnv'),
  openPath: (target: string) => invoke<boolean>('app:openPath', target),
  openDataDir: () => invoke<void>('app:openDataDir'),
  pickFiles: (kind) => invoke<string[]>('app:pickFiles', kind),
  generateScript: (projectId: string) => invoke<Project>('ark:generateScript', projectId),
  generateStoryboard: (projectId: string, shotCount?: number) => invoke<Project>('ark:generateStoryboard', projectId, shotCount),
  generateAssetPrompt: (projectId, targetType, targetId) =>
    invoke<{ project: Project; prompt: string; asset: Asset }>('ark:generateAssetPrompt', projectId, targetType, targetId),
  localizeAssetPrompt: (projectId, targetType, targetId) =>
    invoke<{ project: Project; prompt: string }>('ark:localizeAssetPrompt', projectId, targetType, targetId),
  generateVideoPrompts: (projectId: string) => invoke<Project>('ark:generateVideoPrompts', projectId),
  generateVideoPrompt: (projectId: string, shotId: string) =>
    invoke<{ project: Project; prompt: string }>('ark:generateVideoPrompt', projectId, shotId),
  generateImage: (input: ImageGenerateInput) =>
    invoke<ImageGenerateResult>(input.provider === 'dreamina' ? 'dreamina:generateImage' : 'ark:generateImage', input),
  dreaminaStatus: () => invoke<DreaminaStatus>('dreamina:status'),
  dreaminaLogin: () => invoke<LoginChallenge>('dreamina:login'),
  dreaminaWaitLogin: (deviceCode: string) => invoke<LoginWaitResult>('dreamina:waitLogin', deviceCode),
  dreaminaModels: () => invoke<DreaminaVideoModel[]>('dreamina:models'),
  prepareVideo: (input: VideoPrepareInput) => invoke<VideoPrepareResult>('dreamina:prepareVideo', input),
  startVideo: (input: VideoStartInput) => invoke<VideoPollResult>('dreamina:startVideo', input),
  pollVideo: (projectId: string, shotId: string) => invoke<VideoPollResult>('dreamina:pollVideo', projectId, shotId),
  compose: (projectId: string) => invoke<ComposeResult>('dreamina:compose', projectId),
  revealAsset: (id: string) => invoke<void>('app:revealAsset', id),
  fileUrl: (filePath: string) => {
    if (!filePath) return ''
    return `dawn-media://local/${Buffer.from(filePath, 'utf8').toString('base64url')}`
  },
  minimize: () => invoke<void>('window:minimize'),
  toggleMaximize: () => invoke<boolean>('window:toggleMaximize'),
  close: () => invoke<void>('window:close'),
  isMaximized: () => invoke<boolean>('window:isMaximized'),
  onMaximized: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) => callback(maximized)
    ipcRenderer.on('window:maximized', listener)
    return () => ipcRenderer.removeListener('window:maximized', listener)
  }
}

contextBridge.exposeInMainWorld('dawn', api)
