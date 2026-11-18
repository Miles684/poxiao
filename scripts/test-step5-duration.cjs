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
  await page.addInitScript(() => {
    window.__preparedDurations = []
    const prepare = window.dawn.prepareVideo
    window.dawn.prepareVideo = async (input) => {
      window.__preparedDurations.push(input.duration)
      return prepare(input)
    }
  })
  await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' })
  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(500)
  await page.locator('.step-item').nth(4).click()
  await page.waitForTimeout(700)

  const labels = await page.locator('.render-duration').allInnerTexts()
  console.log('visible durations:', labels.join(' | '))
  const expected = ['本镜 6s', '本镜 4s', '本镜 7s', '本镜 6s', '本镜 7s', '本镜 8s']
  if (JSON.stringify(labels) !== JSON.stringify(expected)) {
    throw new Error(`Unexpected per-shot durations: ${JSON.stringify(labels)}`)
  }
  if (await page.locator('.duration-control input[type="range"]').count()) {
    throw new Error('Global duration range should be removed')
  }
  await page.locator('.render-config').scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await page.screenshot({ path: path.join(outDir, '17-step5-duration-config.png') })

  const modalSpecs = []
  for (let index = 0; index < expected.length; index += 1) {
    const card = page.locator('.render-shot-card').nth(index)
    await card.getByRole('button', { name: '生成这一镜' }).click()
    await page.locator('.modal').waitFor({ state: 'visible' })
    const spec = (await page.locator('.modal').innerText()).match(/本镜 (\d+)s/)?.[0] || ''
    modalSpecs.push(spec)
    await page.getByRole('button', { name: '暂不生成' }).click()
    await page.waitForTimeout(120)
  }

  const prepared = await page.evaluate(() => window.__preparedDurations)
  console.log('prepare durations:', prepared.join(', '))
  console.log('modal specs:', modalSpecs.join(' | '))
  if (JSON.stringify(prepared) !== JSON.stringify([6, 4, 7, 6, 7, 8])) {
    throw new Error(`prepareVideo received wrong durations: ${JSON.stringify(prepared)}`)
  }
  if (JSON.stringify(modalSpecs) !== JSON.stringify(expected)) {
    throw new Error(`Quote modal specs do not match per-shot durations: ${JSON.stringify(modalSpecs)}`)
  }

  await page.screenshot({ path: path.join(outDir, '16-step5-per-shot-duration.png'), fullPage: false })
  console.log('PER-SHOT DURATIONS OK')
  console.log(errors.length ? errors.join('\\n') : 'NO UI ERRORS')
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
