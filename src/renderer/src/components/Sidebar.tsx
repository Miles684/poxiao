import React from 'react'
import {
  Boxes,
  ChevronRight,
  Clapperboard,
  FolderKanban,
  Library,
  Settings2,
  Sparkles
} from 'lucide-react'
import type { Project } from '@shared/types'
import { cn, progressOf, STEP_NAMES } from '../lib/utils'

export type PageKey = 'projects' | 'workspace' | 'assets' | 'materials' | 'settings'

const NAV: Array<{ key: PageKey; label: string; en: string; icon: React.ReactNode }> = [
  { key: 'projects', label: '项目', en: 'PROJECTS', icon: <FolderKanban size={19} /> },
  { key: 'workspace', label: '工作区', en: 'WORKSPACE', icon: <Clapperboard size={19} /> },
  { key: 'assets', label: '资产', en: 'ASSETS', icon: <Boxes size={19} /> },
  { key: 'materials', label: '素材', en: 'MATERIALS', icon: <Library size={19} /> },
  { key: 'settings', label: '设置', en: 'SETTINGS', icon: <Settings2 size={19} /> }
]

export function Sidebar({
  page,
  onNavigate,
  project,
  onOpenWorkspace,
  arkReady,
  dreaminaReady
}: {
  page: PageKey
  onNavigate: (page: PageKey) => void
  project?: Project
  onOpenWorkspace: () => void
  arkReady: boolean
  dreaminaReady: boolean
}): React.ReactElement {
  const progress = project ? progressOf(project.completedSteps) : 0
  const stepName = project ? STEP_NAMES[Math.min(project.currentStep - 1, 4)] : '尚未开始'

  return (
    <aside className="sidebar">
      <nav className="sidebar-nav">
        <div className="sidebar-caption">创作台</div>
        {NAV.slice(0, 2).map((item) => (
          <button
            key={item.key}
            className={cn('nav-item', page === item.key && 'nav-item-active')}
            onClick={() => onNavigate(item.key)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-copy">
              <span className="nav-label">{item.label}</span>
              <span className="nav-en">{item.en}</span>
            </span>
            {page === item.key ? <span className="nav-active-bar" /> : null}
          </button>
        ))}
        <div className="sidebar-caption sidebar-caption-spaced">资料库</div>
        {NAV.slice(2, 4).map((item) => (
          <button
            key={item.key}
            className={cn('nav-item', page === item.key && 'nav-item-active')}
            onClick={() => onNavigate(item.key)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-copy">
              <span className="nav-label">{item.label}</span>
              <span className="nav-en">{item.en}</span>
            </span>
            {page === item.key ? <span className="nav-active-bar" /> : null}
          </button>
        ))}
        <div className="sidebar-caption sidebar-caption-spaced">系统</div>
        {NAV.slice(4).map((item) => (
          <button
            key={item.key}
            className={cn('nav-item', page === item.key && 'nav-item-active')}
            onClick={() => onNavigate(item.key)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-copy">
              <span className="nav-label">{item.label}</span>
              <span className="nav-en">{item.en}</span>
            </span>
            {page === item.key ? <span className="nav-active-bar" /> : null}
          </button>
        ))}
      </nav>

      {project ? (
        <button className="sidebar-project" onClick={onOpenWorkspace}>
          <div className="sidebar-project-top">
            <span className="sidebar-project-label">当前项目</span>
            <ChevronRight size={14} />
          </div>
          <strong>{project.name}</strong>
          <div className="sidebar-progress">
            <div className="mini-progress">
              <span style={{ width: `${progress}%` }} />
            </div>
            <span>{progress}%</span>
          </div>
          <div className="sidebar-project-step">
            <Sparkles size={12} />
            {stepName}
          </div>
        </button>
      ) : (
        <div className="sidebar-project sidebar-project-empty">
          <span className="sidebar-project-label">当前项目</span>
          <strong>尚未选择项目</strong>
          <span className="sidebar-project-hint">从项目页新建或打开一个项目。</span>
        </div>
      )}

      <div className="sidebar-footer">
        <StatusLine label="方舟模型" ready={arkReady} />
        <StatusLine label="即梦画布" ready={dreaminaReady} />
        <div className="sidebar-version">破晓 · 本地创作台</div>
      </div>
    </aside>
  )
}

function StatusLine({ label, ready }: { label: string; ready: boolean }): React.ReactElement {
  return (
    <div className="sidebar-status">
      <span className={cn('sidebar-status-dot', ready && 'is-ready')} />
      <span>{label}</span>
      <span className="sidebar-status-value">{ready ? '已连接' : '未连接'}</span>
    </div>
  )
}
