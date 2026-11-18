import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Sparkles,
  Users,
  WandSparkles
} from 'lucide-react'
import type { AppSettings, Character, ImageGenerateInput, ImageProvider, Project, Scene } from '@shared/types'
import { Button, useToast } from '../../lib/ui'
import { cn, safeError } from '../../lib/utils'

type TargetType = 'character' | 'scene'

export function Step3Visuals({
  project,
  settings,
  updateProject,
  onProjectChange,
  onNext,
  onOpenAssets
}: {
  project: Project
  settings: AppSettings
  updateProject: (patch: Partial<Project>) => Promise<Project>
  onProjectChange: (project: Project) => void
  onNext: () => void
  onOpenAssets: () => void
}): React.ReactElement {
  const notify = useToast()
  const [tab, setTab] = useState<TargetType>('character')
  const [busyIds, setBusyIds] = useState<Record<string, string>>({})
  const [bulk, setBulk] = useState(false)
  const [providerBusy, setProviderBusy] = useState(false)
  const script = project.script
  const provider: ImageProvider = project.imageProvider === 'dreamina' ? 'dreamina' : 'ark'
  const imageResolution: ImageGenerateInput['resolution'] =
    provider === 'dreamina' ? (settings.dreamina.imageResolution as ImageGenerateInput['resolution']) : settings.ark.imageResolution
  const projectRef = useRef(project)
  projectRef.current = project

  const applyProject = (next: Project): void => {
    if (next.updatedAt < projectRef.current.updatedAt) return
    projectRef.current = next
    onProjectChange(next)
  }

  const localizedProjectRef = useRef<string | null>(null)
  useEffect(() => {
    if (!script || localizedProjectRef.current === project.id) return
    localizedProjectRef.current = project.id
    const english = [
      ...script.characters.map((item) => ({ item, targetType: 'character' as const })),
      ...script.scenes.map((item) => ({ item, targetType: 'scene' as const }))
    ].filter(({ item }) => item.prompt && /[A-Za-z]{2,}/.test(item.prompt))
    if (!english.length) return
    setBusyIds((current) => {
      const next = { ...current }
      for (const { item } of english) next[item.id] = 'localize'
      return next
    })
    void Promise.allSettled(
      english.map(({ item, targetType }) =>
        window.dawn.localizeAssetPrompt(project.id, targetType, item.id)
      )
    ).then((results) => {
      for (const result of results) {
        if (result.status === 'fulfilled') applyProject(result.value.project)
      }
      setBusyIds((current) => {
        const next = { ...current }
        for (const { item } of english) delete next[item.id]
        return next
      })
    })
  }, [project.id])

  if (!script) {
    return (
      <div className="panel empty-step-panel">
        <span className="empty-step-icon">
          <ImageIcon size={24} />
        </span>
        <h3>还没有角色与场景资料</h3>
        <p>请先完成剧本创作，破晓会自动提取需要制作参考图的对象。</p>
      </div>
    )
  }

  const imageCount = [...script.characters, ...script.scenes].filter((item) => item.imagePath).length

  const savePrompt = async (targetType: TargetType, targetId: string, prompt: string): Promise<void> => {
    const updated = await window.dawn.saveAssetPrompt(project.id, targetType, targetId, prompt)
    applyProject(updated)
  }

  const generatePrompt = async (targetType: TargetType, targetId: string): Promise<string | undefined> => {
    setBusyIds((current) => ({ ...current, [targetId]: 'prompt' }))
    try {
      const result = await window.dawn.generateAssetPrompt(project.id, targetType, targetId)
      applyProject(result.project)
      return result.prompt
    } catch (error) {
      notify(safeError(error), 'error')
      return undefined
    } finally {
      setBusyIds((current) => {
        const next = { ...current }
        delete next[targetId]
        return next
      })
    }
  }

  const switchProvider = async (next: ImageProvider): Promise<void> => {
    if (next === provider || providerBusy) return
    setProviderBusy(true)
    try {
      applyProject(await updateProject({ imageProvider: next }))
      notify(next === 'dreamina' ? '出图通道已切到即梦画布。' : '出图通道已切回火山方舟。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setProviderBusy(false)
    }
  }

  const generateImage = async (targetType: TargetType, targetId: string, prompt: string): Promise<void> => {
    if (!prompt.trim()) {
      notify('请先生成或填写绘图提示词。', 'error')
      return
    }
    setBusyIds((current) => ({ ...current, [targetId]: 'image' }))
    try {
      await savePrompt(targetType, targetId, prompt)
      const result = await window.dawn.generateImage({
        projectId: project.id,
        targetType,
        targetId,
        prompt,
        ratio: targetType === 'character' ? '3:4' : project.ratio,
        resolution: imageResolution,
        provider
      })
      applyProject(result.project)
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusyIds((current) => {
        const next = { ...current }
        delete next[targetId]
        return next
      })
    }
  }

  const fillMissingPrompts = async (): Promise<void> => {
    const missing = tab === 'character'
      ? script.characters.filter((character) => !character.prompt && !busyIds[character.id])
      : script.scenes.filter((scene) => !scene.prompt && !busyIds[scene.id])
    if (!missing.length) {
      notify(bulk ? '正在生成中，请稍候。' : '当前分类的提示词都已齐备。', 'info')
      return
    }
    setBulk(true)
    setBusyIds((current) => {
      const next = { ...current }
      for (const item of missing) next[item.id] = 'prompt'
      return next
    })
    const results = await Promise.allSettled(
      missing.map((item) => window.dawn.generateAssetPrompt(project.id, tab, item.id))
    )
    let failures = 0
    for (const result of results) {
      if (result.status === 'fulfilled') {
        applyProject(result.value.project)
      } else {
        failures += 1
      }
    }
    setBusyIds((current) => {
      const next = { ...current }
      for (const item of missing) delete next[item.id]
      return next
    })
    setBulk(false)
    if (failures) notify(`有 ${failures} 条提示词生成失败，可单独重试。`, 'error')
  }

  return (
    <div className="visual-step">
      <div className="handoff-banner">
        <div className="handoff-icon">
          <Sparkles size={17} />
        </div>
        <div>
          <strong>剧本中的角色与场景已就位</strong>
          <span>
            {script.characters.length} 个角色 · {script.scenes.length} 个场景 · 已生成 {imageCount} 张参考图
          </span>
        </div>
        <button className="text-button" onClick={onOpenAssets}>
          打开资产库
        </button>
      </div>

      <div className="visual-toolbar">
        <div className="segmented-tabs">
          <button className={cn(tab === 'character' && 'active')} onClick={() => setTab('character')}>
            <Users size={15} /> 角色 <span>{script.characters.length}</span>
          </button>
          <button className={cn(tab === 'scene' && 'active')} onClick={() => setTab('scene')}>
            <MapPin size={15} /> 场景 <span>{script.scenes.length}</span>
          </button>
        </div>
        <div className="visual-toolbar-right">
          <div className="segmented-tabs">
            <button
              className={cn(provider === 'ark' && 'active')}
              disabled={providerBusy}
              onClick={() => void switchProvider('ark')}
            >
              方舟 Seedream
            </button>
            <button
              className={cn(provider === 'dreamina' && 'active')}
              disabled={providerBusy}
              onClick={() => void switchProvider('dreamina')}
            >
              即梦画布
            </button>
          </div>
          <span className="model-note">
            <Sparkles size={13} />
            {provider === 'ark'
              ? `Seedream 5.0 Flash · ${settings.ark.imageResolution}`
              : `即梦 ${settings.dreamina.imageModel} · ${settings.dreamina.imageResolution}`}
          </span>
          <Button variant="ghost" size="sm" loading={bulk} onClick={fillMissingPrompts} icon={<WandSparkles size={14} />}>
            补齐当前分类提示词
          </Button>
        </div>
      </div>

      {tab === 'character' ? (
        <div className="visual-grid">
          {script.characters.map((character) => (
            <VisualCard
              key={character.id}
              targetType="character"
              target={character}
              busy={busyIds[character.id]}
              onSavePrompt={savePrompt}
              onGeneratePrompt={generatePrompt}
              onGenerateImage={generateImage}
            />
          ))}
        </div>
      ) : (
        <div className="visual-grid">
          {script.scenes.map((scene) => (
            <VisualCard
              key={scene.id}
              targetType="scene"
              target={scene}
              busy={busyIds[scene.id]}
              onSavePrompt={savePrompt}
              onGeneratePrompt={generatePrompt}
              onGenerateImage={generateImage}
            />
          ))}
        </div>
      )}

      <div className="tip-strip">
        <ImageIcon size={15} />
        <span>
          角色参考图固定为 3:4 定妆照，场景参考图使用项目画幅 {project.ratio}。当前出图通道：
          {provider === 'ark' ? '火山方舟 Seedream' : '本机即梦画布 CLI'}。生成的图片与提示词会自动进入资产库，供后续视频生成引用。
        </span>
      </div>

      <div className="step-action-bar">
        <div>
          <span className="action-note">可以继续补充资产，也可以直接进入视频提示词阶段。</span>
        </div>
        <div className="step-action-buttons">
          <Button variant="ghost" onClick={onOpenAssets}>
            查看资产
          </Button>
          <Button variant="primary" icon={<ArrowRight size={16} />} onClick={onNext}>
            进入视频提示词
          </Button>
        </div>
      </div>
    </div>
  )
}

function VisualCard({
  targetType,
  target,
  busy,
  onSavePrompt,
  onGeneratePrompt,
  onGenerateImage
}: {
  targetType: TargetType
  target: Character | Scene
  busy?: string
  onSavePrompt: (targetType: TargetType, targetId: string, prompt: string) => Promise<void>
  onGeneratePrompt: (targetType: TargetType, targetId: string) => Promise<string | undefined>
  onGenerateImage: (targetType: TargetType, targetId: string, prompt: string) => Promise<void>
}): React.ReactElement {
  const [prompt, setPrompt] = useState(target.prompt || '')
  const isCharacter = targetType === 'character'
  const character = target as Character
  const scene = target as Scene

  useEffect(() => {
    setPrompt(target.prompt || '')
  }, [target.prompt])

  const generatePrompt = async (): Promise<void> => {
    const generated = await onGeneratePrompt(targetType, target.id)
    if (generated) setPrompt(generated)
  }

  return (
    <article className={cn('visual-card', isCharacter ? 'visual-card-character' : 'visual-card-scene')}>
      <div className="visual-preview">
        {target.imagePath ? (
          <img src={window.dawn.fileUrl(target.imagePath)} alt={target.name} />
        ) : (
          <div className="visual-placeholder">
            <div className="placeholder-lines" />
            <span className="placeholder-initial">{target.name.slice(0, 1)}</span>
            <span className="placeholder-kind">{isCharacter ? 'CHARACTER PLATE' : 'LOCATION PLATE'}</span>
          </div>
        )}
        <div className="visual-status">
          {target.imagePath ? (
            <>
              <CheckCircle2 size={13} /> 已生成
            </>
          ) : target.prompt ? (
            '待生成图片'
          ) : (
            '待生成提示词'
          )}
        </div>
      </div>
      <div className="visual-content">
        <div className="visual-title-row">
          <div>
            <span className="visual-kind">{isCharacter ? character.role || '角色' : `${scene.type} · ${scene.time}`}</span>
            <h4>{target.name}</h4>
          </div>
        </div>
        <p className="visual-summary">{isCharacter ? character.oneLine || character.description : scene.description}</p>
        {isCharacter ? (
          <div className="visual-tags">
            <span>{character.gender}</span>
            <span>{character.age}</span>
          </div>
        ) : (
          <div className="visual-tags">
            <span>{scene.location}</span>
            <span>{scene.atmosphere}</span>
          </div>
        )}
        <label className="prompt-label">绘图提示词</label>
        <textarea
          className="input textarea visual-prompt"
          rows={4}
          value={prompt}
          placeholder="点击「生成提示词」，或直接写下你想要的画面。"
          onChange={(event) => setPrompt(event.target.value)}
          onBlur={() => {
            if (prompt !== target.prompt) onSavePrompt(targetType, target.id, prompt).catch(() => undefined)
          }}
        />
        <div className="visual-actions">
          <Button
            size="sm"
            variant="secondary"
            loading={busy === 'prompt'}
            disabled={Boolean(busy)}
            icon={<WandSparkles size={14} />}
            onClick={generatePrompt}
          >
            生成提示词
          </Button>
          <Button
            size="sm"
            variant="primary"
            loading={busy === 'image'}
            disabled={Boolean(busy)}
            icon={<ImageIcon size={14} />}
            onClick={() => onGenerateImage(targetType, target.id, prompt)}
          >
            生成参考图
          </Button>
        </div>
        {busy === 'image' ? (
          <div className="inline-generation-state small">
            <Loader2 size={14} className="spin" />
            <span>正在生成 2K 参考图…</span>
          </div>
        ) : null}
      </div>
    </article>
  )
}
