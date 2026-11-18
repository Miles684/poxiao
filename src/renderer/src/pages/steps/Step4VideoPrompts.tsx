import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clapperboard,
  Image as ImageIcon,
  Languages,
  Loader2,
  RefreshCw,
  Sparkles,
  WandSparkles
} from 'lucide-react'
import type { Project, Shot, VideoPromptModel } from '@shared/types'
import {
  VIDEO_PROMPT_MODELS,
  resolveVideoPromptModel,
  videoPromptModelMeta
} from '@shared/promptModels'
import { Button, CopyButton, useToast } from '../../lib/ui'
import { cn, safeError } from '../../lib/utils'

export function Step4VideoPrompts({
  project,
  updateProject,
  onProjectChange,
  onNext
}: {
  project: Project
  updateProject: (patch: Partial<Project>) => Promise<Project>
  onProjectChange: (project: Project) => void
  onNext: () => void
}): React.ReactElement {
  const notify = useToast()
  const [busy, setBusy] = useState(false)
  const [modelBusy, setModelBusy] = useState<VideoPromptModel | null>(null)
  const [busyShots, setBusyShots] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [drafts, setDrafts] = useState<Record<string, { videoPrompt: string; negativePrompt: string }>>({})
  const storyboard = project.storyboard
  const script = project.script
  const promptModel = resolveVideoPromptModel(project.promptModel)
  const modelMeta = videoPromptModelMeta(promptModel)
  const projectRef = useRef(project)
  projectRef.current = project

  const applyProject = (next: Project): void => {
    if (next.updatedAt < projectRef.current.updatedAt) return
    projectRef.current = next
    onProjectChange(next)
  }

  const changePromptModel = async (next: VideoPromptModel): Promise<void> => {
    if (next === promptModel || modelBusy) return
    setModelBusy(next)
    try {
      const updated = await updateProject({ promptModel: next })
      applyProject(updated)
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setModelBusy(null)
    }
  }

  useEffect(() => {
    if (!storyboard) return
    setDrafts((current) => {
      const next = { ...current }
      for (const shot of storyboard.shots) {
        if (!next[shot.id]) next[shot.id] = { videoPrompt: shot.videoPrompt, negativePrompt: shot.negativePrompt }
      }
      return next
    })
  }, [storyboard])

  if (!storyboard) {
    return (
      <div className="panel empty-step-panel">
        <span className="empty-step-icon">
          <Clapperboard size={24} />
        </span>
        <h3>还没有分镜可以转换</h3>
        <p>请先完成分镜设计，视频提示词页会自动载入每一个镜头。</p>
      </div>
    )
  }

  const readyCount = storyboard.shots.filter((shot) => drafts[shot.id]?.videoPrompt || shot.videoPrompt).length

  const generate = async (): Promise<void> => {
    setBusy(true)
    try {
      const updated = await window.dawn.generateVideoPrompts(project.id)
      applyProject(updated)
      setDrafts((current) => {
        const next = { ...current }
        for (const shot of updated.storyboard?.shots || []) {
          next[shot.id] = { videoPrompt: shot.videoPrompt, negativePrompt: shot.negativePrompt }
        }
        return next
      })
      notify('所有分镜的视频提示词已生成。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const generateOne = async (shot: Shot): Promise<void> => {
    setBusyShots((current) => ({ ...current, [shot.id]: 'writing' }))
    setErrors((current) => ({ ...current, [shot.id]: '' }))
    try {
      const result = await window.dawn.generateVideoPrompt(project.id, shot.id)
      applyProject(result.project)
      const updated = result.project.storyboard?.shots.find((entry) => entry.id === shot.id)
      setDrafts((current) => ({
        ...current,
        [shot.id]: {
          videoPrompt: updated?.videoPrompt || result.prompt,
          negativePrompt: updated?.negativePrompt || ''
        }
      }))
    } catch (error) {
      setErrors((current) => ({ ...current, [shot.id]: safeError(error) }))
    } finally {
      setBusyShots((current) => {
        const next = { ...current }
        delete next[shot.id]
        return next
      })
    }
  }

  const saveShot = async (shot: Shot, patch: { videoPrompt: string; negativePrompt: string }): Promise<void> => {
    try {
      const updated = await window.dawn.updateShotPrompt(project.id, shot.id, patch)
      applyProject(updated)
    } catch {
      // 输入内容已在本地保留，稍后再次失焦会重试保存
    }
  }

  const referenceNames = (shot: Shot): string[] => {
    const characters = (script?.characters || [])
      .filter((character) => shot.characterIds?.includes(character.id))
      .map((character) => character.name)
    const scene = script?.scenes.find((item) => item.id === shot.sceneId)
    return [...characters, scene?.name || shot.sceneName].filter(Boolean)
  }

  return (
    <div className="video-prompt-step">
      <div className="handoff-banner">
        <div className="handoff-icon">
          <Sparkles size={17} />
        </div>
        <div>
          <strong>分镜已自动载入</strong>
          <span>
            {storyboard.shots.length} 个镜头 · 已生成 {readyCount} 条视频提示词 · 可直接编辑后再进入生成
          </span>
        </div>
        <span className="handoff-tag">火山方舟 · 视频导演</span>
      </div>

      <div className="prompt-model-picker">
        <div className="prompt-model-picker-head">
          <div>
            <span className="editor-kicker">提示词适配模型</span>
            <p>选定目标视频模型后，新生成的提示词会严格遵循对应官方模板；已有提示词不会被自动改写。</p>
          </div>
          <span className="prompt-model-language">
            <Languages size={14} /> {modelMeta.language}
          </span>
        </div>
        <div className="prompt-model-grid">
          {VIDEO_PROMPT_MODELS.map((model) => {
            const selected = model.id === promptModel
            const changing = modelBusy === model.id
            return (
              <button
                key={model.id}
                type="button"
                className={cn('prompt-model-card', selected && 'is-selected')}
                aria-pressed={selected}
                disabled={Boolean(modelBusy)}
                onClick={() => changePromptModel(model.id).catch(() => undefined)}
              >
                <div className="prompt-model-card-top">
                  <span className="prompt-model-vendor">{model.vendor}</span>
                  <span className="prompt-model-state">
                    {changing ? <Loader2 size={14} className="spin" /> : selected ? <Check size={14} /> : null}
                  </span>
                </div>
                <strong>{model.label}</strong>
                <span className="prompt-model-structure">{model.structure}</span>
                <small>{model.note}</small>
              </button>
            )
          })}
        </div>
      </div>

      <div className="prompt-stage-head">
        <div className="storyboard-stats compact">
          <div>
            <span>镜头</span>
            <strong>{storyboard.shots.length}</strong>
          </div>
          <div>
            <span>已有提示词</span>
            <strong>{readyCount}</strong>
          </div>
          <div>
            <span>待补</span>
            <strong>{storyboard.shots.length - readyCount}</strong>
          </div>
        </div>
        <Button variant="primary" loading={busy} icon={<WandSparkles size={16} />} onClick={generate}>
          {readyCount ? '重新生成全部提示词' : '一键生成视频提示词'}
        </Button>
      </div>

      {busy ? (
        <div className="panel prompt-loading-panel">
          <Loader2 size={20} className="spin" />
          <div>
            <strong>
              正在用 {modelMeta.label} 模板为 {storyboard.shots.length} 个镜头撰写提示词
            </strong>
            <span>{modelMeta.note}。会把角色、场景、景别、运镜、光线与时长作为一个连续镜头来描述。</span>
          </div>
        </div>
      ) : null}

      <div className="video-prompt-list">
        {storyboard.shots.map((shot, index) => {
          const draft = drafts[shot.id] || { videoPrompt: shot.videoPrompt, negativePrompt: shot.negativePrompt }
          const hasPrompt = Boolean(draft.videoPrompt.trim())
          return (
            <article key={shot.id} className={cn('video-prompt-card', hasPrompt && 'has-prompt')}>
              <div className="prompt-card-rail">
                <span className="prompt-number">{String(shot.number).padStart(2, '0')}</span>
                <span className="prompt-rail-line" />
                <span className="prompt-frame-type">{shot.shotSize}</span>
              </div>
              <div className="prompt-card-main">
                <div className="prompt-card-head">
                  <div>
                    <span className="prompt-scene">{shot.sceneName}</span>
                    <h4>{shot.title}</h4>
                  </div>
                  <div className="prompt-head-tags">
                    <span>{shot.cameraMove}</span>
                    <span>{shot.duration}s</span>
                    {hasPrompt ? (
                      <span className="prompt-ready">
                        <CheckCircle2 size={12} /> 已就绪
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="prompt-context">
                  <div className="prompt-context-block">
                    <span>画面</span>
                    <p>{shot.description}</p>
                  </div>
                  <div className="prompt-reference">
                    <ImageIcon size={14} />
                    <span>参考</span>
                    {referenceNames(shot).map((name) => (
                      <span key={name} className="ref-chip">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="video-prompt-editor">
                  <div className="editor-label">
                    <span>
                      <Sparkles size={13} /> 视频提示词 · {modelMeta.label} · {modelMeta.language}
                    </span>
                    <span className="prompt-editor-tools">
                      {errors[shot.id] ? <span className="inline-error">{errors[shot.id]}</span> : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={Boolean(busyShots[shot.id])}
                        disabled={Boolean(busyShots[shot.id])}
                        onClick={() => generateOne(shot)}
                      >
                        {draft.videoPrompt ? '重写这一镜' : '生成这一镜'}
                      </Button>
                      <CopyButton text={draft.videoPrompt} />
                    </span>
                  </div>
                  <textarea
                    className="input textarea mono-prompt"
                    rows={promptModel === 'minimax-h3' ? 10 : 5}
                    value={draft.videoPrompt}
                    placeholder={
                      promptModel === 'minimax-h3'
                        ? 'H3 将按 Ref2VA 六段或 T2VA 三段输出；英文正文，中文台词保留在 <d>[Chinese] ...</d> 中。'
                        : '描述这一镜的起幅、动作、运镜与落幅，不要写剪辑点或字幕。'
                    }
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [shot.id]: { ...draft, videoPrompt: event.target.value }
                      }))
                    }
                    onBlur={() => saveShot(shot, draft).catch(() => undefined)}
                  />
                </div>
                {promptModel === 'minimax-h3' ? (
                  <div className="prompt-model-hint">
                    H3 不使用单独的负向提示词：不要字幕、文字、水印等限制已经写入英文正文。
                  </div>
                ) : (
                  <div className="negative-row">
                    <span>避免</span>
                    <input
                      className="input"
                      value={draft.negativePrompt}
                      placeholder="换脸、手部畸形、文字、水印、画面抖动"
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [shot.id]: { ...draft, negativePrompt: event.target.value }
                        }))
                      }
                      onBlur={() => saveShot(shot, draft).catch(() => undefined)}
                    />
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <div className="step-action-bar">
        <div>
          <span className="action-note">
            下一步可以选择角色 / 场景资产、视频模型、分辨率、画幅与时长，逐镜生成视频。
          </span>
        </div>
        <div className="step-action-buttons">
          <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={generate} loading={busy}>
            重写提示词
          </Button>
          <Button variant="primary" icon={<ArrowRight size={16} />} onClick={onNext}>
            进入分镜成片
          </Button>
        </div>
      </div>
    </div>
  )
}
