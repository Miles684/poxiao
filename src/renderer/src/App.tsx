import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import type { AppState, DreaminaStatus, Project, WorkflowStep } from '@shared/types'
import type { BootstrapPayload } from '@shared/types'
import { TitleBar } from './components/TitleBar'
import { Sidebar, type PageKey } from './components/Sidebar'
import { DawnMark } from './components/DawnMark'
import { ToastProvider, useToast } from './lib/ui'
import { safeError } from './lib/utils'
import { ProjectsPage } from './pages/ProjectsPage'
import { WorkspacePage } from './pages/WorkspacePage'
import { AssetsPage } from './pages/AssetsPage'
import { MaterialsPage } from './pages/MaterialsPage'
import { SettingsPage } from './pages/SettingsPage'

const PAGE_TITLES: Record<PageKey, string> = {
  projects: '项目',
  workspace: '工作区',
  assets: '资产',
  materials: '素材',
  settings: '设置'
}

export default function App(): React.ReactElement {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  )
}

function Root(): React.ReactElement {
  const notify = useToast()
  const [boot, setBoot] = useState<BootstrapPayload | null>(null)
  const [state, setState] = useState<AppState | null>(null)
  const [loadError, setLoadError] = useState('')
  const [page, setPage] = useState<PageKey>('projects')
  const [currentId, setCurrentId] = useState<string | undefined>()
  const [activeStep, setActiveStep] = useState<WorkflowStep>(1)
  const [dreamina, setDreamina] = useState<DreaminaStatus>({ installed: false, loggedIn: false })

  useEffect(() => {
    let mounted = true
    window.dawn
      .bootstrap()
      .then((payload) => {
        if (!mounted) return
        setBoot(payload)
        setState(payload.state)
        const last = payload.state.projects.find((project) => project.id === payload.state.settings.lastProjectId)
        const first = last || payload.state.projects[0]
        setCurrentId(first?.id)
        setActiveStep(first?.currentStep || 1)
      })
      .catch((error) => setLoadError(safeError(error)))
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!boot) return
    let mounted = true
    window.dawn
      .dreaminaStatus()
      .then((status) => mounted && setDreamina(status))
      .catch(() => mounted && setDreamina({ installed: false, loggedIn: false }))
    return () => {
      mounted = false
    }
  }, [boot])

  const currentProject = state?.projects.find((project) => project.id === currentId)

  useEffect(() => {
    if (!state) return
    if (currentProject) return
    const fallback = state.projects[0]
    if (fallback) {
      setCurrentId(fallback.id)
      setActiveStep(fallback.currentStep)
    } else {
      setCurrentId(undefined)
    }
  }, [state, currentProject])

  const openProject = useCallback((project: Project) => {
    setCurrentId(project.id)
    setActiveStep(project.currentStep || 1)
    setPage('workspace')
  }, [])

  const handleProjectChange = useCallback((project: Project) => {
    setState((current) =>
      current
        ? {
            ...current,
            projects: current.projects.map((entry) => (entry.id === project.id ? project : entry))
          }
        : current
    )
  }, [])

  const refreshDreamina = useCallback(async () => {
    try {
      const status = await window.dawn.dreaminaStatus()
      setDreamina(status)
      return status
    } catch {
      const status: DreaminaStatus = { installed: false, loggedIn: false }
      setDreamina(status)
      return status
    }
  }, [])

  const refreshBootstrap = useCallback(async () => {
    try {
      const payload = await window.dawn.bootstrap()
      setBoot(payload)
      setState(payload.state)
    } catch (error) {
      notify(safeError(error), 'error')
    }
  }, [notify])

  if (loadError) {
    return (
      <div className="fatal-screen">
        <AlertCircle size={28} />
        <h1>破晓未能启动</h1>
        <p>{loadError}</p>
      </div>
    )
  }

  if (!boot || !state) {
    return (
      <div className="splash-screen">
        <div className="splash-mark">
          <DawnMark size={58} />
        </div>
        <span className="splash-name">破晓</span>
        <span className="splash-en">DAWN STUDIO</span>
        <div className="splash-line" />
        <div className="splash-status">
          <Loader2 size={15} className="spin" />
          正在打开本地创作台
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <TitleBar section={PAGE_TITLES[page]} />
      <div className="app-body">
        <Sidebar
          page={page}
          onNavigate={setPage}
          project={currentProject}
          onOpenWorkspace={() => setPage('workspace')}
          arkReady={state.settings.ark.hasApiKey}
          dreaminaReady={dreamina.loggedIn}
        />
        <main className="main">
          <div className="main-scroll" key={page}>
            {page === 'projects' ? (
              <ProjectsPage
                state={state}
                onStateChange={setState}
                currentId={currentId}
                onOpenProject={openProject}
              />
            ) : null}
            {page === 'workspace' ? (
              <WorkspacePage
                state={state}
                project={currentProject}
                step={activeStep}
                onStepChange={setActiveStep}
                onProjectChange={handleProjectChange}
                onStateChange={setState}
                onOpenProjects={() => setPage('projects')}
                onOpenAssets={() => setPage('assets')}
                onSettings={() => setPage('settings')}
              />
            ) : null}
            {page === 'assets' ? (
              <AssetsPage state={state} onStateChange={setState} currentId={currentId} onOpenWorkspace={openProject} />
            ) : null}
            {page === 'materials' ? <MaterialsPage state={state} onStateChange={setState} /> : null}
            {page === 'settings' ? (
              <SettingsPage
                state={state}
                paths={boot.paths}
                version={boot.appVersion}
                dreamina={dreamina}
                onRefreshDreamina={refreshDreamina}
                onRefreshBootstrap={refreshBootstrap}
              />
            ) : null}
          </div>
        </main>
      </div>
    </div>
  )
}
