import React, { useMemo, useState } from 'react'
import {
  Boxes,
  Check,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Type,
  X
} from 'lucide-react'
import type { AppState, Asset, AssetCategory } from '@shared/types'
import { PageHeader } from '../components/PageHeader'
import { Button, EmptyState, Field, Modal, Select, useToast } from '../lib/ui'
import { cn, formatDate, safeError, truncate } from '../lib/utils'

const KIND_LABELS: Record<string, string> = {
  character: '角色参考',
  scene: '场景参考',
  prompt: '提示词',
  image: '图片',
  video: '视频',
  storyboard: '分镜',
  audio: '音频'
}

export function AssetsPage({
  state,
  onStateChange,
  currentId,
  onOpenWorkspace
}: {
  state: AppState
  onStateChange: (state: AppState) => void
  currentId?: string
  onOpenWorkspace: (project: import('@shared/types').Project) => void
}): React.ReactElement {
  const notify = useToast()
  const [projectFilter, setProjectFilter] = useState<string>(currentId || 'all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [preview, setPreview] = useState<Asset | null>(null)
  const [editTarget, setEditTarget] = useState<Asset | null>(null)
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editPrompt, setEditPrompt] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Asset | null>(null)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [newCategoryColor, setNewCategoryColor] = useState('#45636B')
  const [promptOpen, setPromptOpen] = useState(false)
  const [promptForm, setPromptForm] = useState({ projectId: currentId || state.projects[0]?.id || '', name: '', prompt: '', categoryId: 'cat_prompt' })
  const [busy, setBusy] = useState(false)

  const projects = state.projects
  const visible = useMemo(() => {
    return state.assets.filter((asset) => {
      if (projectFilter !== 'all' && asset.projectId !== projectFilter) return false
      if (categoryFilter !== 'all' && asset.categoryId !== categoryFilter) return false
      if (search.trim()) {
        const query = search.trim().toLowerCase()
        return (
          asset.name.toLowerCase().includes(query) ||
          asset.prompt.toLowerCase().includes(query) ||
          (projects.find((project) => project.id === asset.projectId)?.name || '').toLowerCase().includes(query)
        )
      }
      return true
    })
  }, [state.assets, projectFilter, categoryFilter, search, projects])

  const categoryCount = (categoryId: string): number =>
    state.assets.filter((asset) => asset.categoryId === categoryId && (projectFilter === 'all' || asset.projectId === projectFilter)).length

  const saveEdit = async (): Promise<void> => {
    if (!editTarget) return
    setBusy(true)
    try {
      const updated = await window.dawn.updateAsset(editTarget.id, {
        name: editName.trim() || editTarget.name,
        categoryId: editCategory,
        ...(editTarget.kind === 'prompt' ? { prompt: editPrompt } : {})
      })
      onStateChange({ ...state, assets: state.assets.map((asset) => (asset.id === updated.id ? updated : asset)) })
      setEditTarget(null)
      notify('资产已更新。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const deleteAsset = async (): Promise<void> => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      const next = await window.dawn.deleteAsset(deleteTarget.id)
      onStateChange(next)
      setDeleteTarget(null)
      setPreview(null)
      notify('资产及其本地文件已删除。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const addCategory = async (): Promise<void> => {
    if (!newCategory.trim()) return
    setBusy(true)
    try {
      const category = await window.dawn.addCategory(newCategory.trim(), newCategoryColor)
      onStateChange({ ...state, categories: [...state.categories, category] })
      setNewCategory('')
      notify('分类已创建。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const removeCategory = async (category: AssetCategory): Promise<void> => {
    if (!confirm(`删除分类「${category.name}」？分类内的资产会移动到第一个可用分类。`)) return
    try {
      const next = await window.dawn.deleteCategory(category.id)
      onStateChange(next)
      if (categoryFilter === category.id) setCategoryFilter('all')
      notify('分类已删除。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    }
  }

  const addPrompt = async (): Promise<void> => {
    if (!promptForm.projectId) {
      notify('请先创建一个项目。', 'error')
      return
    }
    if (!promptForm.prompt.trim()) {
      notify('请填写提示词。', 'error')
      return
    }
    setBusy(true)
    try {
      const asset = await window.dawn.addPromptAsset({
        projectId: promptForm.projectId,
        name: promptForm.name.trim() || '未命名提示词',
        prompt: promptForm.prompt.trim(),
        categoryId: promptForm.categoryId
      })
      onStateChange({ ...state, assets: [asset, ...state.assets] })
      setPromptOpen(false)
      setPromptForm({ ...promptForm, name: '', prompt: '' })
      notify('提示词已存入资产库。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page assets-page">
      <PageHeader
        eyebrow="ASSETS / 资产"
        title="每一个视觉决定，都留在这里。"
        description="角色参考、场景参考、绘图提示词与生成视频统一归档。分类可按你的制作习惯自由调整。"
        actions={
          <>
            <Button variant="secondary" icon={<Tag size={16} />} onClick={() => setCategoryOpen(true)}>
              管理分类
            </Button>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setPromptOpen(true)}>
              新建提示词
            </Button>
          </>
        }
      />

      <div className="asset-filterbar">
        <div className="asset-category-tabs">
          <button className={cn('category-chip', categoryFilter === 'all' && 'active')} onClick={() => setCategoryFilter('all')}>
            全部资产 <span>{state.assets.length}</span>
          </button>
          {state.categories.map((category) => (
            <button
              key={category.id}
              className={cn('category-chip', categoryFilter === category.id && 'active')}
              onClick={() => setCategoryFilter(category.id)}
            >
              <span className="category-dot" style={{ background: category.color }} />
              {category.name} <span>{categoryCount(category.id)}</span>
            </button>
          ))}
        </div>
        <div className="asset-filter-right">
          <Select value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}>
            <option value="all">全部项目</option>
            {projects.map((project) => (
              <option value={project.id} key={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
          <div className="search-box">
            <Search size={15} />
            <input placeholder="搜索资产或提示词" value={search} onChange={(event) => setSearch(event.target.value)} />
            {search ? (
              <button onClick={() => setSearch('')} aria-label="清空搜索">
                <X size={13} />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Boxes size={28} />}
            title={state.assets.length ? '没有符合条件的资产' : '资产库还是空的'}
            description={
              state.assets.length
                ? '调整分类或项目筛选，或者换个关键词。'
                : '完成第 3 步的角色、场景参考图，或先手动存入一份提示词。'
            }
            action={
              <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setPromptOpen(true)}>
                新建提示词资产
              </Button>
            }
          />
        </div>
      ) : (
        <div className="asset-grid">
          {visible.map((asset) => {
            const project = projects.find((item) => item.id === asset.projectId)
            const category = state.categories.find((item) => item.id === asset.categoryId)
            return (
              <article className="asset-card" key={asset.id}>
                <button className="asset-thumb" onClick={() => setPreview(asset)}>
                  {asset.kind === 'video' && asset.filePath ? (
                    <div className="asset-video-thumb">
                      <video preload="metadata" src={window.dawn.fileUrl(asset.filePath)} />
                      <span className="asset-play">
                        <Film size={17} />
                      </span>
                    </div>
                  ) : asset.filePath && asset.kind !== 'prompt' && asset.kind !== 'audio' ? (
                    <img src={window.dawn.fileUrl(asset.filePath)} alt={asset.name} />
                  ) : (
                    <div className="asset-prompt-thumb">
                      <Type size={22} />
                      <p>{truncate(asset.prompt || '空白提示词', 130)}</p>
                    </div>
                  )}
                  <span className="asset-kind">{KIND_LABELS[asset.kind] || asset.kind}</span>
                  <span className="asset-zoom">
                    <Maximize2 size={14} />
                  </span>
                </button>
                <div className="asset-card-body">
                  <div className="asset-title-line">
                    <h3>{asset.name}</h3>
                    <div className="asset-hover-actions">
                      <button
                        title="编辑"
                        onClick={() => {
                          setEditTarget(asset)
                          setEditName(asset.name)
                          setEditCategory(asset.categoryId)
                          setEditPrompt(asset.prompt)
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                      {asset.filePath ? (
                        <button title="打开文件" onClick={() => window.dawn.openPath(asset.filePath!)}>
                          <FolderOpen size={13} />
                        </button>
                      ) : null}
                      <button title="删除" onClick={() => setDeleteTarget(asset)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  {asset.kind === 'prompt' ? <p className="asset-prompt-preview">{truncate(asset.prompt, 180)}</p> : null}
                  <div className="asset-meta">
                    <span className="asset-category">
                      <i style={{ background: category?.color || '#999' }} />
                      {category?.name || '未分类'}
                    </span>
                    <button
                      className="asset-project-link"
                      onClick={() => {
                        if (project) onOpenWorkspace(project)
                      }}
                    >
                      {project?.name || '未关联项目'}
                    </button>
                    <span>{formatDate(asset.createdAt)}</span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        title={preview?.name || '资产预览'}
        subtitle={preview ? `${KIND_LABELS[preview.kind]} · ${formatDate(preview.createdAt)}` : ''}
        onClose={() => setPreview(null)}
        width={900}
        footer={
          preview ? (
            <>
              {preview.filePath ? (
                <Button variant="ghost" icon={<FolderOpen size={15} />} onClick={() => window.dawn.openPath(preview.filePath!)}>
                  打开文件
                </Button>
              ) : null}
              <Button
                variant="secondary"
                icon={<Pencil size={15} />}
                onClick={() => {
                  setEditTarget(preview)
                  setEditName(preview.name)
                  setEditCategory(preview.categoryId)
                  setEditPrompt(preview.prompt)
                  setPreview(null)
                }}
              >
                编辑资产
              </Button>
              <Button variant="danger" icon={<Trash2 size={15} />} onClick={() => setDeleteTarget(preview)}>
                删除
              </Button>
            </>
          ) : null
        }
      >
        {preview ? (
          <div className="asset-preview-modal">
            {preview.kind === 'video' && preview.filePath ? (
              <video controls autoPlay src={window.dawn.fileUrl(preview.filePath)} />
            ) : preview.filePath ? (
              <img src={window.dawn.fileUrl(preview.filePath)} alt={preview.name} />
            ) : null}
            {preview.prompt ? (
              <div className="asset-prompt-full">
                <span className="eyebrow">PROMPT</span>
                <p>{preview.prompt}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        title="编辑资产"
        onClose={() => setEditTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditTarget(null)}>
              取消
            </Button>
            <Button variant="primary" loading={busy} onClick={saveEdit}>
              保存
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="资产名称" className="span-2">
            <input className="input" value={editName} onChange={(event) => setEditName(event.target.value)} />
          </Field>
          <Field label="所属分类" className="span-2">
            <Select value={editCategory} onChange={(event) => setEditCategory(event.target.value)}>
              {state.categories.map((category) => (
                <option value={category.id} key={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
          {editTarget?.kind === 'prompt' ? (
            <Field label="提示词内容" className="span-2">
              <textarea className="input textarea" rows={7} value={editPrompt} onChange={(event) => setEditPrompt(event.target.value)} />
            </Field>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="删除资产"
        subtitle="会同时删除本地文件，引用该资产的分镜会失去参考图。"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              保留
            </Button>
            <Button variant="danger" loading={busy} onClick={deleteAsset}>
              确认删除
            </Button>
          </>
        }
      >
        <div className="confirm-copy">
          <strong>{deleteTarget?.name}</strong>
          <p>此操作不可撤销。</p>
        </div>
      </Modal>

      <Modal
        open={categoryOpen}
        title="资产分类"
        subtitle="给不同制作阶段建立自己的归档方式。"
        onClose={() => setCategoryOpen(false)}
        footer={
          <Button variant="secondary" onClick={() => setCategoryOpen(false)}>
            完成
          </Button>
        }
      >
        <div className="category-manager-list">
          {state.categories.map((category) => (
            <div className="category-manager-row" key={category.id}>
              <span className="category-dot" style={{ background: category.color }} />
              <strong>{category.name}</strong>
              <span>{categoryCount(category.id)} 项</span>
              <button onClick={() => removeCategory(category)} title="删除分类">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="new-category-row">
          <input
            className="input"
            placeholder="新分类名称"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && addCategory()}
          />
          <input
            type="color"
            className="color-input"
            value={newCategoryColor}
            onChange={(event) => setNewCategoryColor(event.target.value)}
            title="分类颜色"
          />
          <Button variant="primary" loading={busy} onClick={addCategory} icon={<Plus size={15} />}>
            添加
          </Button>
        </div>
      </Modal>

      <Modal
        open={promptOpen}
        title="新建提示词资产"
        subtitle="把有效的视觉描述沉淀下来，之后可以随时复用或改写。"
        onClose={() => setPromptOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPromptOpen(false)}>
              取消
            </Button>
            <Button variant="primary" loading={busy} icon={<Sparkles size={15} />} onClick={addPrompt}>
              存入资产库
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="所属项目" className="span-2">
            <Select value={promptForm.projectId} onChange={(event) => setPromptForm({ ...promptForm, projectId: event.target.value })}>
              {projects.map((project) => (
                <option value={project.id} key={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="名称" className="span-2">
            <input className="input" value={promptForm.name} onChange={(event) => setPromptForm({ ...promptForm, name: event.target.value })} />
          </Field>
          <Field label="分类" className="span-2">
            <Select value={promptForm.categoryId} onChange={(event) => setPromptForm({ ...promptForm, categoryId: event.target.value })}>
              {state.categories.map((category) => (
                <option value={category.id} key={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="提示词" required className="span-2">
            <textarea
              className="input textarea"
              rows={8}
              value={promptForm.prompt}
              onChange={(event) => setPromptForm({ ...promptForm, prompt: event.target.value })}
              placeholder="描述光线、构图、主体、材质、镜头与画质…"
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
