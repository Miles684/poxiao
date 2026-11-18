import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import type {
  Asset,
  ComposeResult,
  DreaminaModelMode,

  DreaminaStatus,
  DreaminaVideoModel,
  ImageGenerateInput,
  ImageGenerateResult,
  LoginChallenge,
  LoginWaitResult,
  Project,
  Shot,
  VideoPollResult,
  VideoPrepareInput,
  VideoPrepareResult
} from '@shared/types'
import { EnvService } from './env'
import { Store, now, uid } from './store'

export class CliError extends Error {
  code?: number
  reason?: string
  raw?: unknown
  constructor(message: string, code?: number, reason?: string, raw?: unknown) {
    super(message)
    this.code = code
    this.reason = reason
    this.raw = raw
  }
}

interface CliResult {
  ok: boolean
  data?: any
  error?: { code?: number; message?: string; reason?: string; diagnostics?: Array<{ detail?: string; suggestion?: string }> }
  creditConfirmation?: { reason?: string; minimumCreditCeiling?: number }
  partialData?: any
  meta?: { requestId?: string }
  raw: unknown
}

export class DreaminaService {
  private env: EnvService
  private store: Store

  constructor(env: EnvService, store: Store) {
    this.env = env
    this.store = store
  }

  private cliPath(): string {
    const configured = this.env.read().cliPath
    return resolveExecutable(configured || 'dreamina-canvas')
  }

  private async run(args: string[], timeoutMs = 120_000): Promise<CliResult> {
    const cli = this.cliPath()
    if (!cli) throw new CliError('未检测到 dreamina-canvas CLI，请先安装即梦画布 CLI。')
    if (!fs.existsSync(cli)) throw new CliError(`找不到即梦 CLI：${cli}`)
    const finalArgs = [...args, '--format', 'json', '--non-interactive']
    return await new Promise<CliResult>((resolve, reject) => {
      let stdout = ''
      let stderr = ''
      let timedOut = false
      const child = spawn(cli, finalArgs, {
        windowsHide: true,
        env: { ...process.env }
      })
      const timer = setTimeout(() => {
        timedOut = true
        child.kill()
      }, timeoutMs)
      child.stdout?.on('data', (chunk) => {
        stdout += String(chunk)
      })
      child.stderr?.on('data', (chunk) => {
        stderr += String(chunk)
      })
      child.on('error', (error) => {
        clearTimeout(timer)
        reject(new CliError(`即梦 CLI 启动失败：${error.message}`))
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        if (timedOut) {
          reject(new CliError('即梦 CLI 等待超时，任务可能仍在运行，请稍后在画布中查看。'))
          return
        }
        const parsed = parseCliJson(stdout) || parseCliJson(stderr)
        if (parsed) {
          resolve(parsed)
          return
        }
        reject(new CliError(stderr.trim() || stdout.trim() || `即梦 CLI 返回空结果（退出码 ${code}）`, code ?? undefined))
      })
    })
  }

  private unwrap(result: CliResult): any {
    if (!result.ok) {
      const error = result.error || {}
      const details = error.diagnostics?.map((item) => item.detail).filter(Boolean).join('；')
      const message = [error.message || '即梦 CLI 操作失败', details].filter(Boolean).join('：')
      throw new CliError(message, error.code, error.reason, result)
    }
    return result.data
  }

  async status(): Promise<DreaminaStatus> {
    try {
      const result = await this.run(['auth', 'status'], 30_000)
      const data = this.unwrap(result)
      const status: DreaminaStatus = {
        installed: true,
        loggedIn: Boolean(data.loggedIn),
        version: data.version,
        expiresAt: data.expiresAt
      }
      if (status.loggedIn) {
        try {
          const accountResult = await this.run(['auth', 'account'], 30_000)
          const account = this.unwrap(accountResult)
          status.account = {
            displayName: account.displayName,
            availableCredits: account.availableCredits || account.credits?.available,
            isVip: account.isVip,
            vipLevel: account.vipLevel
          }
        } catch (error) {
          status.error = error instanceof Error ? error.message : '账号信息读取失败'
        }
      }
      return status
    } catch (error) {
      return {
        installed: Boolean(this.cliPath()),
        loggedIn: false,
        error: error instanceof Error ? error.message : '即梦 CLI 不可用'
      }
    }
  }

