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
    let draft
    let calls = 0
    window.dawn.bootstrap = async () => {
      const result = await bootstrap()
      const project = result.state.projects[0]
      const all = [...project.script.characters, ...project.script.scenes]
      for (const item of all) {
        item.prompt = 'Cinematic reference, 85mm lens, muted teal, no text, no watermark'
        item.status = 'prompt'
      }
      draft = JSON.parse(JSON.stringify(project))
      return result
    }
    window.dawn.localizeAssetPrompt = async (_projectId, targetType, targetId) => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 150))
      const list = targetType === 'character' ? draft.script.characters : draft.script.scenes
      const target = list.find((item) => item.id === targetId)
      target.prompt = '电影感角色定妆照，柔和侧光，浅景深，真实的皮肤质感'
      target.status = 'prompt'
      draft.updatedAt = new Date(Date.now() + calls * 1000).toISOString()
      return { project: JSON.parse(JSON.stringify(draft)), prompt: target.prompt }
    }
    window.__localizeCalls = () => calls
  })
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })
  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(400)
  await page.locator('.step-item').nth(2).click()
  await page.waitForTimeout(1200)
  const values = await page.locator('.visual-card textarea').evaluateAll((nodes) => nodes.map((node) => node.value))
  const calls = await page.evaluate(() => window.__localizeCalls())
  console.log('localize calls:', calls)
  console.log('prompt values:', values)
  const english = values.filter((value) => /[A-Za-z]/.test(value))
  console.log(english.length ? `ENGLISH REMAINS: ${english.length}` : 'ALL PROMPTS CHINESE')
  await page.screenshot({ path: path.join(outDir, '15-step3-localized.png') })
  console.log(errors.length ? errors.join('\\n') : 'NO UI ERRORS')
  await browser.close()
  if (calls !== 6 || english.length) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
