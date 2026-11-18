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
  await page.locator('.nav-item').filter({ hasText: '工作区' }).click()
  await page.waitForTimeout(500)
  await page.locator('.step-item').nth(3).click()
  await page.waitForTimeout(700)

  const cards = page.locator('.prompt-model-card')
  if ((await cards.count()) !== 3) throw new Error('Expected 3 prompt model cards')
  const initial = await page.locator('.prompt-model-card.is-selected').innerText()
  if (!initial.includes('Seedance 2.5')) throw new Error(`Unexpected initial model: ${initial}`)
  console.log('initial:', initial.split('\n')[1])

  await page.locator('.prompt-model-card').filter({ hasText: 'MiniMax H3' }).click()
  await page.waitForTimeout(500)
  const h3Card = await page.locator('.prompt-model-card.is-selected').innerText()
  if (!h3Card.includes('MiniMax H3')) throw new Error('MiniMax H3 was not selected')
  const label = await page.locator('.editor-label').first().innerText()
  if (!label.includes('English')) throw new Error(`H3 label should be English: ${label}`)
  if (await page.locator('.negative-row').count()) throw new Error('H3 should hide negative prompt row')
  await page.screenshot({ path: path.join(outDir, '18-step4-minimax.png') })

  const firstCard = page.locator('.video-prompt-card').first()
  await firstCard.getByRole('button', { name: /^(重写|生成)这一镜$/ }).click()
  await page.waitForTimeout(900)
  const h3Text = await firstCard.locator('.mono-prompt').inputValue()
  if (!h3Text.startsWith('subject_definitions:')) throw new Error('H3 output missing fixed first field')
  if (!h3Text.includes('[Shot 1]')) throw new Error('H3 output missing shot marker')
  if (!h3Text.includes('overall_soundscape:')) throw new Error('H3 output missing soundscape field')
  console.log('H3 fields OK')

  await page.locator('.prompt-model-card').filter({ hasText: 'Seedance 2.0' }).click()
  await page.waitForTimeout(500)
  if (!(await page.locator('.editor-label').first().innerText()).includes('中文')) {
    throw new Error('Seedance label should be Chinese')
  }
  if (!(await page.locator('.negative-row').count())) throw new Error('Seedance should show negative prompt row')
  await page.screenshot({ path: path.join(outDir, '19-step4-seedance20.png') })

  await firstCard.getByRole('button', { name: /^(重写|生成)这一镜$/ }).click()
  await page.waitForTimeout(900)
  const s20Text = await firstCard.locator('.mono-prompt').inputValue()
  if (!s20Text.includes('图片1') || s20Text.includes('subject_definitions:')) {
    throw new Error('Seedance 2.0 output is not the expected paragraph template')
  }
  console.log('Seedance 2.0 paragraph OK')

  console.log('PROMPT MODEL SWITCH OK')
  console.log(errors.length ? errors.join('\n') : 'NO UI ERRORS')
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