  async startLogin(): Promise<LoginChallenge> {
    const result = await this.run(['auth', 'login'], 60_000)
    const data = this.unwrap(result)
    const state = data.state || {}
    const challenge = data.challenge
    if (data.status === 'reused' || data.status === 'logged_in' || state.loggedIn) {
      return { status: 'logged_in', loggedIn: true }
    }
    if (challenge?.deviceCode) {
      return {
        status: 'authorization_required',
        loggedIn: false,
        deviceCode: challenge.deviceCode,
        userCode: challenge.userCode,
        verificationUri: challenge.verificationUri,
        verificationUriComplete: challenge.verificationUriComplete,
        expiresIn: challenge.pollSeconds
      }
    }
    return {
      status: 'error',
      loggedIn: false,
      message: data.message || '未能获取授权链接，请重试。'
    }
  }

  async waitLogin(deviceCode: string): Promise<LoginWaitResult> {
    const result = await this.run(['auth', 'wait', '--device-code', deviceCode, '--timeout', '90s'], 150_000)
    const data = this.unwrap(result)
    return {
      loggedIn: Boolean(data.state?.loggedIn || data.status === 'logged_in'),
      status: String(data.status || '')
    }
  }

  async listVideoModels(): Promise<DreaminaVideoModel[]> {
    const result = await this.run(['model', 'list', '--type', 'video'], 60_000)
    const data = this.unwrap(result)
    const models: DreaminaVideoModel[] = []
    for (const item of data.items || []) {
      const modes: DreaminaModelMode[] = []
      for (const mode of item.modes || []) {
        if (!['m2v', 't2v'].includes(mode.name)) continue
        const flags = mode.flags || []
        const find = (name: string) => flags.find((flag: any) => flag.flag === `--${name}`)
        const ratioFlag = find('ratio')
        const resolutionFlag = find('resolution')
        const durationFlag = find('duration')
        modes.push({
          name: mode.name,
          ratio: ratioFlag?.values || ['16:9'],
          resolution: resolutionFlag?.values || ['720p'],
          durationMin: durationFlag?.min ?? 4,
          durationMax: durationFlag?.max ?? 16,
          referencesMin: mode.references?.min ?? 0,
          referencesMax: mode.references?.max ?? 0
        })
      }
      if (modes.length) {
        models.push({
          model: item.model,
          displayName: item.displayName || item.model,
          modes
        })
      }
    }
    return models
  }

  async ensureCanvas(project: Project): Promise<Project> {
    if (project.dreaminaProjectId) return project
    const cliProjectId = randomUUID()
    const result = await this.run(
      ['canvas', 'create', `破晓 · ${project.name}`.slice(0, 80), '--project-id', cliProjectId],
      90_000
    )
    const data = this.unwrap(result)
    const id = data.project?.projectId
    if (!id) throw new CliError('即梦画布创建失败：没有返回 projectId。')
    return await this.store.updateProject(project.id, { dreaminaProjectId: id })
  }

