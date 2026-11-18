import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  MonitorPlay,
  Play,
  RefreshCw,
  Settings2,
  Sparkles,
  Video,
  WandSparkles
} from 'lucide-react'
import type {
  AppState,
  Character,
  DreaminaStatus,
  DreaminaVideoModel,
  Project,
  Scene,
  Shot,
  VideoSettings
} from '@shared/types'
import { Button, Field, Modal, Select } from '../../lib/ui'
import { cn, safeError } from '../../lib/utils'

interface ShotRefs {
  characterIds: string[]
  sceneId?: string
}

interface VideoApproval {
  shot: Shot
  nodeId: string
  quote: number
  ceiling: number
}

export function Step5Render({
  state,
  project,
  updateProject,
  onProjectChange,
  onSettings,
  onOpenAssets
}: {
  state: AppState
  project: Project
  updateProject: (patch: Partial<Project>) => Promise<Project>
  onProjectChange: (project: Project) => void
  onSettings: () => void
  onOpenAssets: () => void
}): React.ReactElement {
  const storyboard = project.storyboard
  const script = project.script
  const [models, setModels] = useState<DreaminaVideoModel[]>([])
  const [status, setStatus] = useState<DreaminaStatus | null>(null)
  const [loadingModels, setLoadingModels] = useState(false)
  const [config, setConfig] = useState<VideoSettings>(project.videoSettings)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [refs, setRefs] = useState<Record<string, ShotRefs>>({})
  const [busyShots, setBusyShots] = useState<Record<string, string>>({})
  const [approvals, setApprovals] = useState<VideoApproval[]>([])
  const [shotErrors, setShotErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [composing, setComposing] = useState(false)
  const pollBusy = useRef(false)
  const approval = approvals[0] ?? null

  const selectedModel = models.find((model) => model.model === config.model) || models[0]
  const availableModes = selectedModel?.modes || []
  const activeMode = availableModes.find((mode) => mode.name === 'm2v') || availableModes.find((mode) => mode.name === 't2v')

  useEffect(() => {
    if (!storyboard) return
    setDrafts((current) => {
      const next = { ...current }
      for (const shot of storyboard.shots) {
        if (next[shot.id] === undefined) next[shot.id] = shot.videoPrompt
      }
      return next
    })
    setRefs((current) => {
      const next = { ...current }
      for (const shot of storyboard.shots) {
        if (!next[shot.id]) {
          const characterIds = (script?.characters || [])
            .filter((character) => shot.characterIds?.includes(character.id) && character.imageAssetId)
            .map((character) => character.id)
          const scene = script?.scenes.find((item) => item.id === shot.sceneId && item.imageAssetId)
          next[shot.id] = { characterIds, sceneId: scene?.id }
        }
      }
      return next
    })
  }, [storyboard, script])

  const refreshConnection = async (): Promise<void> => {
    setLoadingModels(true)
    try {
      const nextStatus = await window.dawn.dreaminaStatus()
      setStatus(nextStatus)
      if (!nextStatus.loggedIn) {
        setModels([])
        return
      }
      try {
        const nextModels = await window.dawn.dreaminaModels()
        setModels(nextModels)
        if (nextModels.length) {
          const current = nextModels.find((model) => model.model === config.model)
          if (!current) {
            const first = nextModels[0]
            const mode = first.modes.find((item) => item.name === 'm2v') || first.modes[0]
            const nextConfig: VideoSettings = {
              ...config,
              model: first.model,
              ratio: mode.ratio.includes(config.ratio) ? config.ratio : mode.ratio[0],
              resolution: mode.resolution.includes(config.resolution) ? config.resolution : mode.resolution[0]
            }
            setConfig(nextConfig)
            updateProject({ videoSettings: nextConfig }).catch(() => undefined)
          }
        }
      } catch (error) {
        setModels([])
        setStatus({ ...nextStatus, error: safeError(error) })
      }
    } catch (error) {
      setStatus({ installed: false, loggedIn: false, error: safeError(error) })
    } finally {
      setLoadingModels(false)
    }
  }

  useEffect(() => {
    void refreshConnection()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id])

  useEffect(() => {
    const pending = (project.storyboard?.shots || []).filter(
      (shot) => shot.video?.status === 'queued' || shot.video?.status === 'running'
    )
    if (!pending.length) return
    const timer = window.setInterval(async () => {
      if (pollBusy.current) return
      pollBusy.current = true
      try {
        const results = await Promise.allSettled(
          pending.map(async (shot) => ({
            shot,
            result: await window.dawn.pollVideo(project.id, shot.id)
          }))
        )
        let latest: Project | null = null
        let failed: { shot: Shot; message: string } | null = null
        for (const item of results) {
          if (item.status !== 'fulfilled') continue
          const { shot, result } = item.value
          if (!latest || result.project.updatedAt >= latest.updatedAt) latest = result.project
          if (result.state === 'failed' || result.state === 'rejected') {
            failed = {
              shot,
              message: result.message || result.project.storyboard?.shots.find((entry) => entry.id === shot.id)?.video?.error || '视频生成失败'
            }
          }
        }
        if (latest) onProjectChange(latest)
        if (failed) {
          setFailure({
            title: `镜头 ${String(failed.shot.number).padStart(2, '0')} 生成失败`,
            message: failed.message
          })
        }
      } finally {
        pollBusy.current = false
      }
    }, 7000)
    return () => {
      window.clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, project.storyboard?.shots.map((shot) => `${shot.id}:${shot.video?.status}`).join(',')])

  if (!storyboard || !script) {
    return (
      <div className="panel empty-step-panel">
        <span className="empty-step-icon">
          <MonitorPlay size={24} />
        </span>
        <h3>还没有可生成的分镜</h3>
        <p>请先完成分镜与视频提示词，成片页会自动载入镜头、角色与场景资产。</p>
      </div>
    )
  }

  const charactersWithImages = script.characters.filter((character) => character.imagePath && character.imageAssetId)
  const scenesWithImages = script.scenes.filter((scene) => scene.imagePath && scene.imageAssetId)
  const readyShots = storyboard.shots.filter((shot) => shot.video?.status === 'succeeded').length
  const successfulShots = storyboard.shots.filter((shot) => shot.video?.filePath)
  const allSucceeded = successfulShots.length === storyboard.shots.length && storyboard.shots.length > 0

  const updateConfig = async (patch: Partial<VideoSettings>): Promise<void> => {
    const next = { ...config, ...patch }
    setConfig(next)
    try {
      await updateProject({ videoSettings: next })
    } catch {
      // parent shows the error
    }
  }

  const changeModel = (modelName: string): void => {
    const model = models.find((item) => item.model === modelName)
    if (!model) return
    const mode = model.modes.find((item) => item.name === 'm2v') || model.modes.find((item) => item.name === 't2v')
    if (!mode) return
    void updateConfig({
      model: model.model,
      ratio: mode.ratio.includes(config.ratio) ? config.ratio : mode.ratio[0],
      resolution: mode.resolution.includes(config.resolution) ? config.resolution : mode.resolution[0]
    })
  }

  const selectedRefData = (shot: Shot): { characterAssets: string[]; sceneAssets: string[]; characterIds: string[]; sceneId?: string } => {
    const selection = refs[shot.id] || { characterIds: [] }
    const characters = charactersWithImages.filter((character) => selection.characterIds.includes(character.id))
    const scene = scenesWithImages.find((item) => item.id === selection.sceneId)
    return {
      characterAssets: characters.map((character) => character.imageAssetId!).filter(Boolean),
      sceneAssets: scene?.imageAssetId ? [scene.imageAssetId] : [],
      characterIds: selection.characterIds,
      sceneId: scene?.id
    }
  }

  const toggleCharacter = (shot: Shot, character: Character): void => {
    const current = refs[shot.id] || { characterIds: [] }
    const selected = current.characterIds.includes(character.id)
      ? current.characterIds.filter((id) => id !== character.id)
      : [...current.characterIds, character.id]
    const next = { ...refs, [shot.id]: { ...current, characterIds: selected } }
    setRefs(next)
    void persistShotRefs(shot, { characterIds: selected, sceneId: current.sceneId })
  }

  const selectScene = (shot: Shot, scene: Scene): void => {
    const current = refs[shot.id] || { characterIds: [] }
    const selected = current.sceneId === scene.id ? undefined : scene.id
    const next = { ...refs, [shot.id]: { ...current, sceneId: selected } }
    setRefs(next)
    void persistShotRefs(shot, { characterIds: current.characterIds, sceneId: selected })
  }

  const persistShotRefs = async (shot: Shot, patch: { characterIds: string[]; sceneId?: string }): Promise<void> => {
    try {
      const updated = await window.dawn.updateShotAssets(project.id, shot.id, patch)
      onProjectChange(updated)
    } catch {
      // 选择已在本地生效，静默保留，下一次生成会读取这里的引用
    }
  }

  const shotDuration = (shot: Shot): number => {
    const refData = selectedRefData(shot)
    const modeName = refData.characterAssets.length || refData.sceneAssets.length ? 'm2v' : 't2v'
    const mode = selectedModel?.modes.find((item) => item.name === modeName) || activeMode
    const raw = Number(shot.duration) || 5
    return Math.round(Math.min(Math.max(raw, mode?.durationMin ?? 4), mode?.durationMax ?? 16))
  }

  const prepare = async (shot: Shot): Promise<void> => {
    const prompt = (drafts[shot.id] || '').trim()
    if (!prompt) {
      setShotErrors((current) => ({ ...current, [shot.id]: '请先填写这一镜的视频提示词。' }))
      return
    }
    if (!status?.loggedIn) {
      setFailure({ title: '无法开始生成', message: '即梦尚未登录，请先到设置中完成登录。' })
      return
    }
    if (!selectedModel || !activeMode) {
      setFailure({ title: '无法开始生成', message: '还没有可用的视频模型，请刷新连接。' })
      return
    }
    setShotErrors((current) => ({ ...current, [shot.id]: '' }))
    setBusyShots((current) => ({ ...current, [shot.id]: 'prepare' }))
    try {
      const refData = selectedRefData(shot)
      const result = await window.dawn.prepareVideo({
        projectId: project.id,
        shotId: shot.id,
        prompt,
        negativePrompt: shot.negativePrompt || '',
        model: config.model,
        ratio: config.ratio,
        resolution: config.resolution,
        duration: shotDuration(shot),
        characterAssetIds: refData.characterAssets,
        sceneAssetIds: refData.sceneAssets
      })
      onProjectChange(result.project)
      setApprovals((current) =>
        current.some((item) => item.shot.id === shot.id)
          ? current
          : [...current, { shot, nodeId: result.nodeId, quote: result.quote, ceiling: result.quote }]
      )
    } catch (error) {
      setShotErrors((current) => ({ ...current, [shot.id]: safeError(error) }))
    } finally {
      setBusyShots((current) => {
        const next = { ...current }
        delete next[shot.id]
        return next
      })
    }
  }

  const confirmGenerate = async (): Promise<void> => {
    if (!approval) return
    setConfirming(true)
    try {
      const result = await window.dawn.startVideo({
        projectId: project.id,
        shotId: approval.shot.id,
        nodeId: approval.nodeId,
        ceiling: approval.ceiling
      })
      onProjectChange(result.project)
      setApprovals((current) => current.filter((item) => item.shot.id !== approval.shot.id))
    } catch (error) {
      setApprovals((current) => current.filter((item) => item.shot.id !== approval.shot.id))
      setFailure({
        title: `镜头 ${String(approval.shot.number).padStart(2, '0')} 提交失败`,
        message: safeError(error)
      })
    } finally {
      setConfirming(false)
    }
  }

  const compose = async (): Promise<void> => {
    setComposing(true)
    try {
      const result = await window.dawn.compose(project.id)
      onProjectChange(result.project)
    } catch (error) {
      setFailure({ title: '成片合成失败', message: safeError(error) })
    } finally {
      setComposing(false)
    }
  }

  return (
    <div className="render-step">
      {!status ? (
        <div className="render-connection">
          <Loader2 size={13} className="spin" />
          <span>正在检测即梦画布 CLI…</span>
        </div>
      ) : !status.loggedIn ? (
        <div className="setup-callout">
          <div className="setup-callout-icon">
            <AlertCircle size={18} />
          </div>
          <div>
            <strong>{status?.installed ? '即梦画布尚未登录' : '未找到即梦画布 CLI'}</strong>
            <p>
              {status?.error || '视频生成由本机即梦画布 CLI 完成。请在设置中检查 CLI 路径并完成登录。'}
            </p>
          </div>
          <Button variant="secondary" size="sm" icon={<Settings2 size={14} />} onClick={onSettings}>
            打开设置
          </Button>
        </div>
      ) : (
        <div className="render-connection">
          <span className="connection-dot" />
          <span>即梦画布已连接</span>
          {status.account?.displayName ? <span className="connection-account">{status.account.displayName}</span> : null}
          {status.account?.availableCredits ? <span className="connection-credits">{status.account.availableCredits} 积分</span> : null}
          <button className="text-button" onClick={() => refreshConnection()}>
            <RefreshCw size={13} /> 刷新
          </button>
        </div>
      )}

      <div className="panel render-config">
        <div className="render-config-head">
          <div>
            <span className="eyebrow">RENDER SETUP</span>
            <h3>成片参数</h3>
            <p>模型、分辨率与画幅会应用到每一镜；时长逐镜取自分镜提示词，已生成的镜头不受影响。</p>
          </div>
          <span className="model-note">
            <Sparkles size={13} /> 即梦画布 CLI
          </span>
        </div>
        <div className="render-config-grid">
          <Field label="视频模型">
            <Select
              value={selectedModel?.model || config.model}
              disabled={!models.length}
              onChange={(event) => changeModel(event.target.value)}
            >
              {!models.length ? <option>加载中…</option> : null}
              {models.map((model) => (
                <option key={model.model} value={model.model}>
                  {model.displayName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="分辨率">
            <Select value={config.resolution} disabled={!activeMode} onChange={(event) => updateConfig({ resolution: event.target.value })}>
              {(activeMode?.resolution || ['720p']).map((resolution) => (
                <option key={resolution}>{resolution}</option>
              ))}
            </Select>
          </Field>
          <Field label="画幅">
            <Select value={config.ratio} disabled={!activeMode} onChange={(event) => updateConfig({ ratio: event.target.value })}>
              {(activeMode?.ratio || ['16:9']).map((ratio) => (
                <option key={ratio}>{ratio}</option>
              ))}
            </Select>
          </Field>
          <Field label="单镜时长" hint={`逐镜取自分镜提示词，超出模型范围时自动收敛到 ${activeMode?.durationMin || 4}–${activeMode?.durationMax || 15} 秒`}>
            <div className="duration-control">
              <span>按分镜自动</span>
            </div>
          </Field>
        </div>
        {loadingModels ? (
          <div className="inline-generation-state small">
            <Loader2 size={14} className="spin" />
            <span>正在读取当前账号的视频模型…</span>
          </div>
        ) : null}
      </div>

      <div className="render-progress-row">
        <div>
          <span className="render-progress-label">分镜生成进度</span>
          <strong>
            {readyShots} / {storyboard.shots.length}
          </strong>
        </div>
        <div className="render-progress-bar">
          <span style={{ width: `${(readyShots / Math.max(storyboard.shots.length, 1)) * 100}%` }} />
        </div>
        <span className="render-ready-note">
          {allSucceeded ? '全部镜头已完成，可合成完整成片。' : '逐镜生成后会自动保存到本地资产库。'}
        </span>
      </div>

      <div className="render-shot-list">
        {storyboard.shots.map((shot, index) => {
          const refData = selectedRefData(shot)
          const selectedScene = scenesWithImages.find((scene) => scene.id === refData.sceneId)
          const video = shot.video
          const prompt = drafts[shot.id] ?? shot.videoPrompt
          const isReady = video?.status === 'succeeded' && video.filePath
          const isRunning = video?.status === 'queued' || video?.status === 'running'
          return (
            <article className="render-shot-card" key={shot.id}>
              <div className="render-shot-head">
                <div className="render-shot-title">
                  <span className={cn('render-shot-number', isReady && 'ready')}>
                    {isReady ? <CheckCircle2 size={14} /> : String(shot.number).padStart(2, '0')}
                  </span>
                  <div>
                    <span>{shot.sceneName} · {shot.shotSize} · {shot.cameraMove}</span>
                    <h4>{shot.title}</h4>
                  </div>
                </div>
                <div className="render-shot-status">
                  {video?.status === 'awaiting-approval' ? (
                    <span className="status-chip warning">待确认积分</span>
                  ) : isReady ? (
                    <span className="status-chip success">已生成</span>
                  ) : isRunning ? (
                    <span className="status-chip running">
                      <Loader2 size={12} className="spin" /> {video?.status === 'queued' ? '排队中' : '生成中'}
                    </span>
                  ) : video?.status === 'failed' ? (
                    <span className="status-chip error">生成失败</span>
                  ) : (
                    <span className="status-chip">待生成</span>
                  )}
                  <span className="render-duration" title="时长取自分镜提示词">本镜 {video?.duration || shotDuration(shot)}s</span>
                </div>
              </div>

              {isReady ? (
                <div className="render-result">
                  <video controls preload="metadata" src={window.dawn.fileUrl(video.filePath!)} />
                  <div className="render-result-info">
                    <div>
                      <span className="eyebrow">RENDERED SHOT</span>
                      <h5>镜头 {shot.number} 已完成</h5>
                      <p>{video.filePath}</p>
                    </div>
                    <div className="render-result-actions">
                      <Button variant="ghost" size="sm" icon={<Download size={14} />} onClick={() => window.dawn.openPath(video.filePath!)}>
                        打开视频
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => prepare(shot)}>
                        重新生成
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="render-prompt-row">
                    <div className="render-prompt-label">
                      <Sparkles size={14} />
                      <span>视频提示词</span>
                    </div>
                    <textarea
                      className="input textarea"
                      rows={3}
                      value={prompt}
                      onChange={(event) => setDrafts((current) => ({ ...current, [shot.id]: event.target.value }))}
                      onBlur={() => {
                        if (prompt === shot.videoPrompt) return
                        window.dawn
                          .updateShotPrompt(project.id, shot.id, { videoPrompt: prompt })
                          .then(onProjectChange)
                          .catch(() => undefined)
                      }}
                    />
                  </div>

                  <div className="render-assets-row">
                    <div className="render-asset-group">
                      <span className="render-asset-label">
                        <ImageIcon size={13} /> 角色资产
                      </span>
                      {charactersWithImages.length ? (
                        <div className="ref-thumbs">
                          {charactersWithImages.map((character) => {
                            const active = refData.characterIds.includes(character.id)
                            return (
                              <button
                                key={character.id}
                                className={cn('ref-thumb', active && 'active')}
                                onClick={() => toggleCharacter(shot, character)}
                                title={character.name}
                              >
                                <img src={window.dawn.fileUrl(character.imagePath!)} alt={character.name} />
                                <span>{character.name}</span>
                                {active ? <CheckCircle2 size={13} /> : null}
                              </button>
                            )
                          })}
                        </div>
                      ) : (
                        <span className="no-asset-note">第 3 步尚未生成角色参考图，将使用文生视频。</span>
                      )}
                    </div>
                    <div className="render-asset-group">
                      <span className="render-asset-label">
                        <Clapperboard size={13} /> 场景资产
                      </span>
                      {scenesWithImages.length ? (
                        <div className="ref-thumbs scene-thumbs">
                          {scenesWithImages.map((scene) => {
                            const active = refData.sceneId === scene.id
                            return (
                              <button
                                key={scene.id}
                                className={cn('ref-thumb scene-thumb', active && 'active')}
                                onClick={() => selectScene(shot, scene)}
                                title={scene.name}
                              >
                                <img src={window.dawn.fileUrl(scene.imagePath!)} alt={scene.name} />
                                <span>{scene.name}</span>
                                {active ? <CheckCircle2 size={13} /> : null}
                              </button>
                            )
                          })}
                        </div>
                      ) : (
                        <span className="no-asset-note">暂无场景参考图。</span>
                      )}
                    </div>
                  </div>

                  {selectedScene || refData.characterIds.length ? (
                    <div className="reference-summary">
                      <ImageIcon size={13} /> 将引用：{refData.characterIds.length} 个角色
                      {selectedScene ? ` · ${selectedScene.name}` : ''}
                    </div>
                  ) : null}

                  <div className="render-shot-foot">
                    <span className="render-quote-note">
                      {video?.status === 'awaiting-approval' && video.quote
                        ? `已准备，约 ${video.quote} 积分`
                        : '提交后会先显示积分报价，确认后才开始生成。'}
                    </span>
                    <div className="render-shot-actions">
                      {shotErrors[shot.id] ? <span className="shot-error">{shotErrors[shot.id]}</span> : null}
                      {video?.status === 'failed' ? <span className="shot-error">{video.error}</span> : null}
                      {isRunning ? (
                        <span className="polling-note">
                          <Loader2 size={13} className="spin" /> 自动刷新中
                        </span>
                      ) : null}
                      {video?.status === 'awaiting-approval' && video.nodeId ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            setApprovals((current) =>
                              current.some((item) => item.shot.id === shot.id)
                                ? current
                                : [
                                    ...current,
                                    {
                                      shot,
                                      nodeId: video.nodeId!,
                                      quote: Number(video.quote || 0),
                                      ceiling: Number(video.quote || 0)
                                    }
                                  ]
                            )
                          }
                        >
                          继续确认
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          loading={Boolean(busyShots[shot.id])}
                          disabled={Boolean(busyShots[shot.id]) || isRunning || !status?.loggedIn || !models.length}
                          icon={<Play size={14} />}
                          onClick={() => prepare(shot)}
                        >
                          {video?.status === 'failed' ? '重试生成' : '生成这一镜'}
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>

      <div className="compose-panel">
        <div className="compose-copy">
          <span className="eyebrow">FINAL CUT</span>
          <h3>合成完整成片</h3>
          <p>
            {allSucceeded
              ? '所有分镜已完成。破晓会按镜头顺序在本地合成一条完整视频。'
              : '完成全部分镜后，可在这里按顺序合成完整成片。'}
          </p>
        </div>
        {project.finalVideoPath ? (
          <div className="final-video">
            <video controls preload="metadata" src={window.dawn.fileUrl(project.finalVideoPath)} />
            <div className="final-video-actions">
              <Button variant="ghost" size="sm" icon={<ExternalLink size={14} />} onClick={() => window.dawn.openPath(project.finalVideoPath!)}>
                打开成片
              </Button>
              <Button variant="primary" size="sm" loading={composing} icon={<Film size={14} />} onClick={compose}>
                重新合成
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="primary" loading={composing} disabled={!allSucceeded} icon={<Video size={16} />} onClick={compose}>
            {composing ? '正在合成…' : '合成完整成片'}
          </Button>
        )}
        {!allSucceeded ? (
          <div className="compose-lock">
            <AlertCircle size={13} /> 还有 {storyboard.shots.length - readyShots} 个镜头未完成
          </div>
        ) : null}
      </div>

      <Modal
        open={Boolean(approval)}
        title="确认视频生成"
        subtitle="即梦会按已保存的节点报价。请确认本次允许消费的积分上限。"
        onClose={() => setApprovals((current) => current.slice(1))}
        footer={
          <>
            <Button variant="ghost" onClick={() => setApprovals((current) => current.slice(1))}>
              暂不生成
            </Button>
            <Button variant="primary" loading={confirming} icon={<WandSparkles size={16} />} onClick={confirmGenerate}>
              确认并开始
            </Button>
          </>
        }
      >
        {approval ? (
          <div className="quote-body">
            <div className="quote-line">
              <span>镜头</span>
              <strong>
                {String(approval.shot.number).padStart(2, '0')} · {approval.shot.title}
              </strong>
            </div>
            <div className="quote-line">
              <span>模型</span>
              <strong>{selectedModel?.displayName || config.model}</strong>
            </div>
            <div className="quote-line">
              <span>规格</span>
              <strong>
                {config.resolution} · {config.ratio} · 本镜 {shotDuration(approval.shot)}s
              </strong>
            </div>
            <div className="quote-total">
              <span>服务端报价（积分上限）</span>
              <strong>{approval.quote}</strong>
            </div>
            <Field label="允许的最高积分" hint="低于报价将无法开始生成。">
              <input
                className="input"
                type="number"
                min={approval.quote}
                value={approval.ceiling}
                onChange={(event) =>
                  setApprovals((current) =>
                    current.map((item, index) =>
                      index === 0 ? { ...item, ceiling: Number(event.target.value) } : item
                    )
                  )
                }
              />
            </Field>
            <p className="quote-hint">
              报价为本次生成的服务端预估值，实际可用性以即梦服务端返回为准。确认后不可撤回本次提交。
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(failure)}
        title={failure?.title || '视频生成失败'}
        subtitle="本次任务没有完成。可以查看原因后重试，已生成的镜头不会受影响。"
        onClose={() => setFailure(null)}
        footer={
          <Button variant="primary" onClick={() => setFailure(null)}>
            知道了
          </Button>
        }
      >
        <div className="failure-body">
          <AlertCircle size={20} />
          <p>{failure?.message}</p>
        </div>
      </Modal>
    </div>
  )
}
