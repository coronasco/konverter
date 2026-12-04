import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'

function largeSvg(paths: number) {
  const shapes = Array.from({ length: paths }, (_, index) => {
    const x = index % 100; const y = Math.floor(index / 100)
    return `<path d="M${x * 10} ${y * 10}c1.25-2.125 4.875-2.125 6.125 0s1.25 4.875 0 6.125-4.875 2.125-6.125 0Z" fill="#087f5b" opacity=".8"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${Math.ceil(paths / 100) * 10}">${shapes}</svg>`
}

test('measures large SVG conversion main-thread tasks', async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'The Long Tasks API used for this benchmark is available in Chromium; cancellation is checked separately in every browser.')
  const workers: string[] = []
  page.on('worker', worker => workers.push(worker.url()))
  await page.goto('/')
  await expect(page.getByAltText('Converted SVG preview', { exact: true })).toBeVisible()
  const results: unknown[] = []
  for (const paths of [2500, 7500]) {
    const svg = largeSvg(paths)
    await page.evaluate(() => {
      const state = window as unknown as { __svgPerf: { start: number; tasks: number[]; observer: PerformanceObserver } }
      const tasks: number[] = []
      const observer = new PerformanceObserver(list => { for (const entry of list.getEntries()) tasks.push(entry.duration) })
      observer.observe({ type: 'longtask', buffered: false })
      state.__svgPerf = { start: performance.now(), tasks, observer }
    })
    await page.getByLabel('Upload SVG file', { exact: true }).setInputFiles({ name: `large-${paths}.svg`, mimeType: 'image/svg+xml', buffer: Buffer.from(svg) })
    await expect.poll(() => page.getByLabel('Source SVG', { exact: true }).evaluate(input => (input as HTMLTextAreaElement).value.length)).toBe(svg.length)
    await expect(page.getByRole('status')).toContainText('SVG converted')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const result = await page.evaluate(() => {
      const state = window as unknown as { __svgPerf: { start: number; tasks: number[]; observer: PerformanceObserver } }
      const { start, tasks, observer } = state.__svgPerf
      for (const entry of observer.takeRecords()) tasks.push(entry.duration)
      observer.disconnect()
      return { elapsedMs: Math.round(performance.now() - start), longestMainThreadTaskMs: Math.max(0, ...tasks), longTaskCount: tasks.length, longTasksMs: tasks }
    })
    results.push({ paths, bytes: Buffer.byteLength(svg), ...result })
  }
  expect(workers).toHaveLength(2)
  const report = { buildId: (await readFile('.next/BUILD_ID', 'utf8')).trim(), recordedAt: new Date().toISOString(), browser: page.context().browser()?.version(), viewport: page.viewportSize(), method: 'Localhost, no network/CPU throttling, one upload per fixture after initial sample has loaded; PerformanceObserver longtask entries through the second animation frame after the result.', results }
  const reportPath = testInfo.outputPath('svg-performance.json')
  await writeFile(reportPath, JSON.stringify(report, null, 2))
  await testInfo.attach('svg-performance.json', { path: reportPath, contentType: 'application/json' })
  console.log(JSON.stringify({ svgPerformance: results }))
})

test('cancels a large SVG job and converts the next input without a stale result', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Upload SVG file', { exact: true }).setInputFiles({ name: 'large-cancel.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(largeSvg(7500)) })
  await page.getByRole('button', { name: 'Cancel conversion', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Conversion cancelled.')
  await expect(page.getByRole('button', { name: 'Download SVG', exact: true })).toBeDisabled()
  await page.getByLabel('Source SVG', { exact: true }).fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/></svg>')
  await page.getByRole('button', { name: 'Convert SVG', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('SVG converted')
  await page.getByRole('button', { name: 'SVG', exact: true }).click()
  await expect(page.getByLabel('SVG output', { exact: true })).toHaveValue(/<circle/)
  await expect.poll(() => page.workers().length).toBe(0)
})