  /**
   * 走即梦画布 CLI 出参考图：node create image 会一次跑完（图片任务自动批准），
   * 再把资源下载到本地 library，与方舟通道落到同一套资产结构里。
   */
  async generateImage(input: ImageGenerateInput): Promise<ImageGenerateResult> {
    let project = await this.getProject(input.projectId)
    if (!project.script) throw new CliError('请先完成角色与场景设定。')
    const target =
      input.targetType === 'character'
        ? project.script.characters.find((character) => character.id === input.targetId)
        : project.script.scenes.find((scene) => scene.id === input.targetId)
    if (!target) throw new CliError('未找到需要生成图片的角色或场景。')
    const prompt = input.prompt.trim()
    if (!prompt) throw new CliError('绘画提示词不能为空。')

    const state = await this.status()
    if (!state.loggedIn) throw new CliError('即梦尚未登录，请先到「设置 · 即梦 CLI」完成登录。')

    project = await this.ensureCanvas(project)
    const storeSettings = this.store.get().settings.dreamina
    const model = storeSettings.imageModel || 'high_aes_general_v50_flash'
    const resolution = ['1K', '1.5K', '2K', '4K'].includes(input.resolution)
      ? input.resolution
      : storeSettings.imageResolution || '2K'
    const targetName = (target as { name?: string }).name || '参考图'
    const title = `破晓 · ${targetName} · ${input.targetType === 'character' ? '角色参考' : '场景参考'}`.slice(0, 500)

    const created = await this.run(
      [
        'node',
        'create',
        'image',
        '--project-id',
        project.dreaminaProjectId!,
        '--mode',
        't2i',
        '--model',
        model,
        '--prompt',
        prompt,
        '--ratio',
        input.ratio,
        '--resolution',
        resolution,
        '--count',
        '1',
        '--title',
        title,
        '--run',
        '--wait',
        '--timeout',
        '6m'
      ],
      600_000
    )
    const data = this.unwrap(created)
    const resources = (data.submission?.resources || data.resources || []) as Array<{
      resourceId?: string
      state?: string
    }>
    const resourceId =
      resources.find((item) => item.state === 'succeeded' && item.resourceId)?.resourceId ||
      resources.find((item) => item.resourceId)?.resourceId
    if (!resourceId) throw new CliError('即梦画布完成了出图，但没有返回可下载的图片资源。')

    const filePath = this.store.createAssetPath(
      project.id,
      input.targetType === 'character' ? 'characters' : 'scenes',
      '.png'
    )
    await fsp.rm(filePath, { force: true })
    const downloaded = this.unwrap(
      await this.run(
        ['resource', 'download', resourceId, '--project-id', project.dreaminaProjectId!, '--output', filePath],
        180_000
      )
    )
    const savedPath = downloaded.path && fs.existsSync(downloaded.path) ? downloaded.path : filePath
    if (!fs.existsSync(savedPath) || fs.statSync(savedPath).size === 0) throw new CliError('图片保存失败。')

    const asset = await this.store.addAsset({
      projectId: project.id,
      categoryId: input.targetType === 'character' ? 'cat_character' : 'cat_scene',
      name:
        input.targetType === 'character' ? `${targetName} · 角色参考` : `${targetName} · 场景参考`,
      kind: input.targetType,
      prompt,
      filePath: savedPath,
      source: 'dreamina',
      targetType: input.targetType,
      targetId: input.targetId,
      meta: { ratio: input.ratio, resolution, model, provider: 'dreamina', resourceId }
    })

    const next = await this.store.mutateProject(project.id, (current) => {
      if (!current.script) throw new CliError('请先完成角色与场景设定。')
      const currentTarget =
        input.targetType === 'character'
          ? current.script.characters.find((character) => character.id === input.targetId)
          : current.script.scenes.find((scene) => scene.id === input.targetId)
      if (!currentTarget) throw new CliError('未找到需要生成图片的角色或场景。')
      currentTarget.prompt = prompt
      currentTarget.imageAssetId = asset.id
      currentTarget.imagePath = savedPath
      currentTarget.status = 'image'
      current.completedSteps = Array.from(
        new Set([...(current.completedSteps || []), 3])
      ) as Project['completedSteps']
      current.status = 'visual'
    })
    return { project: next, asset, filePath: savedPath }
  }

  private async uploadReference(project: Project, asset: Asset): Promise<{ project: Project; resourceId: string }> {
    const existing = project.dreaminaResources[asset.id]
    if (existing) return { project, resourceId: existing }
    if (!asset.filePath || !fs.existsSync(asset.filePath)) {
      throw new CliError(`资产「${asset.name}」缺少本地图片文件，无法作为参考。`)
    }
    const resourceId = randomUUID()
    const args = [
      'resource',
      'upload',
      '--file',
      asset.filePath,
      '--project-id',
      project.dreaminaProjectId!,
      '--resource-id',
      resourceId,
      '--name',
      asset.name.slice(0, 120),
      '--import-kind',
      'external_generated'
    ]
    const result = await this.run(args, 180_000)
    const data = this.unwrap(result)
    const returned = data.resourceId || resourceId
    const next = await this.store.updateProject(project.id, {
      dreaminaResources: { ...project.dreaminaResources, [asset.id]: returned }
    })
    return { project: next, resourceId: returned }
  }

