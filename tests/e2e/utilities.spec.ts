import { test, expect, type Page, type Locator, type Route, type TestInfo } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import jsQR from 'jsqr'

const TIME_KEY = 'konverter.time.v2'
const LEGACY_KEY = 'timeTrackerSessions'
const LEGACY_BACKUP_KEY = 'konverter.time.legacy-backup'
type SavedSession = { id: string; project: string; task: string; notes: string; category: string; rate: number; currency: string; createdAt: number; status: string; intervals: { start: number; end: number | null }[]; legacy?: unknown }
type SavedHistory = { version: number; revision: number; sessions: SavedSession[]; recoveryEntries: unknown[] }

async function download(page: Page, button: Locator) {
  const pending = page.waitForEvent('download')
  await button.click()
  const result = await pending
  const file = await result.path()
  if (!file) throw new Error('The browser did not produce the exported file.')
  return { name: result.suggestedFilename(), bytes: await readFile(file) }
}
async function artifact(testInfo: TestInfo, name: string, body: Buffer, contentType: string) {
  const file = testInfo.outputPath(name)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, body)
  await testInfo.attach(name, { path: file, contentType })
}
async function screenshotPage(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0))
  return page.screenshot({ fullPage: true })
}
async function decodeQr(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { payload: jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data, width: info.width, height: info.height }
}
async function history(page: Page): Promise<SavedHistory | null> {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), TIME_KEY)
}
async function seed(page: Page, key: string, value: string) {
  await page.addInitScript(({ key, value }) => {
    if (!sessionStorage.getItem(`e2e-seeded:${key}`)) {
      localStorage.setItem(key, value)
      sessionStorage.setItem(`e2e-seeded:${key}`, 'true')
    }
  }, { key, value })
}
async function analytics(page: Page) {
  return page.evaluate(() => (window as unknown as { __utilityEvents: { name: string; params: Record<string, string> }[] }).__utilityEvents)
}
function parseCsv(source: string): string[][] {
  const rows: string[][] = [], row: string[] = []
  let cell = '', quoted = false
  const text = source.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const character = text[i]
    if (quoted) {
      if (character === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (character === '"') quoted = false
      else cell += character
    } else if (character === '"') quoted = true
    else if (character === ',') { row.push(cell); cell = '' }
    else if (character === '\n') { row.push(cell); rows.push([...row]); row.length = 0; cell = '' }
    else if (character !== '\r') cell += character
  }
  if (cell || row.length) rows.push([...row, cell])
  return rows
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('konverter-consent-v1', JSON.stringify({ analytics: false, ads: false }))
    const state = window as unknown as { __utilityEvents: unknown[] }
    state.__utilityEvents = []
    addEventListener('konverter:analytics', event => state.__utilityEvents.push((event as CustomEvent).detail))
  })
})

