const { chromium } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')

const CHROME = 'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe'
const outDir = path.resolve(__dirname, '..', 'screens')
fs.mkdirSync(outDir, { recursive: true })

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(`PAGEERROR: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`CONSOLE: ${message.text()}`))
  await page.addInitScript({ path: path.resolve(__dirname, 'mock-dawn.js') })
  await page.addInitScript(() => {
    const bootstrap = window.dawn.bootstrap
    const poll = window.dawn.pollVideo
    const updateProject = window.dawn.updateProject
    const markQueued = (project) => {
      if (project?.storyboard?.shots?.[1]) project.storyboard.shots[1].video = { status: 'queued' }
      return project
    }
    window.dawn.bootstrap = async () => {
      const result = await bootstrap()
      result.state.projects.forEach(markQueued)
      return result
    }
    window.dawn.updateProject = async (...args) => markQueued(await updateProject(...args))
    window.dawn.pollVideo = async (projectId, shotId) => {
      const result = await poll(projectId, shotId)
      const project = result.project
      project.storyboard.shots[1].video = { status: 'failed', error: '测试失败：视频服务返回错误' }
      project.updatedAt = new Date().toISOString()
      return { ...result, state: 'failed', message: '测试失败：视频服务返回错误', project }
    }
  })
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })
  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(500)
  await page.locator('.step-item').nth(4).click()
  await page.waitForTimeout(8500)
  const modalVisible = await page.locator('.modal').count()
  console.log('failure modal count:', modalVisible)
  if (modalVisible) {
    console.log('failure text:', await page.locator('.modal').innerText())
  }
  await page.screenshot({ path: path.join(outDir, '14-failure-modal.png') })
  console.log(errors.length ? errors.join('\n') : 'NO UI ERRORS')
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