  async prepareVideo(input: VideoPrepareInput): Promise<VideoPrepareResult> {
    let project = await this.getProject(input.projectId)
    const currentStoryboard = project.storyboard
    if (!currentStoryboard) throw new CliError('请先完成分镜设计。')
    const shot = currentStoryboard.shots.find((item) => item.id === input.shotId)
    if (!shot) throw new CliError('未找到对应分镜。')
    if (!input.prompt.trim()) throw new CliError('视频提示词不能为空。')
    if (!project.dreaminaProjectId) {
      project = await this.ensureCanvas(project)
    }
    const state = await this.status()
    if (!state.loggedIn) throw new CliError('即梦尚未登录，请先到「设置 · 即梦 CLI」完成登录。')

    const models = await this.listVideoModels()
    const model = models.find((item) => item.model === input.model)
    if (!model) throw new CliError('所选视频模型当前不可用，请重新选择。')
    const characterAssets = (project.script?.characters || [])
      .filter((character) => input.characterAssetIds.includes(character.imageAssetId || ''))
      .map((character) => character.imageAssetId)
      .filter(Boolean) as string[]
    const sceneAssets = (project.script?.scenes || [])
      .filter((scene) => input.sceneAssetIds.includes(scene.imageAssetId || ''))
      .map((scene) => scene.imageAssetId)
      .filter(Boolean) as string[]
    const assetIds = [...characterAssets, ...sceneAssets]
    const assets = assetIds
      .map((id) => this.store.get().assets.find((asset) => asset.id === id))
      .filter((asset): asset is Asset => Boolean(asset?.filePath))

    const modeName = assets.length ? 'm2v' : 't2v'
    const mode = model.modes.find((item) => item.name === modeName)
    if (!mode) throw new CliError(`模型 ${model.displayName} 不支持${assets.length ? '参考图生视频' : '文生视频'}。`)
    if (modeName === 'm2v' && assets.length < mode.referencesMin) {
      throw new CliError('所选模型需要更多参考图片，请选择角色或场景资产。')
    }
    const selected = assets.slice(0, mode.referencesMax || assets.length)
    let resourceRefs: string[] = []
    for (const asset of selected) {
      const result = await this.uploadReference(project, asset)
      project = result.project
      resourceRefs.push(`res:${result.resourceId}`)
    }
    const duration = clampNumber(input.duration, mode.durationMin, mode.durationMax)
    const resolution = mode.resolution.includes(input.resolution) ? input.resolution : mode.resolution[0]
    const ratio = mode.ratio.includes(input.ratio) ? input.ratio : mode.ratio[0]
    const prompt = [
      input.prompt.trim(),
      input.negativePrompt.trim() ? `画面中避免出现：${input.negativePrompt.trim()}` : ''
    ].filter(Boolean).join('\n')
    const args = [
      'node',
      'create',
      'video',
      '--project-id',
      project.dreaminaProjectId!,
      '--title',
      `破晓 · ${shot.title}`.slice(0, 500),
      '--mode',
      modeName,
      '--prompt',
      prompt,
      '--model',
      model.model,
      '--ratio',
      ratio,
      '--resolution',
      resolution,
      '--duration',
      String(duration),
      '--count',
      '1'
    ]
    for (const ref of resourceRefs) args.push('--ref', ref)
    const createResult = await this.run(args, 120_000)
    const created = this.unwrap(createResult)
    const nodeId = created.node?.nodeId || created.nodeId
    if (!nodeId) throw new CliError('即梦未返回节点 ID，视频节点创建失败。')

    const quoteResult = await this.run(
      ['node', 'quote', '--project-id', project.dreaminaProjectId!, '--node-id', nodeId],
      90_000
    )
    const quoted = this.unwrap(quoteResult)
    const items = quoted.items || []
    const errored = items.find((item: any) => item.error)
    if (errored?.error) throw new CliError(errored.error.message || '视频参数校验失败')
    const quote = items.reduce((sum: number, item: any) => sum + Number(item.maxCredits || 0), 0)
    if (!quote) throw new CliError('未能获取视频生成积分报价，请重试。')

    const submitId = randomUUID()
    const characterIds = input.characterAssetIds
      .map((assetId) => project.script?.characters.find((character) => character.imageAssetId === assetId)?.id)
      .filter(Boolean) as string[]
    const sceneId = input.sceneAssetIds
      .map((assetId) => project.script?.scenes.find((scene) => scene.imageAssetId === assetId)?.id)
      .filter(Boolean)[0]
    const next = await this.store.updateShot(project.id, shot.id, (entry, current) => {
      entry.videoPrompt = input.prompt
      entry.negativePrompt = input.negativePrompt
      entry.characterIds = characterIds
      if (sceneId) entry.sceneId = sceneId
      entry.video = {
        status: 'awaiting-approval',
        nodeId,
        submitId,
        quote,
        ceiling: quote,
        duration,
        startedAt: now()
      }
      current.status = 'rendering'
    })
    return { project: next, shotId: shot.id, nodeId, quote, preview: prompt }
  }

