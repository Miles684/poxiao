import React, { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Clapperboard,
  Clock3,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Trash2
} from 'lucide-react'
import type { AppState, Project, ProjectCreateInput } from '@shared/types'
import { PageHeader } from '../components/PageHeader'
import { Button, EmptyState, Field, Modal, Select, useToast } from '../lib/ui'
import { RATIOS, STYLE_PRESETS, cn, formatDate, progressOf, safeError, STEP_NAMES } from '../lib/utils'

const NEW_PROJECT_DEFAULT: ProjectCreateInput = {
  name: '',
  idea: '',
  style: '电影写实',
  ratio: '16:9',
  duration: 90,
  audience: '大众',
  brief: ''
}

export function ProjectsPage({
  state,
  onStateChange,
  currentId,
  onOpenProject
}: {
  state: AppState
  onStateChange: (state: AppState) => void
  currentId?: string
  onOpenProject: (project: Project) => void
}): React.ReactElement {
  const notify = useToast()
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<ProjectCreateInput>(NEW_PROJECT_DEFAULT)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)
  const [renameTarget, setRenameTarget] = useState<Project | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const completed = state.projects.filter((project) => project.status === 'completed').length
    const assets = state.assets.length
    return { completed, assets }
  }, [state.projects, state.assets])

  const create = async (): Promise<void> => {
    if (!form.name.trim()) {
      notify('请先给项目起一个名字。', 'error')
      return
    }
    if (!form.idea.trim()) {
      notify('请写下一句话创意，剧本会从这里生长出来。', 'error')
      return
    }
    setSaving(true)
    try {
      const project = await window.dawn.createProject({ ...form, name: form.name.trim() })
      const next = { ...state, projects: [project, ...state.projects] }
      onStateChange(next)
      setCreateOpen(false)
      setForm(NEW_PROJECT_DEFAULT)
      notify('项目已创建，开始第一步剧本创作。', 'success')
      onOpenProject(project)
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!deleteTarget) return
    setSaving(true)
    try {
      const next = await window.dawn.deleteProject(deleteTarget.id)
      onStateChange(next)
      notify('项目已删除。', 'success')
      setDeleteTarget(null)
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const rename = async (): Promise<void> => {
    if (!renameTarget || !renameValue.trim()) return
    setSaving(true)
    try {
      const project = await window.dawn.updateProject(renameTarget.id, { name: renameValue.trim() })
      onStateChange({ ...state, projects: state.projects.map((item) => (item.id === project.id ? project : item)) })
      setRenameTarget(null)
      notify('项目名称已更新。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="PROJECTS / 项目"
        title="从一句话，走向一部片子。"
        description="每个项目是一条完整的创作线：剧本、分镜、视觉资产、视频提示词与成片都留在这里。"
        actions={
          <Button variant="primary" icon={<Plus size={17} />} onClick={() => setCreateOpen(true)}>
            新建项目
          </Button>
        }
      />

      <div className="stat-strip">
        <div className="stat-cell">
          <span className="stat-label">进行中的项目</span>
          <strong>{state.projects.length}</strong>
          <span className="stat-note">条创作线</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">已完成成片</span>
          <strong>{counts.completed}</strong>
          <span className="stat-note">部短片</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">本地资产</span>
          <strong>{counts.assets}</strong>
          <span className="stat-note">张图 / 条视频 / 份提示词</span>
        </div>
        <div className="stat-cell stat-cell-accent">
          <span className="stat-label">工作流</span>
          <strong>5</strong>
          <span className="stat-note">步从灵感到成片</span>
        </div>
      </div>

      {state.projects.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<FolderPlus size={28} />}
            title="还没有项目"
            description="新建一个项目，把你的一句话创意交给破晓。所有生成内容都会自动保存在本机。"
            action={
              <Button variant="primary" icon={<Plus size={17} />} onClick={() => setCreateOpen(true)}>
                新建第一个项目
              </Button>
            }
          />
        </div>
      ) : (
        <div className="project-grid">
          {state.projects.map((project, index) => (
            <article
              key={project.id}
              className={cn('project-card', currentId === project.id && 'project-card-current')}
            >
              <div className="project-cover" onClick={() => onOpenProject(project)}>
                {project.script?.scenes.find((scene) => scene.imagePath)?.imagePath ? (
                  <img
                    src={window.dawn.fileUrl(project.script.scenes.find((scene) => scene.imagePath)!.imagePath!)}
                    alt=""
                  />
                ) : project.script?.characters.find((character) => character.imagePath)?.imagePath ? (
                  <img
                    src={window.dawn.fileUrl(project.script.characters.find((character) => character.imagePath)!.imagePath!)}
                    alt=""
                  />
                ) : (
                  <div className={cn('project-cover-art', `cover-art-${index % 4}`)}>
                    <span className="cover-ring" />
                    <span className="cover-sun" />
                    <span className="cover-line" />
                    <span className="cover-index">NO. {String(index + 1).padStart(2, '0')}</span>
                  </div>
                )}
                <div className="project-cover-overlay">
                  <span className="project-ratio">{project.ratio}</span>
                  <span className="project-status">{project.status === 'completed' ? '已完成' : '进行中'}</span>
                </div>
              </div>
              <div className="project-card-body">
                <div className="project-card-head">
                  <div>
                    <span className="project-style">{project.style}</span>
                    <h3 onClick={() => onOpenProject(project)}>{project.name}</h3>
                  </div>
                  <div className="project-menu-wrap">
                    <button className="icon-btn" onClick={() => setMenuId(menuId === project.id ? null : project.id)}>
                      <MoreHorizontal size={18} />
                    </button>
                    {menuId === project.id ? (
                      <div className="mini-menu">
                        <button
                          onClick={() => {
                            setRenameTarget(project)
                            setRenameValue(project.name)
                            setMenuId(null)
                          }}
                        >
                          <Pencil size={14} /> 重命名
                        </button>
                        <button
                          className="danger"
                          onClick={() => {
                            setDeleteTarget(project)
                            setMenuId(null)
                          }}
                        >
                          <Trash2 size={14} /> 删除项目
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <p className="project-idea">{project.idea || project.script?.logline || '尚未写下创意'}</p>
                <div className="project-progress-row">
                  <div className="mini-progress">
                    <span style={{ width: `${progressOf(project.completedSteps)}%` }} />
                  </div>
                  <span>{progressOf(project.completedSteps)}%</span>
                </div>
                <div className="project-steps">
                  {STEP_NAMES.map((name, stepIndex) => (
                    <span
                      key={name}
                      className={cn('step-dot', project.completedSteps.includes((stepIndex + 1) as 1) && 'done')}
                      title={name}
                    />
                  ))}
                  <span className="project-step-name">{STEP_NAMES[Math.min(project.currentStep - 1, 4)]}</span>
                </div>
                <div className="project-card-foot">
                  <span className="project-date">
                    <Clock3 size={13} /> {formatDate(project.updatedAt)}
                  </span>
                  <button className="project-open" onClick={() => onOpenProject(project)}>
                    进入工作区 <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        title="新建项目"
        subtitle="先写下起点，破晓会陪你把故事长成剧本。"
        onClose={() => setCreateOpen(false)}
        width={680}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              取消
            </Button>
            <Button variant="primary" loading={saving} icon={<Sparkles size={16} />} onClick={create}>
              创建并开始
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="项目名称" required className="span-2">
            <input
              className="input"
              value={form.name}
              autoFocus
              placeholder="例如：雾港来信"
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field
            label="一句话创意"
            required
            hint="可以是一个画面、一个矛盾、一个人物，或你脑海中挥之不去的瞬间。"
            className="span-2"
          >
            <textarea
              className="input textarea"
              rows={4}
              value={form.idea}
              placeholder="例如：一名灯塔守夜人收到一封来自十年前的信，信中提到的人却从未存在过。"
              onChange={(event) => setForm({ ...form, idea: event.target.value })}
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
          <Field label="目标时长（秒）" hint="建议 60–180 秒，分镜会按时长自动拆分。">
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
            <input
              className="input"
              value={form.audience}
              placeholder="例如：青年、家庭、品牌客户"
              onChange={(event) => setForm({ ...form, audience: event.target.value })}
            />
          </Field>
          <Field label="补充要求" className="span-2" hint="例如：不要旁白、全片无对白、必须出现雨夜、品牌色为墨绿。">
            <textarea
              className="input textarea"
              rows={3}
              value={form.brief}
              onChange={(event) => setForm({ ...form, brief: event.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="删除项目"
        subtitle="项目数据与本地资产文件会一起移除，此操作不可撤销。"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              保留
            </Button>
            <Button variant="danger" loading={saving} onClick={remove}>
              确认删除
            </Button>
          </>
        }
      >
        <div className="confirm-copy">
          <strong>{deleteTarget?.name}</strong>
          <p>如果只想暂时不创作，建议保留项目，之后随时回到这里继续。</p>
        </div>
      </Modal>

      <Modal
        open={Boolean(renameTarget)}
        title="重命名项目"
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              取消
            </Button>
            <Button variant="primary" loading={saving} onClick={rename}>
              保存
            </Button>
          </>
        }
      >
        <Field label="项目名称">
          <input className="input" value={renameValue} autoFocus onChange={(event) => setRenameValue(event.target.value)} />
        </Field>
      </Modal>
    </div>
  )
}
