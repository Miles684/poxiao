const { chromium } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const outDir = path.resolve(__dirname, '..', 'screens')
fs.mkdirSync(outDir, { recursive: true })

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(`PAGEERROR: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`CONSOLE: ${message.text()}`))
  await page.addInitScript({ path: path.resolve(__dirname, 'mock-dawn.js') })
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)

  await page.getByRole('button', { name: /新建项目/ }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(outDir, '10-new-project.png') })
  await page.keyboard.press('Escape')

  await page.locator('.nav-item').filter({ hasText: '资产' }).click()
  await page.waitForTimeout(400)
  await page.locator('.asset-thumb').first().click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(outDir, '11-asset-preview.png') })
  await page.keyboard.press('Escape')

  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(400)
  await page.locator('.step-item').nth(4).click()
  await page.waitForTimeout(1000)
  await page.locator('.render-shot-card').first().scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: path.join(outDir, '12-step5-assets.png') })

  const generate = page.locator('.render-shot-card').first().getByRole('button', { name: '生成这一镜' })
  if (await generate.count()) {
    await generate.click()
    await page.waitForTimeout(2200)
    const modalVisible = await page.locator('.modal').count()
    console.log('modal count:', modalVisible)
    if (modalVisible) console.log('modal box:', await page.locator('.modal').first().boundingBox())
    await page.screenshot({ path: path.join(outDir, '13-quote-modal.png') })
  }

  console.log(errors.length ? errors.join('\n') : 'NO UI ERRORS')
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