  async startVideo(projectId: string, shotId: string, nodeId: string, ceiling: number): Promise<VideoPollResult> {
    const project = await this.getProject(projectId)
    const currentStoryboard = project.storyboard
    const shot = currentStoryboard?.shots.find((item) => item.id === shotId)
    const pending = shot?.video
    if (!pending?.submitId) throw new CliError('没有找到待执行的视频任务。')
    if (!project.dreaminaProjectId) throw new CliError('即梦画布尚未创建。')
    const submitUuid = pending.submitId
    const quotedCredits = Number(pending.quote || 0)
    const safeCeiling = Math.max(Math.ceil(ceiling), quotedCredits)
    const confirmResult = await this.run(
      [
        'node',
        'confirm',
        '--project-id',
        project.dreaminaProjectId,
        '--node-id',
        nodeId,
        '--credit-ceiling',
        String(safeCeiling)
      ],
      90_000
    )
    const confirmed = this.unwrap(confirmResult)
    const token = confirmed.creditConfirmationToken
    const runArgs = [
      'node',
      'run',
      '--project-id',
      project.dreaminaProjectId,
      '--node-id',
      nodeId,
      '--submit-id',
      submitUuid
    ]
    if (token) runArgs.push('--credit-token', token)
    const runResult = await this.run(runArgs, 180_000)
    const data = this.unwrap(runResult)
    const item = data.items?.[0]
    if (item?.state === 'rejected' || item?.error) {
      throw new CliError(item.error?.message || '视频任务被拒绝。')
    }
    const next = await this.store.updateShot(project.id, shotId, (entry) => {
      entry.video = {
        ...entry.video,
        status: 'queued',
        quote: quotedCredits,
        ceiling: safeCeiling,
        submitId: item?.submitId || submitUuid,
        nodeId: item?.nodeId || nodeId,
        startedAt: entry.video?.startedAt || now()
      }
    })
    return { project: next, shotId, state: String(item?.state || 'accepted') }
  }

