import React, { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  FolderOpen,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Server,
  Terminal,
  WandSparkles
} from 'lucide-react'
import type { AppPaths, AppState, DreaminaStatus, LoginChallenge } from '@shared/types'
import { PageHeader } from '../components/PageHeader'
import { Button, Field, Select, StatusPill, useToast } from '../lib/ui'
import { RATIOS, cn, safeError } from '../lib/utils'

export function SettingsPage({
  state,
  paths,
  version,
  dreamina,
  onRefreshDreamina,
  onRefreshBootstrap
}: {
  state: AppState
  paths: AppPaths
  version: string
  dreamina: DreaminaStatus
  onRefreshDreamina: () => Promise<DreaminaStatus>
  onRefreshBootstrap: () => Promise<void>
}): React.ReactElement {
  const notify = useToast()
  const [ark, setArk] = useState({
    apiKey: '',
    baseUrl: state.settings.ark.baseUrl,
    chatModel: state.settings.ark.chatModel,
    imageModel: state.settings.ark.imageModel,
    imageResolution: state.settings.ark.imageResolution,
    imageRatio: state.settings.ark.imageRatio,
    imageWatermark: state.settings.ark.imageWatermark
  })
  const [dreaminaForm, setDreaminaForm] = useState({
    cliPath: state.settings.dreamina.cliPath,
    imageModel: state.settings.dreamina.imageModel,
    imageResolution: state.settings.dreamina.imageResolution,
    ffmpegPath: state.settings.dreamina.ffmpegPath
  })
  const [savingArk, setSavingArk] = useState(false)
  const [testing, setTesting] = useState(false)
  const [savingCli, setSavingCli] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [waitingLogin, setWaitingLogin] = useState(false)
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  useEffect(() => {
    setDreaminaForm({
      cliPath: state.settings.dreamina.cliPath,
      imageModel: state.settings.dreamina.imageModel,
      imageResolution: state.settings.dreamina.imageResolution,
      ffmpegPath: state.settings.dreamina.ffmpegPath
    })
  }, [
    state.settings.dreamina.cliPath,
    state.settings.dreamina.imageModel,
    state.settings.dreamina.imageResolution,
    state.settings.dreamina.ffmpegPath
  ])

  const saveArk = async (): Promise<void> => {
    setSavingArk(true)
    setTestResult(null)
    try {
      await window.dawn.saveArk({
        apiKey: ark.apiKey || undefined,
        baseUrl: ark.baseUrl.trim(),
        chatModel: ark.chatModel.trim(),
        imageModel: ark.imageModel.trim(),
        imageResolution: ark.imageResolution,
        imageRatio: ark.imageRatio,
        imageWatermark: ark.imageWatermark
      })
      setArk((current) => ({ ...current, apiKey: '' }))
      await onRefreshBootstrap()
      notify('火山方舟配置已写入 .env。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setSavingArk(false)
    }
  }

  const testArk = async (): Promise<void> => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await window.dawn.testArk()
      setTestResult({ ok: result.ok, message: result.message })
    } catch (error) {
      setTestResult({ ok: false, message: safeError(error) })
    } finally {
      setTesting(false)
    }
  }

  const saveCli = async (): Promise<void> => {
    setSavingCli(true)
    try {
      await window.dawn.saveDreamina({
        cliPath: dreaminaForm.cliPath.trim() || 'dreamina-canvas',
        imageModel: dreaminaForm.imageModel.trim() || 'high_aes_general_v50_flash',
        imageResolution: dreaminaForm.imageResolution || '2K',
        ffmpegPath: dreaminaForm.ffmpegPath.trim() || 'ffmpeg',
        videoModel: state.settings.dreamina.videoModel,
        videoRatio: state.settings.dreamina.videoRatio,
        videoResolution: state.settings.dreamina.videoResolution,
        videoDuration: state.settings.dreamina.videoDuration
      })
      await onRefreshBootstrap()
      await refreshStatus(false)
      notify('即梦 CLI、图片模型与 FFmpeg 路径已保存。', 'success')
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setSavingCli(false)
    }
  }

  const refreshStatus = async (showToast = true): Promise<void> => {
    setRefreshing(true)
    try {
      const next = await onRefreshDreamina()
      if (next.loggedIn) {
        if (showToast) notify('即梦画布已连接。', 'success')
      } else if (showToast) {
        notify(next.error || '即梦画布尚未登录。', 'error')
      }
    } finally {
      setRefreshing(false)
    }
  }

  const login = async (): Promise<void> => {
    setLoggingIn(true)
    try {
      const result = await window.dawn.dreaminaLogin()
      if (result.loggedIn) {
        notify('当前账号已登录即梦画布。', 'success')
        await refreshStatus(false)
      } else if (result.status === 'authorization_required') {
        setChallenge(result)
        notify('已在浏览器打开即梦授权页，请完成授权。', 'info')
      } else {
        notify(result.message || '无法发起登录。', 'error')
      }
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setLoggingIn(false)
    }
  }

  const waitLogin = async (): Promise<void> => {
    if (!challenge?.deviceCode) return
    setWaitingLogin(true)
    try {
      const result = await window.dawn.dreaminaWaitLogin(challenge.deviceCode)
      if (result.loggedIn) {
        setChallenge(null)
        notify('即梦登录成功。', 'success')
        await refreshStatus(false)
      } else {
        notify('授权尚未完成，请在浏览器中确认后再试。', 'error')
      }
    } catch (error) {
      notify(safeError(error), 'error')
    } finally {
      setWaitingLogin(false)
    }
  }

  return (
    <div className="page settings-page">
      <PageHeader
        eyebrow="SETTINGS / 设置"
        title="把创作工具，接成一套系统。"
        description="方舟模型与本机即梦画布都从这里管理。API Key 只写入本机 .env，不随客户端分发。"
        actions={
          <div className="settings-version">
            <span>破晓 {version}</span>
            <span className="meta-dot" />
            <span>本地优先</span>
          </div>
        }
      />

      <div className="settings-layout">
        <section className="settings-main">
          <div className="panel settings-panel">
            <div className="settings-panel-head">
              <div className="settings-icon">
                <WandSparkles size={19} />
              </div>
              <div>
                <span className="eyebrow">MODEL MANAGEMENT</span>
                <h3>火山方舟模型</h3>
                <p>剧本、分镜与提示词使用 DeepSeek V4.1 Flash；角色和场景参考图使用 Seedream 5.0 Flash。</p>
              </div>
              <div className="settings-panel-status">
                {state.settings.ark.hasApiKey ? (
                  <StatusPill status="success" label="API 已配置" />
                ) : (
                  <StatusPill status="warning" label="待配置 API Key" />
                )}
              </div>
            </div>

            <div className="form-grid settings-form">
              <Field label="火山方舟 API Key" className="span-2" hint="留空表示保留现有 Key。保存后会写入本地 .env。">
                <div className="input-with-icon">
                  <KeyRound size={16} />
                  <input
                    className="input"
                    type="password"
                    value={ark.apiKey}
                    onChange={(event) => setArk({ ...ark, apiKey: event.target.value })}
                    placeholder={state.settings.ark.hasApiKey ? `已配置 ${state.settings.ark.apiKeyMasked}` : '请输入 ARK_API_KEY'}
                    autoComplete="off"
                  />
                </div>
              </Field>
              <Field label="API Base URL" className="span-2">
                <input className="input" value={ark.baseUrl} onChange={(event) => setArk({ ...ark, baseUrl: event.target.value })} />
              </Field>
              <Field label="DeepSeek 模型 ID">
                <input className="input" value={ark.chatModel} onChange={(event) => setArk({ ...ark, chatModel: event.target.value })} />
              </Field>
              <Field label="Seedream 模型 ID">
                <input className="input" value={ark.imageModel} onChange={(event) => setArk({ ...ark, imageModel: event.target.value })} />
              </Field>
              <Field label="参考图清晰度">
                <Select
                  value={ark.imageResolution}
                  onChange={(event) => setArk({ ...ark, imageResolution: event.target.value as '1K' | '1.5K' | '2K' })}
                >
                  <option value="1K">1K</option>
                  <option value="1.5K">1.5K</option>
                  <option value="2K">2K（推荐）</option>
                </Select>
              </Field>
              <Field label="场景图默认画幅">
                <Select value={ark.imageRatio} onChange={(event) => setArk({ ...ark, imageRatio: event.target.value })}>
                  {RATIOS.map((ratio) => (
                    <option key={ratio}>{ratio}</option>
                  ))}
                </Select>
              </Field>
              <label className="check-row span-2">
                <input
                  type="checkbox"
                  checked={ark.imageWatermark}
                  onChange={(event) => setArk({ ...ark, imageWatermark: event.target.checked })}
                />
                <span>在 Seedream 生成图片上添加“AI 生成”水印</span>
                <span className="check-note">默认关闭</span>
              </label>
            </div>

            <div className="settings-panel-foot">
              <Button variant="ghost" icon={<ExternalLink size={15} />} onClick={() => window.dawn.openEnv()}>
                <span>打开 .env</span>
              </Button>
              <div className="settings-foot-actions">
                <Button variant="secondary" loading={testing} onClick={testArk}>
                  测试连接
                </Button>
                <Button variant="primary" loading={savingArk} icon={<Save size={15} />} onClick={saveArk}>
                  保存模型配置
                </Button>
              </div>
            </div>
            {testResult ? (
              <div className={cn('settings-test-result', testResult.ok ? 'ok' : 'bad')}>
                {testResult.ok ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
                {testResult.message}
              </div>
            ) : null}
          </div>

          <div className="panel settings-panel">
            <div className="settings-panel-head">
              <div className="settings-icon">
                <Terminal size={19} />
              </div>
              <div>
                <span className="eyebrow">JIMENG CANVAS CLI</span>
                <h3>即梦 AI 画布</h3>
                <p>视频生成由本机即梦画布 CLI 执行。登录授权与画布都在你的浏览器中完成。</p>
              </div>
              <div className="settings-panel-status">
                {dreamina.loggedIn ? (
                  <StatusPill status="success" label="已连接" />
                ) : dreamina.installed ? (
                  <StatusPill status="warning" label="未登录" />
                ) : (
                  <StatusPill status="error" label="CLI 未找到" />
                )}
              </div>
            </div>

            <div className="jimeng-status">
              <div className="jimeng-status-main">
                <div className="jimeng-account-mark">
                  {dreamina.loggedIn ? <CheckCircle2 size={20} /> : <Terminal size={20} />}
                </div>
                <div>
                  <strong>
                    {dreamina.loggedIn
                      ? dreamina.account?.displayName || '即梦账号已登录'
                      : dreamina.installed
                        ? '等待登录授权'
                        : '未检测到 dreamina-canvas'}
                  </strong>
                  <p>
                    {dreamina.loggedIn
                      ? `${dreamina.account?.vipLevel || '普通账号'}${dreamina.account?.availableCredits ? ` · ${dreamina.account.availableCredits} 积分` : ''}${dreamina.version ? ` · CLI ${dreamina.version}` : ''}`
                      : dreamina.error || '点击下方按钮，在浏览器完成即梦授权。'}
                  </p>
                </div>
              </div>
              <div className="jimeng-status-actions">
                <Button variant="ghost" size="sm" loading={refreshing} icon={<RefreshCw size={14} />} onClick={() => refreshStatus()}>
                  刷新状态
                </Button>
                <Button variant="primary" size="sm" loading={loggingIn} onClick={login}>
                  {dreamina.loggedIn ? '检查登录' : '登录即梦'}
                </Button>
              </div>
            </div>

            {challenge ? (
              <div className="login-challenge">
                <div>
                  <span className="eyebrow">DEVICE AUTHORIZATION</span>
                  <h4>请在浏览器中完成授权</h4>
                  <p>授权页已自动打开。完成后回来点击“我已完成授权”。</p>
                </div>
                {challenge.userCode ? (
                  <div className="user-code">
                    <span>验证码</span>
                    <strong>{challenge.userCode}</strong>
                  </div>
                ) : null}
                <div className="challenge-actions">
                  {challenge.verificationUriComplete || challenge.verificationUri ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<ExternalLink size={14} />}
                      onClick={() =>
                        window.dawn.openPath(challenge.verificationUriComplete || challenge.verificationUri || '')
                      }
                    >
                      打开授权页
                    </Button>
                  ) : null}
                  <Button variant="primary" size="sm" loading={waitingLogin} onClick={waitLogin}>
                    我已完成授权
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="form-grid settings-form">
              <Field label="CLI 可执行文件或命令" className="span-2" hint="可填写 dreamina-canvas，或 C:\\Users\\...\\dreamina-canvas.exe 的完整路径。">
                <div className="input-with-icon">
                  <Terminal size={16} />
                  <input className="input" value={dreaminaForm.cliPath} onChange={(event) => setDreaminaForm({ ...dreaminaForm, cliPath: event.target.value })} />
                </div>
              </Field>
              <Field label="即梦图片模型" hint="第 3 步选择「即梦画布」出图时使用该模型。">
                <Select
                  value={dreaminaForm.imageModel}
                  onChange={(event) => setDreaminaForm({ ...dreaminaForm, imageModel: event.target.value })}
                >
                  <option value="high_aes_general_v50_flash">Seedream 5.0 Flash</option>
                  <option value="jimeng_smart_image_v1">即梦 ImageMax 1.0（支持 4K）</option>
                  <option value="seedream_5.0_pro">Seedream 5.0 Pro</option>
                  <option value="seedream_5.5">Seedream 5.5</option>
                  <option value="jm_image_model_lib_s">即梦 Image 2.5 Pro</option>
                </Select>
              </Field>
              <Field label="即梦图片清晰度" hint="分辨率越高越慢；4K 仅部分模型支持。">
                <Select
                  value={dreaminaForm.imageResolution}
                  onChange={(event) => setDreaminaForm({ ...dreaminaForm, imageResolution: event.target.value })}
                >
                  <option value="1.5K">1.5K</option>
                  <option value="2K">2K（推荐）</option>
                  <option value="4K">4K</option>
                </Select>
              </Field>
              <Field label="FFmpeg 路径" className="span-2" hint="用于把逐镜视频合成为完整成片。可填写 ffmpeg 或完整路径。">
                <div className="input-with-icon">
                  <Server size={16} />
                  <input className="input" value={dreaminaForm.ffmpegPath} onChange={(event) => setDreaminaForm({ ...dreaminaForm, ffmpegPath: event.target.value })} />
                </div>
              </Field>
            </div>
            <div className="settings-panel-foot">
              <span className="settings-foot-note">
                <Terminal size={13} /> 所有生成仍以即梦画布内的真实任务为准
              </span>
              <Button variant="primary" loading={savingCli} icon={<Save size={15} />} onClick={saveCli}>
                保存 CLI 配置
              </Button>
            </div>
          </div>
        </section>

        <aside className="settings-aside">
          <div className="panel side-info-card">
            <span className="eyebrow">VENDOR</span>
            <h3>模型供应</h3>
            <div className="vendor-row">
              <span className="vendor-index">01</span>
              <div>
                <strong>火山方舟</strong>
                <p>DeepSeek V4.1 Flash / Seedream 5.0 Flash</p>
              </div>
            </div>
            <div className="vendor-row">
              <span className="vendor-index">02</span>
              <div>
                <strong>即梦 AI 画布</strong>
                <p>视频模型调用、逐镜生成与成片</p>
              </div>
            </div>
            <div className="side-info-note">
              所有模型请求都由本机主进程发出；客户端不内置任何模型密钥。
            </div>
          </div>

          <div className="panel side-info-card">
            <span className="eyebrow">LOCAL STORAGE</span>
            <h3>本地目录</h3>
            <button className="path-row" onClick={() => window.dawn.openDataDir()}>
              <FolderOpen size={16} />
              <div>
                <span>数据与资产</span>
                <p>{paths.dataDir}</p>
              </div>
              <ChevronRight size={15} />
            </button>
            <button className="path-row" onClick={() => window.dawn.openEnv()}>
              <KeyRound size={16} />
              <div>
                <span>模型配置 .env</span>
                <p>{paths.envPath}</p>
              </div>
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="panel side-info-card about-card">
            <span className="eyebrow">ABOUT</span>
            <h3>破晓 · Dawn Studio</h3>
            <p>为独立创作者与小型工作室准备的本地 AI 影像工作台。从剧本到分镜，从资产到成片，保持一条完整的工作流。</p>
            <div className="about-meta">
              <span>v{version}</span>
              <span>Windows Desktop</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
