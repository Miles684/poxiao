import React, { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  RefreshCw,
  Sparkles,
  Users,
  MapPin,
  WandSparkles
} from 'lucide-react'
import type { Project } from '@shared/types'
import { Button, Field, Select, useToast } from '../../lib/ui'
import { RATIOS, STYLE_PRESETS, formatDate, safeError } from '../../lib/utils'

export function Step1Script({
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
  const [form, setForm] = useState({
    name: project.name,
    idea: project.idea,
    style: project.style,
    ratio: project.ratio,
    duration: project.duration,
    audience: project.audience,
    brief: project.brief
  })
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(!project.script)
  const [showFullScript, setShowFullScript] = useState(false)

  const generate = async (): Promise<void> => {
    if (!form.idea.trim()) {
      notify('请先写下你的创意。', 'error')
      return
    }
    setBusy(true)
    try {
      await updateProject({
        name: form.name.trim() || project.name,
        idea: form.idea.trim(),
        style: form.style,
        ratio: form.ratio,
        duration: form.duration,
        audience: form.audience,
        brief: form.brief
      })
      const updated = await window.dawn.generateScript(project.id)
      onProjectChange(updated)
      setEditing(false)
      notify('剧本、角色与场景已生成。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const script = project.script

  return (
    <div className="script-step">
      {!script || editing ? (
        <div className="panel script-brief-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">CREATIVE BRIEF</span>
              <h3>{script ? '调整创作简报并重写' : '写下故事的起点'}</h3>
              <p>不用写完整故事，一个画面、一个矛盾或一句话就够。DeepSeek 会把它发展成可拍摄的剧本。</p>
            </div>
            {script ? (
              <button className="icon-btn" onClick={() => setEditing(false)} title="收起">
                <ChevronUp size={18} />
              </button>
            ) : null}
          </div>
          <div className="form-grid brief-grid">
            <Field label="项目名称" className="span-2">
              <input className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field
              label="你的创意"
              required
              className="span-2"
              hint="破晓会保留你的原始意图，同时补足人物动机、冲突与视觉细节。"
            >
              <textarea
                className="input textarea idea-textarea"
                rows={6}
                value={form.idea}
                onChange={(event) => setForm({ ...form, idea: event.target.value })}
                placeholder="例如：暴雨夜，一名失忆的邮差在废弃车站发现一封写给自己的信，邮戳日期却是明天。"
              />
            </Field>
            <Field label="视觉风格">
              <Select value={form.style} onChange={(event) => setForm({ ...form, style: event.target.value })}>
                {STYLE_PRESETS.map((style) => (
                  <option key={style}>{style}</option>
                ))}
              </Select>
            </Field>
            <Field label="画幅比例">
              <Select value={form.ratio} onChange={(event) => setForm({ ...form, ratio: event.target.value })}>
                {RATIOS.map((ratio) => (
                  <option key={ratio}>{ratio}</option>
                ))}
              </Select>
            </Field>
            <Field label="目标时长（秒）">
              <input
                className="input"
                type="number"
                min={15}
                max={600}
                value={form.duration}
                onChange={(event) => setForm({ ...form, duration: Number(event.target.value) })}
              />
            </Field>
            <Field label="目标受众">
              <input className="input" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })} />
            </Field>
            <Field label="补充要求" className="span-2">
              <textarea
                className="input textarea"
                rows={3}
                value={form.brief}
                onChange={(event) => setForm({ ...form, brief: event.target.value })}
                placeholder="例如：全片无对白、不要旁白、必须出现雨夜与老式站台、结尾留白。"
              />
            </Field>
          </div>
          <div className="panel-foot">
            <span className="foot-note">
              <Sparkles size={14} /> 使用 deepseek-v4.1-flash 生成
            </span>
            <Button variant="primary" loading={busy} icon={<WandSparkles size={16} />} onClick={generate}>
              {busy ? '正在构思剧本…' : script ? '重新生成剧本' : '生成剧本'}
            </Button>
          </div>
          {busy ? (
            <div className="inline-generation-state">
              <Loader2 size={16} className="spin" />
              <span>正在建立人物关系、场景结构与视觉基调，通常需要 30–90 秒。</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {script ? (
        <>
          <div className="result-head">
            <div className="result-head-main">
              <span className="result-badge">
                <FileText size={14} /> 剧本已成稿
              </span>
              <h3>{script.title}</h3>
              <p>{script.logline}</p>
            </div>
            <div className="result-head-actions">
              <span className="generated-at">{formatDate(script.createdAt)}</span>
              <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={() => setEditing(true)}>
                调整简报
              </Button>
            </div>
          </div>

          <div className="script-layout">
            <div className="panel script-document">
              <div className="document-toolbar">
                <div>
                  <span className="eyebrow">SCREENPLAY</span>
                  <h4>完整剧本</h4>
                </div>
                <div className="document-tools">
                  <span>{script.script.length.toLocaleString()} 字</span>
                  <button className="text-button" onClick={() => setShowFullScript((value) => !value)}>
                    {showFullScript ? '收起' : '展开阅读'} {showFullScript ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>
              </div>
              <div className={showFullScript ? 'script-text is-expanded' : 'script-text'}>
                {renderScript(script.script, showFullScript)}
              </div>
              {!showFullScript && script.script.length > 2800 ? (
                <div className="script-fade">
                  <button className="text-button" onClick={() => setShowFullScript(true)}>
                    展开全部剧本 <ChevronDown size={14} />
                  </button>
                </div>
              ) : null}
            </div>

            <aside className="script-aside">
              <div className="panel script-summary">
                <span className="eyebrow">STORY NOTES</span>
                <h4>故事档案</h4>
                <dl className="summary-list">
                  <div>
                    <dt>类型</dt>
                    <dd>{script.genre || '—'}</dd>
                  </div>
                  <div>
                    <dt>情绪</dt>
                    <dd>{script.tone || '—'}</dd>
                  </div>
                  <div>
                    <dt>主题</dt>
                    <dd>{script.theme || '—'}</dd>
                  </div>
                  <div>
                    <dt>视觉</dt>
                    <dd>{script.visualStyle || '—'}</dd>
                  </div>
                </dl>
                <div className="summary-synopsis">
                  <span>故事梗概</span>
                  <p>{script.synopsis || '—'}</p>
                </div>
              </div>

              <div className="panel asset-extract">
                <div className="asset-extract-head">
                  <div>
                    <span className="eyebrow">EXTRACTED</span>
                    <h4>已提取的视觉资产</h4>
                  </div>
                  <span className="count-badge">{script.characters.length + script.scenes.length}</span>
                </div>
                <div className="extract-group">
                  <span className="extract-group-label">
                    <Users size={14} /> 角色 · {script.characters.length}
                  </span>
                  {script.characters.map((character) => (
                    <div key={character.id} className="extract-row">
                      <span className="extract-avatar">{character.name.slice(0, 1)}</span>
                      <div>
                        <strong>{character.name}</strong>
                        <span>{character.oneLine || character.role}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="extract-group">
                  <span className="extract-group-label">
                    <MapPin size={14} /> 场景 · {script.scenes.length}
                  </span>
                  {script.scenes.map((scene) => (
                    <div key={scene.id} className="extract-row">
                      <span className="extract-scene-mark">
                        <BookOpen size={12} />
                      </span>
                      <div>
                        <strong>{scene.name}</strong>
                        <span>
                          {scene.type} · {scene.time}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          <div className="step-action-bar">
            <div>
              <span className="action-note">下一步会把这份剧本自动带入分镜台，拆解为逐镜画面。</span>
            </div>
            <Button variant="primary" icon={<ArrowRight size={16} />} onClick={onNext}>
              进入分镜设计
            </Button>
          </div>
        </>
      ) : null}
    </div>
  )
}

function renderScript(text: string, expanded: boolean): React.ReactNode {
  const display = expanded ? text : text.slice(0, 2800)
  const lines = display.split(/\r?\n/)
  return lines.map((line, index) => {
    if (!line.trim()) return <React.Fragment key={index}>{'\n'}</React.Fragment>
    if (/^(第[一二三四五六七八九十]+场|INT\.|EXT\.|内景|外景)/.test(line.trim())) {
      return (
        <h5 key={index} className="script-scene-heading">
          {line}
        </h5>
      )
    }
    if (/^[A-Za-z\u4e00-\u9fa5]{2,12}[：:]\s*$/.test(line.trim())) {
      return (
        <p key={index} className="script-character">
          {line}
        </p>
      )
    }
    return (
      <p key={index} className="script-line">
        {line}
      </p>
    )
  })
}