  async pollVideo(projectId: string, shotId: string): Promise<VideoPollResult> {
    const project = await this.getProject(projectId)
    const shot = project.storyboard?.shots.find((item) => item.id === shotId)
    if (!shot?.video?.submitId) throw new CliError('该分镜还没有提交视频任务。')
    if (shot.video.status === 'succeeded' && shot.video.filePath) {
      return { project, shotId, state: 'succeeded', filePath: shot.video.filePath }
    }
    if (!project.dreaminaProjectId) throw new CliError('即梦画布尚未创建。')
    const result = await this.run(
      ['operation', 'status', shot.video.submitId, '--project-id', project.dreaminaProjectId],
      60_000
    )
    const data = this.unwrap(result)
    const rawState = String(data.state || data.submission?.state || 'unknown').toLowerCase()
    const succeeded = ['succeeded', 'success', 'completed', 'complete', 'done'].includes(rawState)
    const failed = ['failed', 'failure', 'rejected', 'error', 'cancelled', 'canceled'].includes(rawState)
    const state = succeeded ? 'succeeded' : failed ? 'failed' : rawState
    if (succeeded) {
      let resourceId: string | undefined
      const nodeResult = await this.run(
        ['node', 'show', '--project-id', project.dreaminaProjectId, '--node-id', shot.video.nodeId!],
        60_000
      )
      const nodeData = this.unwrap(nodeResult)
      const node = nodeData.nodes?.[0]?.node
      const resources = node?.resources || []
      const videoResource = resources.find(
        (item: any) => item.type === 'video' && (item.status === 'success' || item.status === 'succeeded')
      ) || resources.find((item: any) => item.type === 'video')
      resourceId = videoResource?.resourceId
      if (!resourceId) throw new CliError('视频生成结束，但没有找到可下载的视频资源。')
      const targetPath = this.store.createAssetPath(projectId, 'videos', '.mp4')
      await fsp.rm(targetPath, { force: true })
      const downloadResult = await this.run(
        [
          'resource',
          'download',
          resourceId,
          '--project-id',
          project.dreaminaProjectId,
          '--output',
          targetPath
        ],
        180_000
      )
      const downloaded = this.unwrap(downloadResult)
      const finalPath = downloaded.path || targetPath
      const asset = await this.store.addAsset({
        projectId,
        categoryId: 'cat_video',
        name: `镜头 ${shot.number} · ${shot.title}`,
        kind: 'video',
        prompt: shot.videoPrompt,
        filePath: finalPath,
        source: 'dreamina',
        targetType: 'shot',
        targetId: shotId,
        meta: {
          model: project.videoSettings.model,
          ratio: project.videoSettings.ratio,
          resolution: project.videoSettings.resolution,
          duration: shot.video?.duration ?? shot.duration,
          resourceId
        }
      })
      const next = await this.store.updateShot(projectId, shotId, (entry, current) => {
        entry.video = {
          ...entry.video,
          status: 'succeeded',
          resourceId,
          assetId: asset.id,
          filePath: finalPath,
          finishedAt: now(),
          error: undefined
        }
        current.status = 'rendering'
      })
      return { project: next, shotId, state, filePath: finalPath }
    }
    if (failed) {
      const next = await this.store.updateShot(projectId, shotId, (entry, current) => {
        entry.video = {
          ...entry.video,
          status: 'failed',
          error: data.submissionError?.message || data.resources?.[0]?.message || '视频生成失败',
          finishedAt: now()
        }
        current.status = 'rendering'
      })
      return {
        project: next,
        shotId,
        state,
        message: data.submissionError?.message || data.resources?.[0]?.message
      }
    }
    const next = await this.store.updateShot(projectId, shotId, (entry) => {
      entry.video = {
        ...entry.video,
        status: state === 'queued' || state === 'pending' ? 'queued' : 'running',
        error: undefined
      }
    })
    return { project: next, shotId, state }
  }

