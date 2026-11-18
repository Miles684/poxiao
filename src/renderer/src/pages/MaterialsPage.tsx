import React, { useMemo, useState } from 'react'
import {
  AudioLines,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Library,
  Music2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react'
import type { AppState, Material, MaterialKind } from '@shared/types'
import { PageHeader } from '../components/PageHeader'
import { Button, EmptyState, Field, Modal, useToast } from '../lib/ui'
import { cn, formatDate, safeError, truncate } from '../lib/utils'

const KIND_LABELS: Record<MaterialKind, string> = {
  image: '图片',
  audio: '音频',
  prompt: '提示词'
}

export function MaterialsPage({
  state,
  onStateChange
}: {
  state: AppState
  onStateChange: (state: AppState) => void
}): React.ReactElement {
  const notify = useToast()
  const [kind, setKind] = useState<MaterialKind | 'all'>('all')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [promptForm, setPromptForm] = useState({ name: '', prompt: '' })
  const [editTarget, setEditTarget] = useState<Material | null>(null)
  const [editForm, setEditForm] = useState({ name: '', prompt: '' })
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null)
  const [preview, setPreview] = useState<Material | null>(null)

  const visible = useMemo(() => {
    return state.materials.filter((material) => {
      if (kind !== 'all' && material.kind !== kind) return false
      if (search.trim()) {
        const query = search.trim().toLowerCase()
        return material.name.toLowerCase().includes(query) || (material.prompt || '').toLowerCase().includes(query)
      }
      return true
    })
  }, [state.materials, kind, search])

  const counts = useMemo(
    () => ({
      all: state.materials.length,
      image: state.materials.filter((material) => material.kind === 'image').length,
      audio: state.materials.filter((material) => material.kind === 'audio').length,
      prompt: state.materials.filter((material) => material.kind === 'prompt').length
    }),
    [state.materials]
  )

  const upload = async (): Promise<void> => {
    try {
      const files = await window.dawn.pickFiles('all')
      if (!files.length) return
      setBusy(true)
      const result = await window.dawn.importMaterials(files)
      onStateChange(result.state)
      notify(`已导入 ${result.imported.length} 个素材${files.length !== result.imported.length ? '，部分文件未支持' : ''}。`, result.imported.length ? 'success' : 'error')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const addPrompt = async (): Promise<void> => {
    if (!promptForm.prompt.trim()) {
      notify('请填写提示词。', 'error')
      return
    }
    setBusy(true)
    try {
      const material = await window.dawn.addPromptMaterial(promptForm.name, promptForm.prompt)
      onStateChange({ ...state, materials: [material, ...state.materials] })
      setAddOpen(false)
      setPromptForm({ name: '', prompt: '' })
      notify('提示词素材已添加。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const saveEdit = async (): Promise<void> => {
    if (!editTarget) return
    setBusy(true)
    try {
      const updated = await window.dawn.updateMaterial(editTarget.id, editForm)
      onStateChange({ ...state, materials: state.materials.map((item) => (item.id === updated.id ? updated : item)) })
      setEditTarget(null)
      notify('素材已更新。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      const next = await window.dawn.deleteMaterial(deleteTarget.id)
      onStateChange(next)
      setDeleteTarget(null)
      setPreview(null)
      notify('素材已删除。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page materials-page">
      <PageHeader
        eyebrow="MATERIALS / 素材"
        title="你的素材，也是创作的养分。"
        description="批量导入图片、音频与提示词文本，作为创作参考或个人素材库。所有文件保存在本机。"
        actions={
          <>
            <Button variant="secondary" icon={<FileText size={16} />} onClick={() => setAddOpen(true)}>
              添加提示词
            </Button>
            <Button variant="primary" loading={busy} icon={<Upload size={16} />} onClick={upload}>
              批量上传
            </Button>
          </>
        }
      />

      <div className="material-tabs">
        {(
          [
            ['all', '全部', Library],
            ['image', '图片', ImageIcon],
            ['audio', '音频', Music2],
            ['prompt', '提示词', FileText]
          ] as Array<[MaterialKind | 'all', string, React.ElementType]>
        ).map(([key, label, Icon]) => (
          <button key={key} className={cn('material-tab', kind === key && 'active')} onClick={() => setKind(key)}>
            <Icon size={15} />
            {label}
            <span>{counts[key]}</span>
          </button>
        ))}
        <div className="search-box material-search">
          <Search size={15} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索素材" />
          {search ? (
            <button onClick={() => setSearch('')} aria-label="清空">
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Library size={28} />}
            title={state.materials.length ? '没有找到匹配的素材' : '素材库还是空的'}
            description={
              state.materials.length
                ? '换一个类型或关键词看看。'
                : '批量选择图片、音频或 .txt / .md 提示词文本，导入后会保存在本机。'
            }
            action={
              <Button variant="primary" loading={busy} icon={<Upload size={16} />} onClick={upload}>
                选择文件
              </Button>
            }
          />
        </div>
      ) : (
        <div className="material-grid">
          {visible.map((material) => (
            <article className="material-card" key={material.id}>
              <div className="material-preview">
                {material.kind === 'image' && material.filePath ? (
                  <button onClick={() => setPreview(material)}>
                    <img src={window.dawn.fileUrl(material.filePath)} alt={material.name} />
                  </button>
                ) : material.kind === 'audio' && material.filePath ? (
                  <div className="audio-preview">
                    <AudioLines size={26} />
                    <audio controls preload="metadata" src={window.dawn.fileUrl(material.filePath)} />
                  </div>
                ) : (
                  <button className="prompt-preview" onClick={() => setPreview(material)}>
                    <FileText size={22} />
                    <p>{truncate(material.prompt || '', 170)}</p>
                  </button>
                )}
                <span className="material-kind">{KIND_LABELS[material.kind]}</span>
              </div>
              <div className="material-body">
                <div className="material-title-row">
                  <h3>{material.name}</h3>
                  <div className="material-actions">
                    {material.filePath ? (
                      <button onClick={() => window.dawn.openPath(material.filePath!)} title="打开文件">
                        <FolderOpen size={14} />
                      </button>
                    ) : null}
                    {material.kind === 'prompt' ? (
                      <button
                        onClick={() => {
                          setEditTarget(material)
                          setEditForm({ name: material.name, prompt: material.prompt || '' })
                        }}
                        title="编辑"
                      >
                        <Pencil size={14} />
                      </button>
                    ) : null}
                    <button onClick={() => setDeleteTarget(material)} title="删除">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {material.kind === 'prompt' ? <p className="material-prompt">{truncate(material.prompt || '', 200)}</p> : null}
                <div className="material-meta">
                  <span>{formatDate(material.createdAt)}</span>
                  {material.size ? <span>{formatBytes(material.size)}</span> : null}
                  {material.filePath ? <span className="material-path">{truncate(material.filePath.split(/[/\\]/).pop() || '', 28)}</span> : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="material-drop-hint">
        <Upload size={15} />
        <span>支持 PNG / JPG / WEBP / MP3 / WAV / TXT / MD，可一次选择多个文件。文本文件会自动识别为提示词素材。</span>
      </div>

      <Modal
        open={addOpen}
        title="添加提示词素材"
        subtitle="适合保存常用风格词、镜头描述或你自己整理的提示词片段。"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              取消
            </Button>
            <Button variant="primary" loading={busy} icon={<Plus size={15} />} onClick={addPrompt}>
              添加素材
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="素材名称" className="span-2">
            <input className="input" value={promptForm.name} onChange={(event) => setPromptForm({ ...promptForm, name: event.target.value })} placeholder="例如：王家卫式雨夜" />
          </Field>
          <Field label="提示词" required className="span-2">
            <textarea
              className="input textarea"
              rows={8}
              value={promptForm.prompt}
              onChange={(event) => setPromptForm({ ...promptForm, prompt: event.target.value })}
              placeholder="粘贴或写下你的提示词…"
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        title="重新编辑提示词"
        onClose={() => setEditTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditTarget(null)}>
              取消
            </Button>
            <Button variant="primary" loading={busy} onClick={saveEdit}>
              保存修改
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="素材名称" className="span-2">
            <input className="input" value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} />
          </Field>
          <Field label="提示词" className="span-2">
            <textarea className="input textarea" rows={10} value={editForm.prompt} onChange={(event) => setEditForm({ ...editForm, prompt: event.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="删除素材"
        subtitle="本地文件会一并删除，此操作不可撤销。"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              保留
            </Button>
            <Button variant="danger" loading={busy} onClick={remove}>
              确认删除
            </Button>
          </>
        }
      >
        <div className="confirm-copy">
          <strong>{deleteTarget?.name}</strong>
          <p>删除后不影响已经完成的剧本或资产，但这份素材不会再出现在素材库中。</p>
        </div>
      </Modal>

      <Modal
        open={Boolean(preview)}
        title={preview?.name || ''}
        subtitle={preview ? KIND_LABELS[preview.kind] : ''}
        onClose={() => setPreview(null)}
        width={800}
        footer={
          preview ? (
            <>
              {preview.filePath ? (
                <Button variant="ghost" icon={<FolderOpen size={15} />} onClick={() => window.dawn.openPath(preview.filePath!)}>
                  打开文件
                </Button>
              ) : null}
              <Button variant="danger" icon={<Trash2 size={15} />} onClick={() => setDeleteTarget(preview)}>
                删除
              </Button>
            </>
          ) : null
        }
      >
        {preview?.kind === 'image' && preview.filePath ? (
          <img className="material-large-preview" src={window.dawn.fileUrl(preview.filePath)} alt={preview.name} />
        ) : preview ? (
          <div className="asset-prompt-full">
            <span className="eyebrow">PROMPT</span>
            <p>{preview.prompt}</p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
