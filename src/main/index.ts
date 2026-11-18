import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, Menu, net, protocol, screen, shell } from 'electron'
import { ArkService } from './ark'
import { DreaminaService } from './dreamina'
import { EnvService } from './env'
import { decodeMediaKey, isUnderDirectory } from './files'
import { registerIpc } from './ipc'
import { APP_NAME, Store } from './store'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'dawn-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true
    }
  }
])

app.setName(APP_NAME)
app.setAppUserModelId('studio.dawn.app')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

let mainWindow: BrowserWindow | null = null

async function createWindow(): Promise<void> {
  const workArea = screen.getPrimaryDisplay().workAreaSize
  mainWindow = new BrowserWindow({
    width: Math.min(1480, workArea.width - 32),
    height: Math.min(940, workArea.height - 32),
    minWidth: 1120,
    minHeight: 720,
    show: false,
    frame: false,
    backgroundColor: '#0f1720',
    title: APP_NAME,
    autoHideMenuBar: true,
    icon: app.isPackaged ? path.join(process.resourcesPath, 'icon.png') : path.join(app.getAppPath(), 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('maximize', () => mainWindow?.webContents.send('window:maximized', true))
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('window:maximized', false))

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow?.webContents.getURL() || ''
    if (url !== current) {
      event.preventDefault()
      if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url)
    }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    await mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  app.on('browser-window-created', (_, window) => {
    window.webContents.on('before-input-event', (event, input) => {
      if (input.key === 'F12' && input.type === 'keyDown') {
        window.webContents.toggleDevTools()
        event.preventDefault()
      }
    })
  })

  const dataDir = app.getPath('userData')
  const projectRoot = app.getAppPath()
  const envPath = app.isPackaged ? path.join(dataDir, '.env') : path.join(projectRoot, '.env')

  const store = new Store(dataDir)
  await store.load()
  const env = new EnvService(envPath)
  const ark = new ArkService(env, store)
  const dreamina = new DreaminaService(env, store)

  registerIpc({
    store,
    env,
    ark,
    dreamina,
    paths: { dataDir, libraryDir: store.libraryDir, envPath, projectRoot }
  })

  protocol.handle('dawn-media', async (request) => {
    try {
      const url = new URL(request.url)
      const key = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      if (!key) return new Response('Not found', { status: 404 })
      const filePath = decodeMediaKey(key)
      if (!isUnderDirectory(filePath, store.libraryDir) && !isUnderDirectory(filePath, dataDir)) {
        return new Response('Forbidden', { status: 403 })
      }
      if (!fs.existsSync(filePath)) return new Response('Not found', { status: 404 })
      return await net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })

  await createWindow()

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createWindow()
  })
})

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