test('QR downloads contain the exact URL, Unicode, email, phone and escaped Wi-Fi payloads', async ({ page }, testInfo) => {
  await page.goto('/qr-generator')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  const url = 'https://example.com/?SENSITIVE_QR_QUERY=a%26b&name=%C8%99#chapter'
  await page.getByRole('textbox', { name: 'Website URL', exact: true }).fill(url)
  const fixtures = [
    { type: 'url', expected: url },
    { type: 'text', expected: 'Bună România! 👋 日本語' },
    { type: 'email', expected: 'mailto:hello@example.com?subject=Salut%20%26%20bun%C4%83&body=Line%201%0ALine%202' },
    { type: 'phone', expected: 'tel:+39011123456' },
    { type: 'wifi', expected: 'WIFI:T:WPA;S:Café\\;net;P:x\\:y\\;z\\\\q;H:true;;' },
  ]
  for (const fixture of fixtures) {
    await page.getByRole('combobox', { name: 'Content type', exact: true }).selectOption(fixture.type)
    if (fixture.type === 'text') await page.getByRole('textbox', { name: 'Text', exact: true }).fill(fixture.expected)
    if (fixture.type === 'email') {
      await page.getByLabel('Email address', { exact: true }).fill('hello@example.com')
      await page.getByLabel('Subject', { exact: true }).fill('Salut & bună')
      await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Line 1\nLine 2')
    }
    if (fixture.type === 'phone') await page.getByLabel('Phone number', { exact: true }).fill('+39 (011) 123-456')
    if (fixture.type === 'wifi') {
      await page.getByLabel('Network name (SSID)', { exact: true }).fill('Café;net')
      await page.getByLabel('Wi-Fi password', { exact: true }).fill('x:y;z\\q')
      await page.getByLabel('Hidden network', { exact: true }).check()
    }
    await expect(page.getByRole('button', { name: 'Download PNG', exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Generate QR', exact: true }).click()
    await expect(workspace.locator('p[role="status"]')).toContainText('independently decoded')
    await expect(workspace.getByRole('alert')).toHaveCount(0)
    const png = await download(page, page.getByRole('button', { name: 'Download PNG', exact: true }))
    expect(png.name).toBe('qr-code.png')
    expect([...png.bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(await decodeQr(png.bytes)).toEqual({ payload: fixture.expected, width: 512, height: 512 })
    if (fixture.type === 'url') {
      const svg = await download(page, page.getByRole('button', { name: 'Download SVG', exact: true }))
      expect(svg.name).toBe('qr-code.svg')
      expect((await decodeQr(svg.bytes)).payload).toBe(fixture.expected)
      await artifact(testInfo, 'qr-url-export.png', png.bytes, 'image/png')
    }
  }
  expect(JSON.stringify(await analytics(page))).not.toContain('SENSITIVE_QR_QUERY')
  expect(JSON.stringify(await analytics(page))).not.toContain('Café;net')
  expect((await analytics(page)).filter(event => event.name === 'conversion_success')).toHaveLength(5)
})

test('QR logo PNG remains decodable; changing options invalidates exports and invalid sizes report a real error', async ({ page }, testInfo) => {
  await page.goto('/qr-generator')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  const payload = 'https://www.konverter-online.com/?source=logo#tools'
  await page.getByRole('textbox', { name: 'Website URL', exact: true }).fill(payload)
  await page.getByText('Appearance and logo', { exact: true }).click()
  const logo = await sharp({ create: { width: 80, height: 40, channels: 4, background: '#087f5b' } }).png().toBuffer()
  await page.getByLabel('Center logo (PNG, JPEG or WebP, up to 4 MB)', { exact: true }).setInputFiles({ name: 'private-logo.png', mimeType: 'image/png', buffer: logo })
  await expect(page.getByRole('button', { name: 'Remove logo', exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Error correction', exact: true })).toBeDisabled()
  await expect(page.getByRole('combobox', { name: 'Error correction', exact: true })).toHaveValue('H')
  await page.getByLabel('Logo width (%)', { exact: true }).fill('12')
  await page.getByRole('combobox', { name: 'Logo shape', exact: true }).selectOption('original')
  await page.getByRole('button', { name: 'Generate QR', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('independently decoded')
  const png = await download(page, page.getByRole('button', { name: 'Download PNG', exact: true }))
  expect((await decodeQr(png.bytes)).payload).toBe(payload)
  const svg = await download(page, page.getByRole('button', { name: 'Download SVG', exact: true }))
  expect(svg.bytes.toString()).toContain('data:image/png;base64,')
  expect((await decodeQr(svg.bytes)).payload).toBe(payload)
  await artifact(testInfo, 'qr-logo-export.png', png.bytes, 'image/png')
  await artifact(testInfo, 'qr-generated-desktop.png', await screenshotPage(page), 'image/png')
  await page.getByLabel('Size (pixels)', { exact: true }).fill('127')
  await expect(page.getByRole('button', { name: 'Download PNG', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Generate QR', exact: true }).click()
  await expect(workspace.getByRole('alert')).toContainText('128')
  await page.getByLabel('Size (pixels)', { exact: true }).fill('768')
  await page.getByRole('button', { name: 'Generate QR', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('independently decoded')
  expect(await decodeQr((await download(page, page.getByRole('button', { name: 'Download PNG', exact: true }))).bytes)).toEqual({ payload, width: 768, height: 768 })
  expect(JSON.stringify(await analytics(page))).not.toContain('private-logo.png')
})

test('Palette worker extracts real uploaded pixels, excludes transparency, exports actual values and recovers from transparent input', async ({ page }, testInfo) => {
  const width = 128, height = 64, pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.set(x < 64 ? [255, 0, 0, 255] : x < 96 ? [0, 0, 255, 255] : [0, 255, 0, 0], (y * width + x) * 4)
  const png = await sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer()
  await page.goto('/color-generator')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  await page.getByLabel('Upload or drop an image', { exact: true }).setInputFiles({ name: 'SENSITIVE_PALETTE.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('button', { name: 'Extract palette', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('2 distinct colors extracted')
  await expect(page.getByRole('button', { name: 'Copy #ff0000', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy #0000ff', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy #00ff00', exact: true })).toHaveCount(0)
  const json = await download(page, page.getByRole('button', { name: 'Download JSON', exact: true }))
  const palette = JSON.parse(json.bytes.toString())
  expect(palette.colors.map((color: { hex: string }) => color.hex)).toEqual(['#ff0000', '#0000ff'])
  expect(palette.colors.map((color: { percentage: number }) => color.percentage)).toEqual([66.67, 33.33])
  expect(palette.colors[0].rgb).toBe('rgb(255 0 0)')
  expect(palette.colors[0].hsl).toBe('hsl(0 100% 50%)')
  const css = await download(page, page.getByRole('button', { name: 'Download CSS', exact: true }))
  expect(css.bytes.toString()).toContain('--color-1: #ff0000;')
  expect(css.bytes.toString()).toContain('--color-2: #0000ff;')
  await page.getByRole('combobox', { name: 'Color format', exact: true }).selectOption('hsl')
  await expect(page.getByRole('button', { name: 'Copy hsl(0 100% 50%)', exact: true })).toBeVisible()
  await artifact(testInfo, 'palette-export.json', json.bytes, 'application/json')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true)
  await artifact(testInfo, 'palette-generated-mobile.png', await screenshotPage(page), 'image/png')
  const transparent = await sharp({ create: { width: 16, height: 16, channels: 4, background: { r: 0, g: 255, b: 0, alpha: 0 } } }).png().toBuffer()
  await page.getByLabel('Upload or drop an image', { exact: true }).setInputFiles({ name: 'transparent.png', mimeType: 'image/png', buffer: transparent })
  await expect(page.getByRole('button', { name: 'Download JSON', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Extract palette', exact: true }).click()
  await expect(workspace.getByRole('alert')).toContainText('transparent')
  const mono = await sharp({ create: { width: 16, height: 16, channels: 4, background: '#087f5b' } }).png().toBuffer()
  await page.getByLabel('Upload or drop an image', { exact: true }).setInputFiles({ name: 'mono.png', mimeType: 'image/png', buffer: mono })
  await page.getByRole('button', { name: 'Extract palette', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('1 distinct color extracted')
  const monoJson = JSON.parse((await download(page, page.getByRole('button', { name: 'Download JSON', exact: true }))).bytes.toString())
  expect(monoJson.colors).toHaveLength(1)
  expect(monoJson.colors[0].hex).toBe('#087f5b')
  expect(monoJson.colors[0].percentage).toBe(100)
  expect(JSON.stringify(await analytics(page))).not.toContain('SENSITIVE_PALETTE')
})

test('Time Tracker preserves legacy history, survives reload and pause/resume, then exports accurate escaped CSV and backup', async ({ page }, testInfo) => {
  const legacy = [{ id: 'legacy-1', projectName: 'Legacy client', category: 'Design', hourlyRate: 40, currency: 'EUR', startTime: Date.parse('2025-09-21T09:00:00Z'), endTime: Date.parse('2025-09-21T10:00:05Z'), duration: 3600, earnings: 40, isActive: false }]
  const original = JSON.stringify(legacy)
  await seed(page, LEGACY_KEY, original)
  await page.clock.setFixedTime(new Date('2026-12-04T10:00:00Z'))
  await page.goto('/time-tracker')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  await expect(page.getByRole('cell', { name: 'Legacy client', exact: true })).toBeVisible()
  expect(await history(page)).toBeNull()
  expect(await page.evaluate(key => localStorage.getItem(key), LEGACY_KEY)).toBe(original)
  await page.getByLabel('Project name', { exact: true }).fill('=1+1')
  await page.getByLabel('Task', { exact: true }).fill('SENSITIVE_TIME_TASK')
  await page.getByLabel('Notes', { exact: true }).fill('Line one, "quoted"\nLine two')
  await page.getByLabel('Hourly rate', { exact: true }).fill('30')
  await page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('USD')
  await page.getByRole('button', { name: 'Start timer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), LEGACY_BACKUP_KEY)).toBe(original)
  await page.clock.setFixedTime(new Date('2026-12-04T10:00:30Z'))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await expect(page.getByLabel('Elapsed session time', { exact: true })).toHaveText('00:00:30')
  await page.clock.setFixedTime(new Date('2026-12-04T10:01:00Z'))
  await page.getByRole('button', { name: 'Pause timer', exact: true }).click()
  await expect(page.getByLabel('Elapsed session time', { exact: true })).toHaveText('00:01:00')
  await page.clock.setFixedTime(new Date('2026-12-04T10:05:00Z'))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Resume timer', exact: true })).toBeVisible()
  await expect(page.getByLabel('Elapsed session time', { exact: true })).toHaveText('00:01:00')
  await page.getByRole('button', { name: 'Resume timer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-04T10:06:00Z'))
  await page.getByRole('button', { name: 'Stop & save', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('Session saved to history')
  const saved = (await history(page))!
  expect(saved.sessions).toHaveLength(2)
  expect(saved.sessions.find(session => session.id === 'legacy-1')?.legacy).toEqual(legacy[0])
  const current = saved.sessions.find(session => session.project === '=1+1')!
  expect(current.status).toBe('completed')
  expect(current.intervals).toEqual([{ start: Date.parse('2026-12-04T10:00:00Z'), end: Date.parse('2026-12-04T10:01:00Z') }, { start: Date.parse('2026-12-04T10:05:00Z'), end: Date.parse('2026-12-04T10:06:00Z') }])
  await expect(workspace.getByText('Total · EUR', { exact: true })).toBeVisible()
  await expect(workspace.getByText('Total · USD', { exact: true })).toBeVisible()
  const csv = await download(page, page.getByRole('button', { name: 'Export CSV', exact: true }))
  expect(csv.name).toBe('konverter-time-history.csv')
  const rows = parseCsv(csv.bytes.toString())
  expect(rows).toHaveLength(3)
  expect(rows.every(row => row.length === 12)).toBe(true)
  const row = rows.find(row => row[0] === "'=1+1")!
  expect(row[1]).toBe('SENSITIVE_TIME_TASK')
  expect(row[2]).toBe('Line one, "quoted"\nLine two')
  expect(row.slice(6, 11)).toEqual(['120', '30', 'USD', '1', 'completed'])
  expect(JSON.parse(row[11])).toHaveLength(2)
  const backup = await download(page, page.getByRole('button', { name: 'Download backup', exact: true }))
  expect(JSON.parse(backup.bytes.toString())).toEqual(saved)
  expect(await page.evaluate(key => localStorage.getItem(key), LEGACY_KEY)).toBe(original)
  expect(JSON.stringify(await analytics(page))).not.toContain('SENSITIVE_TIME_TASK')
  await artifact(testInfo, 'time-history.csv', csv.bytes, 'text/csv')
  await artifact(testInfo, 'time-backup.json', backup.bytes, 'application/json')
  await artifact(testInfo, 'time-history-desktop.png', await screenshotPage(page), 'image/png')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true)
  await artifact(testInfo, 'time-history-mobile-dark.png', await screenshotPage(page), 'image/png')
})

test('Time Tracker coordinates competing tabs with one active timer and synchronizes pause, resume and stop', async ({ page, context }) => {
  await page.goto('/time-tracker')
  const other = await context.newPage()
  await other.goto('/time-tracker')
  await page.getByLabel('Project name', { exact: true }).fill('Tab one')
  await other.getByLabel('Project name', { exact: true }).fill('Tab two')
  const first = await page.getByRole('button', { name: 'Start timer', exact: true }).elementHandle()
  const second = await other.getByRole('button', { name: 'Start timer', exact: true }).elementHandle()
  await Promise.all([first!.evaluate(button => (button as HTMLButtonElement).click()), second!.evaluate(button => (button as HTMLButtonElement).click())])
  await expect(page.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await expect(other.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  expect((await history(page))!.sessions).toHaveLength(1)
  expect((await history(page))!.sessions[0].status).toBe('running')
  expect(await history(other)).toEqual(await history(page))
  await other.getByRole('button', { name: 'Pause timer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Resume timer', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Resume timer', exact: true }).click()
  await expect(other.getByRole('button', { name: 'Pause timer', exact: true })).toBeVisible()
  await other.getByRole('button', { name: 'Stop & save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start timer', exact: true })).toBeVisible()
  expect((await history(page))!.sessions).toHaveLength(1)
  expect((await history(page))!.sessions[0].status).toBe('completed')
  expect((await history(page))!.sessions[0].intervals).toHaveLength(2)
  await page.reload()
  await expect(page.getByRole('region', { name: / workspace$/ }).getByText('1 saved session', { exact: true })).toBeVisible()
  await other.close()
})

test('Time Tracker keeps another tab’s saved notes when an older editor tries to save', async ({ page, context }) => {
  const saved: SavedHistory = { version: 2, revision: 1, recoveryEntries: [], sessions: [{ id: 'shared-entry', project: 'Client', task: '', notes: 'Original note', category: 'Design', rate: 30, currency: 'EUR', createdAt: Date.parse('2025-01-02T10:00:00Z'), status: 'completed', intervals: [{ start: Date.parse('2025-01-02T10:00:00Z'), end: Date.parse('2025-01-02T11:00:00Z') }] }] }
  await seed(page, TIME_KEY, JSON.stringify(saved))
  await page.goto('/time-tracker')
  const other = await context.newPage()
  await other.goto('/time-tracker')
  await page.getByRole('button', { name: 'Edit Client', exact: true }).click()
  await other.getByRole('button', { name: 'Edit Client', exact: true }).click()
  await page.getByRole('textbox', { name: 'Entry notes', exact: true }).fill('New note saved by the first tab')
  await other.getByRole('textbox', { name: 'Entry project', exact: true }).fill('Draft from the second tab')
  await page.getByRole('button', { name: 'Save time entry', exact: true }).click()
  await expect(page.getByRole('region', { name: / workspace$/ }).locator('p[role="status"]')).toContainText('Time entry saved')
  await other.getByRole('button', { name: 'Save time entry', exact: true }).click()
  await expect(other.getByRole('region', { name: / workspace$/ }).getByRole('alert')).toContainText('changed in another tab')
  await expect(other.getByRole('textbox', { name: 'Entry project', exact: true })).toHaveValue('Draft from the second tab')
  await expect(other.getByRole('textbox', { name: 'Entry notes', exact: true })).toHaveValue('Original note')
  expect((await history(other))!.sessions[0].notes).toBe('New note saved by the first tab')
  expect((await history(other))!.sessions[0].project).toBe('Client')
  await other.getByRole('button', { name: 'Cancel edit', exact: true }).click()
  await other.getByRole('button', { name: 'Edit Client', exact: true }).click()
  await expect(other.getByRole('textbox', { name: 'Entry notes', exact: true })).toHaveValue('New note saved by the first tab')
  await other.getByRole('textbox', { name: 'Entry project', exact: true }).fill('Reviewed project')
  await other.getByRole('button', { name: 'Save time entry', exact: true }).click()
  await expect(other.getByRole('region', { name: / workspace$/ }).locator('p[role="status"]')).toContainText('Time entry saved')
  expect((await history(page))!.sessions[0].notes).toBe('New note saved by the first tab')
  expect((await history(page))!.sessions[0].project).toBe('Reviewed project')
  await other.close()
})

test('Time Tracker protects corrupt storage, exports its raw bytes, restores a valid backup and rejects conflicting records', async ({ page }) => {
  const corrupt = '{broken: SENSITIVE_OLD_HISTORY'
  await seed(page, TIME_KEY, corrupt)
  await page.goto('/time-tracker')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  await expect(workspace.getByRole('alert')).toContainText('damaged')
  await expect(page.getByRole('button', { name: 'Start timer', exact: true })).toBeDisabled()
  expect(await page.evaluate(key => localStorage.getItem(key), TIME_KEY)).toBe(corrupt)
  const raw = await download(page, page.getByRole('button', { name: 'Download recovery copy', exact: true }))
  expect(JSON.parse(raw.bytes.toString()).current).toBe(corrupt)
  await page.getByText('Restore or merge a JSON backup', { exact: true }).click()
  const upload = page.getByLabel('Time Tracker backup', { exact: true })
  await upload.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{invalid') })
  await expect(workspace.getByRole('alert')).toContainText('not valid JSON')
  expect(await page.evaluate(key => localStorage.getItem(key), TIME_KEY)).toBe(corrupt)
  const recovered: SavedHistory = { version: 2, revision: 3, recoveryEntries: [], sessions: [{ id: 'recovered-1', project: 'Recovered project', task: '', notes: '', category: 'Design', rate: 24, currency: 'EUR', createdAt: Date.parse('2025-01-02T10:00:00Z'), status: 'completed', intervals: [{ start: Date.parse('2025-01-02T10:00:00Z'), end: Date.parse('2025-01-02T11:00:00Z') }] }] }
  const extreme = structuredClone(recovered)
  extreme.sessions[0].intervals = [{ start: 0, end: 8640000000000000 }]
  await upload.setInputFiles({ name: 'extreme.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(extreme)) })
  await expect(workspace.getByRole('alert')).toContainText('future')
  expect(await page.evaluate(key => localStorage.getItem(key), TIME_KEY)).toBe(corrupt)
  await upload.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(recovered)) })
  await expect(workspace.locator('p[role="status"]')).toContainText('Backup restored')
  await expect(page.getByRole('button', { name: 'Start timer', exact: true })).toBeEnabled()
  await expect(page.getByRole('cell', { name: 'Recovered project', exact: true })).toBeVisible()
  expect((await history(page))!.sessions).toEqual(recovered.sessions)
  const preserved = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('konverter.time.recovery.')).map(key => localStorage.getItem(key)))
  expect(preserved).toContain(corrupt)
  const conflicting = structuredClone(recovered)
  conflicting.sessions[0].notes = 'Conflicting replacement'
  await upload.setInputFiles({ name: 'conflict.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(conflicting)) })
  await expect(workspace.getByRole('alert')).toContainText('conflicts')
  expect((await history(page))!.sessions).toEqual(recovered.sessions)
  expect(JSON.stringify(await analytics(page))).not.toContain('SENSITIVE_OLD_HISTORY')
})

test('URL Shortener keeps the full destination through provider errors and cancellation, then hands the returned link to QR', async ({ page }) => {
  const input = 'https://example.com/path?SENSITIVE_URL=a%26b&name=%C8%99#fragment'
  const received: unknown[] = []
  let mode: 'timeout' | 'rate_limit' | 'pending' | 'success' = 'timeout'
  let held: Route | undefined
  await page.route('**/api/shorten', async route => {
    received.push(route.request().postDataJSON())
    if (mode === 'pending') { held = route; return }
    if (mode === 'success') { await route.fulfill({ status: 200, json: { url: 'https://tinyurl.com/e2e-fixture', provider: 'TinyURL' } }); return }
    await route.fulfill({ status: mode === 'timeout' ? 504 : 429, json: { code: mode, error: mode === 'timeout' ? 'TinyURL timed out. Please try again.' : 'TinyURL is rate limiting requests. Please try again later.' } })
  })
  await page.goto('/url-shortener')
  const workspace = page.getByRole('region', { name: / workspace$/ })
  await page.getByLabel('Long URL', { exact: true }).fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Shorten URL', exact: true }).click()
  await expect(workspace.getByRole('alert')).toContainText('HTTP')
  expect(received).toHaveLength(0)
  await page.getByLabel('Long URL', { exact: true }).fill(input)
  await page.getByRole('button', { name: 'Shorten URL', exact: true }).click()
  await expect(workspace.getByRole('alert')).toContainText('timed out')
  await expect(page.getByLabel('Long URL', { exact: true })).toHaveValue(input)
  await expect(page.getByRole('button', { name: 'Create QR code', exact: true })).toHaveCount(0)
  mode = 'rate_limit'
  await page.getByRole('button', { name: 'Shorten URL', exact: true }).click()
  await expect(workspace.getByRole('alert')).toContainText('rate limiting')
  await expect(page.getByLabel('Long URL', { exact: true })).toHaveValue(input)
  mode = 'pending'
  await page.getByRole('button', { name: 'Shorten URL', exact: true }).click()
  await expect.poll(() => !!held).toBe(true)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByLabel('Long URL', { exact: true })).toHaveValue(input)
  await held!.fulfill({ status: 200, json: { url: 'https://tinyurl.com/stale-fixture' } }).catch(() => undefined)
  await expect(page.getByRole('link', { name: 'https://tinyurl.com/stale-fixture', exact: true })).toHaveCount(0)
  mode = 'success'
  await page.getByRole('button', { name: 'Shorten URL', exact: true }).click()
  await expect(workspace.locator('p[role="status"]')).toContainText('TinyURL created this link')
  expect(received).toHaveLength(4)
  expect(received.every(value => JSON.stringify(value) === JSON.stringify({ url: input }))).toBe(true)
  const link = page.getByRole('link', { name: 'Open link', exact: true })
  await expect(link).toHaveAttribute('href', 'https://tinyurl.com/e2e-fixture')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  expect(JSON.stringify(await analytics(page))).not.toContain('SENSITIVE_URL')
  expect((await analytics(page)).filter(event => event.name === 'conversion_success')).toHaveLength(1)
  await page.getByRole('button', { name: 'Create QR code', exact: true }).click()
  await expect(page).toHaveURL(/\/qr-generator$/)
  await expect(page.getByRole('textbox', { name: 'Website URL', exact: true })).toHaveValue('https://tinyurl.com/e2e-fixture')
  expect(await page.evaluate(() => sessionStorage.getItem('konverter.qr-handoff'))).toBeNull()
  await page.getByRole('button', { name: 'Generate QR', exact: true }).click()
  await expect(page.getByRole('region', { name: / workspace$/ }).locator('p[role="status"]')).toContainText('independently decoded')
  expect((await decodeQr((await download(page, page.getByRole('button', { name: 'Download PNG', exact: true }))).bytes)).payload).toBe('https://tinyurl.com/e2e-fixture')
})
