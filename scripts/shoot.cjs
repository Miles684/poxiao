const { chromium } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const outDir = path.resolve(__dirname, '..', 'screens')
fs.mkdirSync(outDir, { recursive: true })

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--disable-gpu', '--font-render-hinting=none']
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`PAGEERROR: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`CONSOLE: ${message.text()}`)
  })
  await page.addInitScript({ path: path.resolve(__dirname, 'mock-dawn.js') })
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)

  const shot = async (name) => {
    await page.waitForTimeout(450)
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: false })
    console.log('shot', name)
  }

  await shot('01-projects')

  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(500)
  await shot('02-workspace-step1')

  const steps = page.locator('.step-item')
  const count = await steps.count()
  for (let i = 1; i < count; i += 1) {
    await steps.nth(i).click()
    await page.waitForTimeout(700)
    await shot(`0${i + 2}-workspace-step${i + 1}`)
  }

  await page.locator('.nav-item').filter({ hasText: '资产' }).click()
  await page.waitForTimeout(500)
  await shot('07-assets')

  await page.locator('.nav-item').filter({ hasText: '素材' }).click()
  await page.waitForTimeout(500)
  await shot('08-materials')

  await page.locator('.nav-item').filter({ hasText: '设置' }).click()
  await page.waitForTimeout(700)
  await shot('09-settings')

  if (errors.length) {
    console.log('--- UI ERRORS ---')
    for (const error of errors) console.log(error)
  } else {
    console.log('NO UI ERRORS')
  }
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