  async compose(projectId: string): Promise<ComposeResult> {
    const project = await this.getProject(projectId)
    const shots = project.storyboard?.shots || []
    const files = shots.map((shot) => shot.video?.filePath).filter((file): file is string => Boolean(file && fs.existsSync(file)))
    if (!files.length) throw new CliError('还没有已生成的分镜视频，无法合成成片。')
    if (files.length !== shots.length) throw new CliError('仍有分镜未生成完成，请先完成所有镜头。')
    const ffmpeg = resolveExecutable(this.env.read().ffmpegPath || 'ffmpeg')
    if (!ffmpeg) throw new CliError('未找到 FFmpeg，请在「设置」中填写 FFmpeg 路径。')
    const dir = path.join(this.store.libraryDir, projectId, 'final')
    fs.mkdirSync(dir, { recursive: true })
    const output = path.join(dir, `破晓-${project.name.replace(/[^\w\u4e00-\u9fa5-]+/g, '-')}-成片.mp4`)
    const listPath = path.join(dir, 'concat.txt')
    const list = files
      .map((file) => `file '${toConcatUrl(file)}'`)
      .join('\n')
    await fsp.writeFile(listPath, list, 'utf8')
    try {
      await runProcess(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', output], 600_000)
    } catch {
      await fsp.rm(output, { force: true }).catch(() => undefined)
      await runProcess(
        ffmpeg,
        [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          listPath,
          '-c:v',
          'libx264',
          '-preset',
          'medium',
          '-crf',
          '18',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          output
        ],
        900_000
      )
    }
    if (!fs.existsSync(output) || fs.statSync(output).size === 0) throw new CliError('成片合成失败。')
    const asset = await this.store.addAsset({
      projectId,
      categoryId: 'cat_video',
      name: `${project.name} · 完整成片`,
      kind: 'video',
      prompt: '',
      filePath: output,
      source: 'compose',
      targetType: 'project',
      targetId: projectId,
      meta: { shots: shots.length }
    })
    const next = await this.store.updateProject(projectId, {
      finalVideoPath: output,
      finalVideoAssetId: asset.id,
      status: 'completed',
      completedSteps: Array.from(new Set([...(project.completedSteps || []), 5])) as Project['completedSteps']
    })
    return { project: next, filePath: output, asset }
  }

  private async getProject(id: string): Promise<Project> {
    const project = this.store.get().projects.find((item) => item.id === id)
    if (!project) throw new CliError('项目不存在或已删除。')
    return project
  }
}

function parseCliJson(text: string): CliResult | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  try {
    const parsed = JSON.parse(trimmed)
    if (parsed && typeof parsed === 'object' && 'schemaVersion' in parsed) {
      return { ...parsed, raw: parsed }
    }
  } catch {
    // scan line by line
  }
  for (const line of trimmed.split(/\r?\n/)) {
    const candidate = line.trim()
    if (!candidate.startsWith('{')) continue
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && 'schemaVersion' in parsed) {
        return { ...parsed, raw: parsed }
      }
    } catch {
      // continue
    }
  }
  const start = trimmed.indexOf('{"schemaVersion"')
  if (start >= 0) {
    try {
      const parsed = JSON.parse(trimmed.slice(start))
      return { ...parsed, raw: parsed }
    } catch {
      // ignore
    }
  }
  return null
}

export function resolveExecutable(input: string): string {
  if (!input) return ''
  if (path.isAbsolute(input) && fs.existsSync(input)) return input
  if (input.includes('/') || input.includes('\\')) {
    if (fs.existsSync(input)) return input
  }
  try {
    if (process.platform === 'win32') {
      const output = execFileSync('where.exe', [input], { encoding: 'utf8', windowsHide: true })
      const first = output.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
      if (first) return first
    } else {
      const output = execFileSync('which', [input], { encoding: 'utf8' })
      const first = output.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
      if (first) return first
    }
  } catch {
    // fall through
  }
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(process.env.USERPROFILE || '', 'bin', `${input}.exe`),
          path.join(process.env.LOCALAPPDATA || '', 'Programs', input, `${input}.exe`)
        ]
      : []
  return candidates.find((candidate) => fs.existsSync(candidate)) || ''
}

function toConcatUrl(file: string): string {
  const normalized = file.replace(/\\/g, '/').replace(/'/g, "'\\''")
  if (process.platform === 'win32' && /^[a-zA-Z]:/.test(normalized)) return `file:${normalized}`
  return normalized
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

function runProcess(command: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    const child = spawn(command, args, { windowsHide: true })
    const timer = setTimeout(() => {
      child.kill()
      reject(new CliError('FFmpeg 合成超时。'))
    }, timeoutMs)
    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk)
    })
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk)
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(new CliError(`FFmpeg 合成失败：${error.message}`))
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(stdout)
      else reject(new CliError(stderr.trim().split(/\r?\n/).slice(-3).join(' ') || `FFmpeg 退出码 ${code}`))
    })
  })
}
