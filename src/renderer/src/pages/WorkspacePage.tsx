import React, { useCallback } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  Check,
  Clapperboard,
  FolderOpen,
  Lock,
  Sparkles
} from 'lucide-react'
import type { AppState, Project, WorkflowStep } from '@shared/types'
import { Button, useToast } from '../lib/ui'
import { cn, progressOf, safeError, STEP_DESCRIPTIONS, STEP_NAMES } from '../lib/utils'
import { Step1Script } from './steps/Step1Script'
import { Step2Storyboard } from './steps/Step2Storyboard'
import { Step3Visuals } from './steps/Step3Visuals'
import { Step4VideoPrompts } from './steps/Step4VideoPrompts'
import { Step5Render } from './steps/Step5Render'

export function WorkspacePage({
  state,
  project,
  step,
  onStepChange,
  onProjectChange,
  onStateChange,
  onOpenProjects,
  onOpenAssets,
  onSettings
}: {
  state: AppState
  project?: Project
  step: WorkflowStep
  onStepChange: (step: WorkflowStep) => void
  onProjectChange: (project: Project) => void
  onStateChange: (state: AppState) => void
  onOpenProjects: () => void
  onOpenAssets: () => void
  onSettings: () => void
}): React.ReactElement {
  const notify = useToast()

  const updateProject = useCallback(
    async (patch: Partial<Project>): Promise<Project> => {
      if (!project) throw new Error('项目不存在')
      try {
        const updated = await window.dawn.updateProject(project.id, patch)
        onProjectChange(updated)
        return updated
      } catch (error) {
        notify(safeError(error), 'error')
        throw error
      }
    },
    [project, notify, onProjectChange]
  )

  const next = useCallback(
    async (from: WorkflowStep, patch?: Partial<Project>) => {
      if (!project) return
      const completed = Array.from(
        new Set([...(project.completedSteps || []), from, ...(patch?.completedSteps || [])])
      ) as WorkflowStep[]
      const target = Math.min(from + 1, 5) as WorkflowStep
      try {
        await updateProject({
          ...patch,
          completedSteps: completed,
          currentStep: target > from ? target : project.currentStep
        })
        onStepChange(target)
      } catch {
        // updateProject already reported the error
      }
    },
    [project, updateProject, onStepChange]
  )

  const canOpen = (target: WorkflowStep): boolean => {
    if (!project) return false
    if (target === 1) return true
    for (let index = 1; index < target; index += 1) {
      if (!project.completedSteps.includes(index as WorkflowStep)) return false
    }
    return true
  }

  const navigate = (target: WorkflowStep): void => {
    if (!canOpen(target)) {
      notify(`请先完成第 ${target - 1} 步「${STEP_NAMES[target - 2]}」。`, 'error')
      return
    }
    onStepChange(target)
    updateProject({ currentStep: target }).catch(() => undefined)
  }

  if (!project) {
    return (
      <div className="page workspace-empty-page">
        <div className="workspace-empty">
          <span className="workspace-empty-mark">
            <Clapperboard size={32} />
          </span>
          <span className="eyebrow">WORKSPACE / 工作区</span>
          <h1>请先选择一个项目</h1>
          <p>工作区按五步推进创作。打开已有项目，或从项目页新建一条创作线。</p>
          <Button variant="primary" icon={<FolderOpen size={17} />} onClick={onOpenProjects}>
            前往项目页
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="page workspace-page">
      <div className="workspace-topline">
        <button className="back-link" onClick={onOpenProjects}>
          <ArrowLeft size={15} /> 所有项目
        </button>
        <div className="workspace-meta">
          <span>{project.style}</span>
          <span className="meta-dot" />
          <span>{project.ratio}</span>
          <span className="meta-dot" />
          <span>{project.duration} 秒</span>
        </div>
      </div>

      <header className="workspace-header">
        <div>
          <div className="workspace-project-code">
            PROJECT / {project.id.slice(-6).toUpperCase()}
          </div>
          <h1>{project.name}</h1>
          <p>{project.idea || project.script?.logline || '在这条创作线上，故事正在展开。'}</p>
        </div>
        <div className="workspace-header-actions">
          <Button variant="ghost" icon={<Boxes size={16} />} onClick={onOpenAssets}>
            资产库
          </Button>
          <div className="workspace-progress">
            <span>{progressOf(project.completedSteps)}%</span>
            <div className="mini-progress">
              <span style={{ width: `${progressOf(project.completedSteps)}%` }} />
            </div>
          </div>
        </div>
      </header>

      <div className="stepper">
        {STEP_NAMES.map((name, index) => {
          const stepNumber = (index + 1) as WorkflowStep
          const done = project.completedSteps.includes(stepNumber)
          const current = step === stepNumber
          const locked = !canOpen(stepNumber) && !done
          return (
            <React.Fragment key={name}>
              <button
                className={cn('step-item', current && 'step-current', done && 'step-done', locked && 'step-locked')}
                onClick={() => navigate(stepNumber)}
              >
                <span className="step-badge">
                  {done && !current ? <Check size={13} /> : locked ? <Lock size={12} /> : stepNumber}
                </span>
                <span className="step-copy">
                  <span className="step-label">{name}</span>
                  <span className="step-sub">{STEP_DESCRIPTIONS[index]}</span>
                </span>
              </button>
              {index < STEP_NAMES.length - 1 ? (
                <span className={cn('step-connector', done && 'step-connector-done')} />
              ) : null}
            </React.Fragment>
          )
        })}
      </div>

      <div className="step-stage">
        <div className="step-stage-head">
          <div>
            <span className="eyebrow">
              STEP {String(step).padStart(2, '0')} / {STEP_NAMES[step - 1]}
            </span>
            <h2>{STEP_DESCRIPTIONS[step - 1]}</h2>
          </div>
          {project.completedSteps.includes(step) ? (
            <span className="step-complete-mark">
              <Check size={13} /> 已完成
            </span>
          ) : (
            <span className="step-in-progress">
              <Sparkles size={13} /> 进行中
            </span>
          )}
        </div>

        {step === 1 ? (
          <Step1Script
            project={project}
            updateProject={updateProject}
            onProjectChange={onProjectChange}
            onNext={() => next(1)}
          />
        ) : null}
        {step === 2 ? (
          <Step2Storyboard
            project={project}
            updateProject={updateProject}
            onProjectChange={onProjectChange}
            onNext={() => next(2)}
            onGoStep={navigate}
          />
        ) : null}
        {step === 3 ? (
          <Step3Visuals
            project={project}
            settings={state.settings}
            updateProject={updateProject}
            onProjectChange={onProjectChange}
            onNext={() => next(3)}
            onOpenAssets={onOpenAssets}
          />
        ) : null}
        {step === 4 ? (
          <Step4VideoPrompts
            project={project}
            updateProject={updateProject}
            onProjectChange={onProjectChange}
            onNext={() => next(4)}
          />
        ) : null}
        {step === 5 ? (
          <Step5Render
            state={state}
            project={project}
            updateProject={updateProject}
            onProjectChange={onProjectChange}
            onSettings={onSettings}
            onOpenAssets={onOpenAssets}
          />
        ) : null}
      </div>

      <div className="workspace-footer-nav">
        <div>
          {step > 1 ? (
            <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => navigate((step - 1) as WorkflowStep)}>
              上一步
            </Button>
          ) : null}
        </div>
        <span className="footer-step-note">STEP {step} OF 5 · 所有内容保存在本机</span>
        <div>
          {step < 5 ? (
            <Button
              variant="secondary"
              icon={<ArrowRight size={16} />}
              onClick={() => navigate((step + 1) as WorkflowStep)}
            >
              下一步
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
