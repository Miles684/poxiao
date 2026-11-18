import React, { useState } from 'react'
import {
  ArrowRight,
  Camera,
  Clapperboard,
  Clock3,
  Film,
  Loader2,
  Move3d,
  RefreshCw,
  Sparkles,
  WandSparkles,
  ZoomIn
} from 'lucide-react'
import type { Project, WorkflowStep } from '@shared/types'
import { Button, useToast } from '../../lib/ui'
import { safeError } from '../../lib/utils'

export function Step2Storyboard({
  project,
  updateProject,
  onProjectChange,
  onNext,
  onGoStep
}: {
  project: Project
  updateProject: (patch: Partial<Project>) => Promise<Project>
  onProjectChange: (project: Project) => void
  onNext: () => void
  onGoStep: (step: WorkflowStep) => void
}): React.ReactElement {
  const notify = useToast()
  const [busy, setBusy] = useState(false)
  const script = project.script
  const storyboard = project.storyboard

  const generate = async (): Promise<void> => {
    if (!script) {
      notify('请先完成剧本创作。', 'error')
      return
    }
    setBusy(true)
    try {
      const updated = await window.dawn.generateStoryboard(project.id)
      onProjectChange(updated)
      notify(`已拆解为 ${updated.storyboard?.shots.length || 0} 个镜头。`, 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!script) {
    return (
      <div className="panel empty-step-panel">
        <span className="empty-step-icon">
          <Clapperboard size={24} />
        </span>
        <h3>分镜台还没有剧本</h3>
        <p>先完成第一步的剧本创作，分镜页会自动载入剧本、角色和场景。</p>
        <Button variant="primary" icon={<ArrowRight size={16} />} onClick={() => onGoStep(1)}>
          返回剧本创作
        </Button>
      </div>
    )
  }

  return (
    <div className="storyboard-step">
      <div className="handoff-banner">
        <div className="handoff-icon">
          <Sparkles size={17} />
        </div>
        <div>
          <strong>已自动载入第 1 步的创作内容</strong>
          <span>
            《{script.title}》 · {script.characters.length} 个角色 · {script.scenes.length} 个场景 · {project.duration} 秒
          </span>
        </div>
        <button className="text-button" onClick={() => onGoStep(1)}>
          查看剧本
        </button>
      </div>

      {!storyboard ? (
        <div className="storyboard-empty-grid">
          <div className="panel screenplay-preview">
            <div className="document-toolbar">
              <div>
                <span className="eyebrow">SOURCE / SCREENPLAY</span>
                <h4>{script.title}</h4>
              </div>
              <span className="source-tag">自动载入</span>
            </div>
            <div className="screenplay-preview-text">{script.script.slice(0, 2600)}</div>
            <div className="screenplay-preview-fade" />
          </div>
          <div className="panel generate-board-panel">
            <div className="generate-board-art">
              <div className="board-frame frame-a" />
              <div className="board-frame frame-b" />
              <div className="board-frame frame-c" />
              <Clapperboard size={28} />
            </div>
            <span className="eyebrow">STORYBOARD DIRECTOR</span>
            <h3>把文字拆成镜头</h3>
            <p>
              破晓会保留剧本的动作与情绪，并为每一镜填写景别、机位、运动、光线、对白和转场。
              全片预计拆为 {project.duration <= 60 ? '8' : project.duration <= 120 ? '12' : '16'} 个左右的镜头。
            </p>
            <div className="generate-board-tags">
              <span>逐镜画面</span>
              <span>镜头语言</span>
              <span>时长节奏</span>
            </div>
            <Button variant="primary" loading={busy} icon={<WandSparkles size={16} />} onClick={generate}>
              {busy ? '正在拆解分镜…' : '生成分镜'}
            </Button>
            {busy ? (
              <div className="inline-generation-state">
                <Loader2 size={16} className="spin" />
                <span>正在设计镜头顺序与画面节奏，通常需要 30–90 秒。</span>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div className="storyboard-toolbar">
            <div className="storyboard-stats">
              <div>
                <span>镜头数</span>
                <strong>{storyboard.shots.length}</strong>
              </div>
              <div>
                <span>总时长</span>
                <strong>{storyboard.totalDuration}s</strong>
              </div>
              <div>
                <span>平均镜长</span>
                <strong>
                  {(storyboard.totalDuration / Math.max(storyboard.shots.length, 1)).toFixed(1)}s
                </strong>
              </div>
              <div>
                <span>目标时长</span>
                <strong>{project.duration}s</strong>
              </div>
            </div>
            <Button variant="ghost" size="sm" loading={busy} icon={<RefreshCw size={14} />} onClick={generate}>
              重新拆解
            </Button>
          </div>

          {storyboard.styleNote ? (
            <div className="style-note">
              <Film size={15} />
              <div>
                <span>视觉连续性</span>
                <p>{storyboard.styleNote}</p>
              </div>
            </div>
          ) : null}

          <div className="shot-grid">
            {storyboard.shots.map((shot, index) => (
              <article className="shot-card" key={shot.id}>
                <div className={`shot-frame shot-frame-${index % 5}`}>
                  <div className="frame-grid" />
                  <span className="frame-number">{String(shot.number).padStart(2, '0')}</span>
                  <span className="frame-duration">{shot.duration}s</span>
                  <div className="frame-caption">
                    <span>{shot.sceneName}</span>
                    <strong>{shot.title}</strong>
                  </div>
                </div>
                <div className="shot-body">
                  <div className="shot-meta-line">
                    <span>{shot.shotSize}</span>
                    <span>{shot.cameraAngle}</span>
                    <span>{shot.cameraMove}</span>
                  </div>
                  <p className="shot-description">{shot.description}</p>
                  {shot.action ? (
                    <p className="shot-action">
                      <Move3d size={13} /> {shot.action}
                    </p>
                  ) : null}
                  <div className="shot-details">
                    {shot.dialogue ? (
                      <div>
                        <span>对白</span>
                        <p>{shot.dialogue}</p>
                      </div>
                    ) : null}
                    <div className="shot-detail-row">
                      <span>
                        <Clock3 size={12} /> {shot.sound || '环境声'}
                      </span>
                      <span>
                        <Camera size={12} /> {shot.transition || '硬切'}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {storyboard.notes ? (
            <div className="storyboard-notes">
              <span className="eyebrow">DIRECTOR'S NOTE</span>
              <p>{storyboard.notes}</p>
            </div>
          ) : null}

          <div className="step-action-bar">
            <div>
              <span className="action-note">
                <ZoomIn size={14} /> 下一步为角色与场景生成参考图，确保跨镜头的视觉一致性。
              </span>
            </div>
            <Button variant="primary" icon={<ArrowRight size={16} />} onClick={onNext}>
              进入视觉资产
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
