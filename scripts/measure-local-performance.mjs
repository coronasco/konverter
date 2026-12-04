import { spawn } from 'node:child_process'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createRequire } from 'node:module'
import { chromium as playwrightChromium } from '@playwright/test'
import chromium from '@sparticuz/chromium'

const require = createRequire(import.meta.url)
const { getJsPageSizeInKb } = require('next/dist/build/utils.js')
const root = process.cwd()
const buildId = (await readFile(path.join(root, '.next/BUILD_ID'), 'utf8')).trim()
const port = process.env.PERF_PORT || '3109'
const origin = `http://127.0.0.1:${port}`
const outputDirectory = path.resolve(process.env.PERF_OUTPUT_DIR || 'docs/qa')
const sampleCount = 3
const observationMs = 5000
const routes = ['/', '/json-formatter', '/qr-generator']
const widths = [375, 1440]
const startedAt = new Date().toISOString()
const safeRead = file => readFile(file, 'utf8').then(value => value.trim()).catch(() => null)
const executablePath = process.env.CHROMIUM_PATH || await chromium.executablePath()
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = ''
server.stdout.on('data', data => { serverLog += data.toString() })
server.stderr.on('data', data => { serverLog += data.toString() })
let browser

try {
  let ready = false
  for (let attempt = 0; attempt < 120; attempt++) {
    try { if ((await fetch(origin)).ok) { ready = true; break } } catch {}
    if (server.exitCode !== null) throw new Error(`The production server stopped: ${serverLog}`)
    await delay(500)
  }
  if (!ready) throw new Error(`The production server was not ready: ${serverLog}`)
  browser = await playwrightChromium.launch({ executablePath, args: chromium.args, headless: true })
  const samples = []
  for (const width of widths) for (const route of routes) for (let run = 1; run <= sampleCount; run++) {
    const height = width === 375 ? 812 : 1000
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'no-preference', locale: 'en-US' })
    await context.addInitScript(() => {
      const state = { lcp: [], shifts: [], tasks: [], observers: [] }
      window.__konverterPerformance = state
      for (const [type, key] of [['largest-contentful-paint', 'lcp'], ['layout-shift', 'shifts'], ['longtask', 'tasks']]) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue
        const observer = new PerformanceObserver(list => state[key].push(...list.getEntries()))
        observer.observe({ type, buffered: true })
        state.observers.push({ observer, key })
      }
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}${route}`, { waitUntil: 'load', timeout: 30000 })
    await page.waitForTimeout(observationMs)
    const metrics = await page.evaluate(() => {
      const state = window.__konverterPerformance
      for (const { observer, key } of state.observers) { state[key].push(...observer.takeRecords()); observer.disconnect() }
      const lcp = state.lcp.at(-1)
      const shifts = state.shifts.filter(entry => !entry.hadRecentInput).sort((a, b) => a.startTime - b.startTime)
      let cls = 0, current = 0, first = 0, previous = 0
      for (const entry of shifts) {
        if (current > 0 && entry.startTime - previous < 1000 && entry.startTime - first < 5000) current += entry.value
        else { first = entry.startTime; current = entry.value }
        previous = entry.startTime
        cls = Math.max(cls, current)
      }
      const navigation = performance.getEntriesByType('navigation')[0]
      const paint = performance.getEntriesByType('paint').find(entry => entry.name === 'first-contentful-paint')
      const scripts = performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('.js'))
      return {
        lcpMs: lcp?.startTime ?? null, cls,
        fcpMs: paint?.startTime ?? null, ttfbMs: navigation?.responseStart ?? null,
        loadEventEndMs: navigation?.loadEventEnd ?? null, observedThroughMs: performance.now(),
        lcpElement: lcp?.element ? { tagName: lcp.element.tagName, id: lcp.element.id || null, className: typeof lcp.element.className === 'string' ? lcp.element.className : null, size: lcp.size } : null,
        layoutShiftCount: shifts.length,
        longestMainThreadTaskMs: Math.max(0, ...state.tasks.map(entry => entry.duration)),
        mainThreadLongTaskCount: state.tasks.length,
        mainThreadLongTaskTotalMs: state.tasks.reduce((sum, entry) => sum + entry.duration, 0),
        observedJavaScript: { requests: scripts.length, transferBytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0), encodedBodyBytes: scripts.reduce((sum, entry) => sum + entry.encodedBodySize, 0), decodedBodyBytes: scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0) },
        supportedEntryTypes: PerformanceObserver.supportedEntryTypes,
        hardwareConcurrency: navigator.hardwareConcurrency,
      }
    })
    if (metrics.lcpMs === null) throw new Error(`No LCP observation for ${route} at ${width}px`)
    const sample = { route, viewport: { width, height, deviceScaleFactor: 1 }, run, ...metrics, pageErrors: errors }
    samples.push(sample)
    console.log(JSON.stringify({ route, width, run, lcpMs: metrics.lcpMs, cls: metrics.cls, longestMainThreadTaskMs: metrics.longestMainThreadTaskMs }))
    await context.close()
  }

  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
  const summaries = widths.flatMap(width => routes.map(route => {
    const group = samples.filter(sample => sample.viewport.width === width && sample.route === route)
    const range = key => ({ median: median(group.map(sample => sample[key])), min: Math.min(...group.map(sample => sample[key])), max: Math.max(...group.map(sample => sample[key])) })
    return { route, viewportWidth: width, sampleCount: group.length, lcpMs: range('lcpMs'), cls: range('cls'), fcpMs: range('fcpMs'), longestMainThreadTaskMs: range('longestMainThreadTaskMs') }
  }))
  const baselineLogPath = process.env.BASELINE_BUILD_LOG || path.resolve(root, 'docs/qa/baseline-build.log')
  const baselineLog = await safeRead(baselineLogPath)
  const baseline = new Map()
  for (const line of baselineLog?.split('\n') || []) {
    const match = line.match(/^[┌├└]\s+[○●ƒ]\s+(\S+)\s+[\d.]+\s+(?:B|kB)\s+([\d.]+)\s+(B|kB)/)
    if (match) baseline.set(match[1], Number(match[2]) * (match[3] === 'kB' ? 1000 : 1))
  }
  const buildManifest = JSON.parse(await readFile('.next/build-manifest.json', 'utf8'))
  const appManifest = JSON.parse(await readFile('.next/app-build-manifest.json', 'utf8'))
  const toolRoutes = ['/', '/json-formatter', '/css-minifier', '/base64-converter', '/password-generator', '/design-token-generator', '/qr-generator', '/color-generator', '/time-tracker', '/url-shortener', '/favicon-generator', '/svg-icon-pack-generator']
  const bundles = []
  for (const route of toolRoutes) {
    const [, firstLoadBytes] = await getJsPageSizeInKb('app', route, path.join(root, '.next'), buildManifest, structuredClone(appManifest), true)
    const oldBytes = baseline.get(route) ?? null
    bundles.push({ route, baselineFirstLoadGzipBytesRounded: oldBytes, currentFirstLoadGzipBytes: firstLoadBytes, deltaBytes: oldBytes === null ? null : firstLoadBytes - oldBytes, deltaPercent: oldBytes === null ? null : Math.round((firstLoadBytes / oldBytes - 1) * 1000) / 10 })
  }
  const endBuildId = (await readFile('.next/BUILD_ID', 'utf8')).trim()
  if (endBuildId !== buildId) throw new Error(`Build changed during measurement (${buildId} to ${endBuildId}). Rerun against a stable production build.`)
  const report = {
    generatedAt: new Date().toISOString(), startedAt, buildId, measurement: 'Local production-build laboratory observations; not field Core Web Vitals',
    browser: { name: 'Chromium', version: browser.version(), headless: true, source: '@sparticuz/chromium' },
    method: { server: 'next start on loopback; production .next build', protocol: 'HTTP localhost', samplesPerRouteAndViewport: sampleCount, routes, widths, observationAfterLoadMs: observationMs, theme: 'light', deviceScaleFactor: 1, narrowViewportIsPhysicalMobileDevice: false, browserCache: 'Fresh isolated context per sample; no HTTP cache carried between contexts', browserProcess: 'One browser process is reused; runtime and operating-system caches can be warm', serverCache: 'Production server started once; readiness fetch warms the home route before collection', throttling: 'No network or CPU throttling', interactions: 'None; initial navigation only', lcp: 'Last buffered largest-contentful-paint entry observed through five seconds after load', cls: 'Maximum layout-shift session-window score, excluding recent user input, with less than 1s between shifts and less than 5s window duration', inp: 'Not measured. No field INP or Lighthouse score is claimed.', firstLoadJs: 'Current values use the installed Next.js getJsPageSizeInKb diagnostic with gzip=true and generated route manifests; baseline uses rounded next build output. Lazy chunks/workers, CSS, fonts, HTML and subsequent interactions are not represented by this build diagnostic.' },
    environment: { platform: process.platform, architecture: process.arch, node: process.version, reportedCpuModel: os.cpus()[0]?.model || null, reportedLogicalCpuCount: os.cpus().length, availableParallelism: os.availableParallelism(), reportedTotalMemoryBytes: os.totalmem(), cpuQuota: await safeRead('/sys/fs/cgroup/cpu.max'), memoryLimit: await safeRead('/sys/fs/cgroup/memory.max'), limitations: ['Shared container hardware and concurrent work can affect scheduling.', 'Reported host CPUs and memory are not a guarantee of CPU entitlement.', 'Loopback transport omits real network latency, bandwidth constraints, TLS, CDN behavior and third-party integrations.', '375px is a narrow desktop-browser viewport, not a physical phone or CPU/network emulation.', 'Three runs show local variation; they do not estimate population percentiles.', 'Only the initial five seconds after load and light theme are measured; later interaction shifts are outside this run.', 'No prior-version LCP or CLS baseline is available. Before/after comparison is limited to the recorded bundle sizes.'] },
    summaries, samples, bundles, baselineBuildLogAvailable: baselineLog !== null,
  }
  await mkdir(outputDirectory, { recursive: true })
  await writeFile(path.join(outputDirectory, 'performance.json'), JSON.stringify(report, null, 2) + '\n')
  const rounded = value => String(Math.round(value * 100) / 100)
  const score = value => String(Math.round(value * 100000) / 100000)
  const markdown = [
    '# Local production-build performance evidence', '',
    `Measured build: \`${buildId}\`. Collection: ${startedAt} to ${report.generatedAt}. Browser: Chromium ${report.browser.version}.`, '',
    '**These are local laboratory observations, not field Core Web Vitals, a Lighthouse score, or a physical mobile-device benchmark.**', '',
    '## Initial navigation: LCP and CLS', '',
    'Three fresh browser contexts per page and viewport. Values are median [minimum–maximum]. No interaction or network/CPU throttling; light theme; DPR 1. Observation ends five seconds after the load event. CLS uses session windows and excludes shifts after recent input.', '',
    '| Route | Viewport | LCP ms | CLS | FCP ms | Longest main-thread task ms |',
    '|---|---:|---:|---:|---:|---:|',
    ...summaries.map(row => `| \`${row.route}\` | ${row.viewportWidth}px | ${rounded(row.lcpMs.median)} [${rounded(row.lcpMs.min)}–${rounded(row.lcpMs.max)}] | ${score(row.cls.median)} [${score(row.cls.min)}–${score(row.cls.max)}] | ${rounded(row.fcpMs.median)} | ${rounded(row.longestMainThreadTaskMs.median)} [${rounded(row.longestMainThreadTaskMs.min)}–${rounded(row.longestMainThreadTaskMs.max)}] |`), '',
    '## First Load JS: original build and rebuilt application', '',
    'Baseline values are the rounded gzip figures recorded in the original `next build` log. Current values use the same installed Next.js build diagnostic against the current route manifests. kB uses 1,000 bytes. This is a build statistic: lazy-loaded conversion engines/workers, CSS, fonts, HTML and later interactions are excluded. It is not the full network payload.', '',
    '| Route | Original kB | Current kB | Change |',
    '|---|---:|---:|---:|',
    ...bundles.map(row => `| \`${row.route}\` | ${row.baselineFirstLoadGzipBytesRounded === null ? 'unavailable' : rounded(row.baselineFirstLoadGzipBytesRounded / 1000)} | ${rounded(row.currentFirstLoadGzipBytes / 1000)} | ${row.deltaPercent === null ? 'unavailable' : `${row.deltaPercent > 0 ? '+' : ''}${row.deltaPercent}%`} |`), '',
    '## Method and limitations', '',
    ...report.environment.limitations.map(value => `- ${value}`),
    '- A single browser process is reused across fresh contexts. Server, runtime and operating-system caches may be warm.',
    '- Field INP is not measured. These data do not establish production Core Web Vitals.',
    '- Optional analytics and ads are disabled on localhost, so their production cost is outside this measurement.', '',
    'Raw samples, browser version, build ID, observation method, container-reported CPU/memory and byte counts are in `performance.json`.', '',
    '## Reproduce', '', '```bash', 'node scripts/measure-local-performance.mjs', '```', '',
    'Run after a production build, with no rebuild in progress. The script starts and stops its own local production server and uses the bundled Chromium. Set `BASELINE_BUILD_LOG` if the original build log is stored elsewhere. It fails if the build ID changes during collection.', '',
  ].join('\n')
  await writeFile(path.join(outputDirectory, 'performance.md'), markdown)
  console.log(JSON.stringify({ result: 'saved', outputDirectory, buildId, samples: samples.length, summaries, bundles }))
} finally {
  await browser?.close()
  server.kill('SIGTERM')
}
