import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import type {
  AppPaths,
  Character,
  Scene,
  BootstrapPayload,
  ImageGenerateInput,
  Project,
  ProjectCreateInput,
  SaveArkInput,
  SaveDreaminaInput,
  ShotAssetPatch,
  ShotPromptPatch,
  VideoPrepareInput,
  VideoStartInput
} from '@shared/types'
import { ArkService } from './ark'
import { DreaminaService } from './dreamina'
import { EnvService } from './env'
import { importMaterialFiles } from './files'
import { Store, normalizeShot } from './store'

interface Services {
  store: Store
  env: EnvService
  ark: ArkService
  dreamina: DreaminaService
  paths: AppPaths
}

export function registerIpc(services: Services): void {
  const { store, env, ark, dreamina, paths } = services

  const bootstrap = async (): Promise<BootstrapPayload> => {
    const envConfig = env.read()
    await store.update((state) => {
      state.settings.ark = { ...env.publicInfo() }
      state.settings.dreamina = {
        ...state.settings.dreamina,
        cliPath: envConfig.cliPath,
        ffmpegPath: envConfig.ffmpegPath
      }
    })
    return {
      state: store.get(),
      paths,
      appVersion: app.getVersion(),
      platform: process.platform
    }
  }

  ipcMain.handle('app:bootstrap', bootstrap)

  ipcMain.handle('project:create', async (_event, input: ProjectCreateInput) => {
    return store.createProject(input)
  })

  ipcMain.handle('project:update', async (_event, id: string, patch: Partial<Project>) => {
    return store.updateProject(id, patch)
  })

  ipcMain.handle(
    'project:saveAssetPrompt',
    async (
      _event,
      projectId: string,
      targetType: 'character' | 'scene',
      targetId: string,
      prompt: string
    ) => store.updateScriptTarget(projectId, targetType, targetId, { prompt })
  )

  ipcMain.handle(
    'project:updateShotPrompt',
    async (_event, projectId: string, shotId: string, patch: ShotPromptPatch) =>
      store.updateShot(projectId, shotId, (shot) => {
        if (patch.videoPrompt !== undefined) shot.videoPrompt = patch.videoPrompt
        if (patch.negativePrompt !== undefined) shot.negativePrompt = patch.negativePrompt
      })
  )

  ipcMain.handle(
    'project:updateShotAssets',
    async (_event, projectId: string, shotId: string, patch: ShotAssetPatch) =>
      store.updateShot(projectId, shotId, (shot) => {
        shot.characterIds = patch.characterIds
        if (patch.sceneId) shot.sceneId = patch.sceneId
        else delete shot.sceneId
      })
  )

  ipcMain.handle('project:delete', async (_event, id: string) => {
    await store.deleteProject(id)
    return store.get()
  })

  ipcMain.handle('asset:addPrompt', async (_event, input: { projectId: string; name: string; prompt: string; categoryId?: string }) => {
    if (!store.get().projects.some((project) => project.id === input.projectId)) throw new Error('项目不存在')
    if (!input.prompt.trim()) throw new Error('提示词不能为空')
    return store.addAsset({
      projectId: input.projectId,
      categoryId: input.categoryId || 'cat_prompt',
      name: input.name.trim() || '未命名提示词',
      kind: 'prompt',
      prompt: input.prompt.trim(),
      source: 'manual'
    })
  })

  ipcMain.handle('asset:update', async (_event, id: string, patch: { name?: string; categoryId?: string; prompt?: string }) => {
    return store.updateAsset(id, patch)
  })

  ipcMain.handle('asset:delete', async (_event, id: string) => {
    const asset = store.get().assets.find((item) => item.id === id)
    if (asset) {
      const project = store.get().projects.find((item) => item.id === asset.projectId)
      if (project) {
        const script = project.script
          ? {
              ...project.script,
              characters: project.script.characters.map((character) =>
                character.imageAssetId === id
                  ? { ...character, imageAssetId: undefined, imagePath: undefined, status: (character.prompt ? 'prompt' : 'empty') as Character['status'] }
                  : character
              ),
              scenes: project.script.scenes.map((scene) =>
                scene.imageAssetId === id
                  ? { ...scene, imageAssetId: undefined, imagePath: undefined, status: (scene.prompt ? 'prompt' : 'empty') as Scene['status'] }
                  : scene
              )
            }
          : undefined
        const storyboard = project.storyboard
          ? {
              ...project.storyboard,
              shots: project.storyboard.shots.map((shot) =>
                shot.video?.assetId === id
                  ? normalizeShot({ ...shot, video: { ...shot.video, assetId: undefined, filePath: undefined, status: 'idle' as const } })
                  : shot
              )
            }
          : undefined
        await store.updateProject(project.id, { script, storyboard })
      }
    }
    await store.deleteAsset(id)
    return store.get()
  })

  ipcMain.handle('category:add', async (_event, name: string, color: string) => {
    if (!name.trim()) throw new Error('分类名称不能为空')
    return store.addCategory(name.trim(), color || '#45636B')
  })

  ipcMain.handle('category:delete', async (_event, id: string) => {
    await store.deleteCategory(id)
    return store.get()
  })

  ipcMain.handle('material:import', async (_event, files: string[]) => {
    const imported = await importMaterialFiles(store, files)
    return { imported, state: store.get() }
  })

  ipcMain.handle('material:addPrompt', async (_event, name: string, prompt: string) => {
    if (!prompt.trim()) throw new Error('提示词不能为空')
    return store.addMaterial({ name: name.trim() || '未命名提示词', kind: 'prompt', prompt: prompt.trim() })
  })

  ipcMain.handle('material:update', async (_event, id: string, patch: { name?: string; prompt?: string }) => {
    return store.updateMaterial(id, patch)
  })

  ipcMain.handle('material:delete', async (_event, id: string) => {
    await store.deleteMaterial(id)
    return store.get()
  })

  ipcMain.handle('settings:saveArk', async (_event, input: SaveArkInput) => {
    const next = env.write(input)
    await store.update((state) => {
      state.settings.ark = env.publicInfo()
    })
    return { settings: store.get().settings, envPath: env.envPath }
  })

  ipcMain.handle('settings:testArk', async () => ark.test())

  ipcMain.handle('settings:saveDreamina', async (_event, input: SaveDreaminaInput) => {
    env.write({ cliPath: input.cliPath, ffmpegPath: input.ffmpegPath })
    await store.update((state) => {
      state.settings.dreamina = { ...state.settings.dreamina, ...input }
    })
    return store.get().settings
  })

  ipcMain.handle('settings:openEnv', async () => {
    await shell.openPath(env.envPath)
    return env.envPath
  })

  ipcMain.handle('app:openPath', async (_event, target: string) => {
    if (!target) return false
    if (target.startsWith('http://') || target.startsWith('https://')) {
      await shell.openExternal(target)
      return true
    }
    const error = await shell.openPath(target)
    if (error) throw new Error(error)
    return true
  })

  ipcMain.handle('app:openDataDir', async () => {
    await shell.openPath(paths.dataDir)
  })

  ipcMain.handle('app:pickFiles', async (_event, kind: 'image' | 'audio' | 'prompt' | 'all') => {
    const filters =
      kind === 'image'
        ? [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }]
        : kind === 'audio'
          ? [{ name: '音频', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'] }]
          : kind === 'prompt'
            ? [{ name: '提示词文本', extensions: ['txt', 'md', 'markdown'] }]
            : [
                { name: '支持的文件', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'txt', 'md'] },
                { name: '所有文件', extensions: ['*'] }
              ]
    const result = await dialog.showOpenDialog({
      title: '选择素材',
      properties: ['openFile', 'multiSelections'],
      filters
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle('ark:generateScript', async (_event, projectId: string) => ark.generateScript(projectId))
  ipcMain.handle('ark:generateStoryboard', async (_event, projectId: string) => ark.generateStoryboard(projectId))
  ipcMain.handle('ark:generateAssetPrompt', async (_event, projectId: string, targetType: 'character' | 'scene', targetId: string) =>
    ark.generateAssetPrompt(projectId, targetType, targetId)
  )
  ipcMain.handle('ark:localizeAssetPrompt', async (_event, projectId: string, targetType: 'character' | 'scene', targetId: string) =>
    ark.localizeAssetPrompt(projectId, targetType, targetId)
  )
  ipcMain.handle('ark:generateVideoPrompts', async (_event, projectId: string) => ark.generateVideoPrompts({ projectId }))
  ipcMain.handle('ark:generateVideoPrompt', async (_event, projectId: string, shotId: string) =>
    ark.generateVideoPrompt(projectId, shotId)
  )
  ipcMain.handle('ark:generateImage', async (_event, input: ImageGenerateInput) => ark.generateImage(input))

  ipcMain.handle('dreamina:status', async () => dreamina.status())
  ipcMain.handle('dreamina:login', async () => {
    const challenge = await dreamina.startLogin()
    const target = challenge.verificationUriComplete || challenge.verificationUri
    if (target) await shell.openExternal(target)
    return challenge
  })
  ipcMain.handle('dreamina:waitLogin', async (_event, deviceCode: string) => dreamina.waitLogin(deviceCode))
  ipcMain.handle('dreamina:models', async () => dreamina.listVideoModels())
  ipcMain.handle('dreamina:generateImage', async (_event, input: ImageGenerateInput) =>
    dreamina.generateImage(input)
  )
  ipcMain.handle('dreamina:prepareVideo', async (_event, input: VideoPrepareInput) => dreamina.prepareVideo(input))
  ipcMain.handle('dreamina:startVideo', async (_event, input: VideoStartInput) =>
    dreamina.startVideo(input.projectId, input.shotId, input.nodeId, input.ceiling)
  )
  ipcMain.handle('dreamina:pollVideo', async (_event, projectId: string, shotId: string) => dreamina.pollVideo(projectId, shotId))
  ipcMain.handle('dreamina:compose', async (_event, projectId: string) => dreamina.compose(projectId))

  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })
  ipcMain.handle('window:toggleMaximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })
  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })
  ipcMain.handle('window:isMaximized', (event) => BrowserWindow.fromWebContents(event.sender)?.isMaximized() || false)

  ipcMain.handle('app:revealAsset', async (_event, id: string) => {
    const asset = store.get().assets.find((item) => item.id === id)
    if (asset?.filePath && fs.existsSync(asset.filePath)) shell.showItemInFolder(asset.filePath)
  })

  ipcMain.handle('project:quickAsset', async (_event, projectId: string, kind: 'prompt', name: string, prompt: string) => {
    return store.addAsset({
      projectId,
      categoryId: 'cat_prompt',
      name,
      kind,
      prompt,
      source: 'manual'
    })
  })

}
