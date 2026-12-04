import { test, expect, type Page, type Locator, type Download } from '@playwright/test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import JSZip from 'jszip'
import { JSDOM } from 'jsdom'
import * as ts from 'typescript'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { parse as parseSfc, compileScript } from '@vue/compiler-sfc'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'

const richSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120" height="60" aria-labelledby="title" data-test="SENSITIVE_SVG"><title id="title">Café &amp; tea {special}</title><defs><linearGradient id="paint"><stop stop-color="#087f5b"/><stop offset="1" stop-color="#6fe7b1"/></linearGradient><clipPath id="clip"><rect x="5" y="4" width="105" height="50"/></clipPath><mask id="mask"><rect width="120" height="60" fill="white"/></mask></defs><g transform="translate(4 7)" mask="url(#mask)"><g transform="rotate(12)"><path id="shape" clip-path="url(#clip)" style="fill:url(#paint);stroke-width:2" d="M0 0h80v30z"/></g></g><text x="3" y="55">é &amp; &lt; &gt; {literal}</text></svg>`
async function downloaded(download: Download) {
  const file = await download.path(); if (!file) throw new Error('No downloaded file was produced.')
  return { name: download.suggestedFilename(), bytes: await readFile(file) }
}
async function download(page: Page, button: Locator) { const pending = page.waitForEvent('download'); await button.click(); return downloaded(await pending) }
async function recordAnalytics(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __testSvgEvents: unknown[] }; state.__testSvgEvents = []
    window.addEventListener('konverter:analytics', event => state.__testSvgEvents.push((event as CustomEvent).detail))
  })
}
async function compileAndRender(reactSource: string, vueSource?: string) {
  await mkdir(path.join(process.cwd(), 'node_modules/.cache'), { recursive: true })
  const temporary = await mkdtemp(path.join(process.cwd(), 'node_modules/.cache/konverter-e2e-'))
  async function load(code: string, name: string, typecheck = false) {
    const file = path.join(temporary, `${name}.tsx`); await writeFile(file, code)
    if (typecheck) {
      const program = ts.createProgram([file], { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, skipLibCheck: true, noEmit: true, esModuleInterop: true })
      expect(ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'))).toEqual([])
    }
    const compiled = ts.transpileModule(code, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true })
    expect(compiled.diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error)).toEqual([])
    const modulePath = path.join(temporary, `${name}.mjs`); await writeFile(modulePath, compiled.outputText)
    return import(/* webpackIgnore: true */ pathToFileURL(modulePath).href)
  }
  try {
    const react = await load(reactSource, 'downloaded-react', true)
    const html = renderToStaticMarkup(createElement(Fragment, null, createElement(react.default), createElement(react.default)))
    verifyReferences(html)
    if (vueSource) {
      const { descriptor, errors } = parseSfc(vueSource); expect(errors).toEqual([])
      const compiled = compileScript(descriptor, { id: 'downloaded-vue', inlineTemplate: true })
      const vue = await load(compiled.content, 'downloaded-vue')
      verifyReferences(await renderToString(createSSRApp({ render: () => h('div', [h(vue.default), h(vue.default)]) })))
    }
    return html
  } finally { await rm(temporary, { recursive: true, force: true }) }
}
function verifyReferences(html: string) {
  const document = new JSDOM(`<body>${html}</body>`).window.document
  const ids = Array.from(document.querySelectorAll('[id]')).map(element => element.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const element of document.querySelectorAll('*')) for (const attr of Array.from(element.attributes)) {
    const references = [...attr.value.matchAll(/url\(["']?#([^\s)'"}]+)["']?\)/g)].map(match => match[1])
    if (['href', 'xlink:href'].includes(attr.name) && attr.value.startsWith('#')) references.push(attr.value.slice(1))
    if (attr.name === 'aria-labelledby') references.push(...attr.value.split(/\s+/))
    for (const ref of references) expect(ids, `missing ID reference ${ref}`).toContain(ref)
  }
  return document
}
async function rgba(bytes: Buffer) { return sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true }) }
function alphaBounds(data: Buffer, width: number, height: number) {
  let minX = width, minY = height, maxX = -1, maxY = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 4) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y) }
  return { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 }
}

test('SVG converter exports matching SVG, CSS and compilable TSX; unsafe and invalid inputs recover', async ({ page, context }) => {
  await recordAnalytics(page)
  const requested: string[] = []; const consoleText: string[] = []
  page.on('request', request => requested.push(request.url())); page.on('console', message => consoleText.push(message.text()))
  await page.goto('/')
  await page.getByLabel('Source SVG', { exact: true }).fill(richSvg)
  await expect(page.getByRole('button', { name: 'Download SVG', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Convert SVG', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('SVG converted')
  const svg = await download(page, page.getByRole('button', { name: 'Download SVG', exact: true }))
  expect(svg.name).toBe('konverter.svg')
  const sourceRaster = await sharp(Buffer.from(richSvg)).png().toBuffer()
  const exportedRaster = await sharp(svg.bytes).png().toBuffer()
  expect((await rgba(sourceRaster)).data.equals((await rgba(exportedRaster)).data)).toBe(true)
  await page.getByRole('button', { name: 'CSS', exact: true }).click()
  const css = await download(page, page.getByRole('button', { name: 'Download CSS', exact: true }))
  expect(css.bytes.toString()).toContain('data:image/svg+xml,')
  const fixture = await context.newPage()
  await fixture.setContent(`<style>html,body{margin:0;background:transparent}${css.bytes.toString()}</style><div class="svg-background" style="width:240px;height:120px"></div>`)
  await expect(fixture.locator('.svg-background')).toHaveCSS('background-size', 'contain')
  const screenshot = await fixture.locator('.svg-background').screenshot({ omitBackground: true })
  const rendered = await rgba(screenshot)
  expect(rendered.info.width).toBe(240); expect(rendered.info.height).toBe(120)
  expect(alphaBounds(rendered.data, 240, 120).width).toBeGreaterThan(100)
  await fixture.close()
  await page.getByRole('button', { name: 'React', exact: true }).click()
  await page.getByLabel('Component name', { exact: true }).fill('Café 1 icon')
  const tsx = await download(page, page.getByRole('button', { name: 'Download TSX', exact: true }))
  const html = await compileAndRender(tsx.bytes.toString())
  expect(html).toContain('Café &amp; tea {special}')
  await page.getByLabel('Source SVG', { exact: true }).fill('<svg><g></svg>')
  await expect(page.getByRole('button', { name: 'Download TSX', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Convert SVG', exact: true }).click()
  await expect(page.locator('.workspace [role="alert"]')).toContainText('Invalid SVG XML')
  await page.getByLabel('Source SVG', { exact: true }).fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="window.__svgExecuted=true"><script>window.__svgExecuted=true</script><image href="https://example.invalid/SENSITIVE_REMOTE"/><rect width="24" height="24" fill="#087f5b"/></svg>')
  await page.getByRole('button', { name: 'Convert SVG', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('SVG converted')
  await page.getByRole('button', { name: 'SVG', exact: true }).click()
  const safe = await page.getByLabel('SVG output', { exact: true }).inputValue()
  expect(safe).not.toMatch(/script|onload|SENSITIVE_REMOTE/)
  expect(await page.evaluate(() => (window as unknown as { __svgExecuted?: boolean }).__svgExecuted)).toBeUndefined()
  expect(requested.join('\n')).not.toContain('SENSITIVE_REMOTE')
  const events = await page.evaluate(() => (window as unknown as { __testSvgEvents: unknown[] }).__testSvgEvents)
  expect(JSON.stringify(events)).not.toContain('SENSITIVE_SVG'); expect(consoleText.join('\n')).not.toContain('SENSITIVE_SVG')
})

test('SVG raster and PDF downloads have true signatures, dimensions and transparency; stale exports are cancelled', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Source SVG', { exact: true }).fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect x="10" y="10" width="80" height="30" fill="#087f5b"/></svg>')
  await page.getByRole('button', { name: 'Convert SVG', exact: true }).click(); await expect(page.getByRole('status')).toContainText('SVG converted')
  await page.getByText('Advanced options, color and image exports', { exact: true }).click()
  await page.getByLabel('Width (px)', { exact: true }).fill('240'); await page.getByLabel('Height (px)', { exact: true }).fill('120')
  const png = await download(page, page.getByRole('button', { name: 'Download PNG', exact: true }))
  expect([...png.bytes.subarray(0, 8)]).toEqual([137,80,78,71,13,10,26,10])
  const pngPixels = await rgba(png.bytes); expect(pngPixels.info.width).toBe(240); expect(pngPixels.info.height).toBe(120); expect(pngPixels.data[3]).toBe(0)
  expect(alphaBounds(pngPixels.data, 240, 120)).toMatchObject({ minX: 20, minY: 20, width: 160, height: 60 })
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('jpeg')
  const jpeg = await download(page, page.getByRole('button', { name: 'Download JPEG', exact: true }))
  expect([...jpeg.bytes.subarray(0, 3)]).toEqual([255,216,255]); expect((await sharp(jpeg.bytes).metadata()).width).toBe(240)
  const jpegPixels = await rgba(jpeg.bytes); expect([...jpegPixels.data.subarray(0, 3)].every(value => value >= 250)).toBe(true)
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('webp')
  const webp = await download(page, page.getByRole('button', { name: 'Download WEBP', exact: true }))
  expect(webp.bytes.toString('ascii', 0, 4)).toBe('RIFF'); expect(webp.bytes.toString('ascii', 8, 12)).toBe('WEBP'); expect((await sharp(webp.bytes).metadata()).height).toBe(120)
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('pdf')
  const pdf = await download(page, page.getByRole('button', { name: 'Download PDF', exact: true }))
  expect(pdf.bytes.toString('ascii', 0, 5)).toBe('%PDF-'); expect(pdf.bytes.toString('latin1')).toContain('/Type /Page')
  const mediaBox = pdf.bytes.toString('latin1').match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)
  expect(mediaBox).not.toBeNull(); expect(Number(mediaBox![1])).toBe(180); expect(Number(mediaBox![2])).toBe(90)
  const sizes = await download(page, page.getByRole('button', { name: 'Download icon sizes ZIP', exact: true }))
  const zip = await JSZip.loadAsync(sizes.bytes)
  for (const size of [16,24,32,48,64,128,256,512]) expect((await sharp(await zip.file(`icon-${size}.png`)!.async('nodebuffer')).metadata()).width).toBe(size)
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('png')
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) { original.call(this, blob => setTimeout(() => callback(blob), 200), type, quality) }
  })
  let downloads = 0; page.on('download', () => downloads++)
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click()
  await page.getByLabel('Source SVG', { exact: true }).fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/></svg>')
  await expect(page.getByRole('status')).toContainText('Settings changed during export')
  expect(downloads).toBe(0)
})

test('Icon pack ZIP contains valid React/Vue components and a collision-free sprite; bad files cannot produce a partial-success ZIP', async ({ page }) => {
  await recordAnalytics(page); await page.goto('/svg-icon-pack-generator')
  await page.getByLabel('Upload multiple SVG icons', { exact: true }).setInputFiles([
    { name: 'same.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(richSvg) },
    { name: 'same.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(richSvg.replace('#087f5b', '#0000ff')) },
    { name: '1 icon.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#000" opacity=".5"/></svg>') },
    { name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg><oops></svg>') },
  ])
  await expect(page.getByText('3 valid / 4 selected', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download ZIP', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Remove bad.svg', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Download ZIP', exact: true })).toBeEnabled()
  const archive = await download(page, page.getByRole('button', { name: 'Download ZIP', exact: true }))
  const zip = await JSZip.loadAsync(archive.bytes)
  expect(Object.keys(zip.files).filter(name => !zip.files[name].dir)).toHaveLength(13)
  for (const file of ['react/Same.tsx', 'react/Same2.tsx', 'react/Icon1Icon.tsx', 'vue/Same.vue', 'react/index.ts', 'vue/index.ts', 'sprite.svg', 'README.md']) expect(zip.file(file)).not.toBeNull()
  await compileAndRender(await zip.file('react/Same.tsx')!.async('string'), await zip.file('vue/Same.vue')!.async('string'))
  const sprite = await zip.file('sprite.svg')!.async('string'); verifyReferences(sprite)
  const spriteDocument = new JSDOM(sprite, { contentType: 'image/svg+xml' }).window.document
  expect(spriteDocument.querySelectorAll('symbol')).toHaveLength(3)
  const gradIds = Array.from(spriteDocument.querySelectorAll('linearGradient')).map(element => element.id); expect(new Set(gradIds).size).toBe(2)
  await page.getByLabel('Use currentColor for solid fills and strokes', { exact: true }).check()
  const recolored = await download(page, page.getByRole('button', { name: 'Download ZIP', exact: true }))
  const second = await JSZip.loadAsync(recolored.bytes)
  expect(await second.file('svg/same.svg')!.async('string')).toContain('url(#')
  const simple = await second.file('svg/1-icon.svg')!.async('string'); expect(simple).toContain('fill="none"'); expect(simple).toContain('stroke="currentColor"'); expect(simple).toContain('opacity=".5"')
  const events = await page.evaluate(() => (window as unknown as { __testSvgEvents: unknown[] }).__testSvgEvents)
  expect(JSON.stringify(events)).not.toContain('same.svg'); expect(JSON.stringify(events)).not.toContain('SENSITIVE_SVG')
})

test('Favicon packs preserve portrait/landscape/transparency and contain exact PNG, real ICO, coherent manifest and HTML', async ({ page }) => {
  const portrait = await sharp({ create: { width: 40, height: 100, channels: 4, background: '#087f5b' } }).png().toBuffer()
  const landscape = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80"><rect width="200" height="80" fill="#087f5b"/></svg>')
  const transparent = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="20" fill="#087f5b"/></svg>')).png().toBuffer()
  await recordAnalytics(page); await page.goto('/favicon-generator')
  for (const fixture of [{ name: 'portrait.png', mimeType: 'image/png', buffer: portrait, ratio: .4 }, { name: 'landscape.svg', mimeType: 'image/svg+xml', buffer: landscape, ratio: 2.5 }, { name: 'transparent.png', mimeType: 'image/png', buffer: transparent, ratio: 1 }]) {
    await page.getByLabel('Upload favicon source image', { exact: true }).setInputFiles(fixture)
    await page.getByLabel('App name', { exact: true }).fill('SENSITIVE_APP_Ș & <brand>')
    await page.getByLabel('Short name', { exact: true }).fill('Brand')
    await page.getByRole('button', { name: 'Generate assets', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('All favicon and PWA assets generated')
    const actual16 = await page.getByAltText('16 pixel favicon preview', { exact: true }).boundingBox(); expect(actual16?.width).toBe(16); expect(actual16?.height).toBe(16)
    const archive = await download(page, page.getByRole('button', { name: 'Download ZIP', exact: true }))
    const zip = await JSZip.loadAsync(archive.bytes)
    const dimensions: Record<string, number> = { 'favicon-16x16.png': 16, 'favicon-32x32.png': 32, 'apple-touch-icon.png': 180, 'android-chrome-192x192.png': 192, 'android-chrome-512x512.png': 512, 'maskable-icon-192x192.png': 192, 'maskable-icon-512x512.png': 512 }
    for (const [name, size] of Object.entries(dimensions)) {
      const bytes = await zip.file(name)!.async('nodebuffer'); expect([...bytes.subarray(0, 8)]).toEqual([137,80,78,71,13,10,26,10])
      const metadata = await sharp(bytes).metadata(); expect(metadata.width).toBe(size); expect(metadata.height).toBe(size)
      if (name.startsWith('maskable')) {
        const pixels = await rgba(bytes)
        let minAlpha = 255; let furthestLogoPixel = 0; let logoPixels = 0
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const offset = (y * size + x) * 4; minAlpha = Math.min(minAlpha, pixels.data[offset + 3])
          if (pixels.data[offset] < 200 && pixels.data[offset + 1] < 200) { logoPixels++; furthestLogoPixel = Math.max(furthestLogoPixel, Math.hypot(x + .5 - size / 2, y + .5 - size / 2)) }
        }
        expect(minAlpha).toBe(255); expect(logoPixels).toBeGreaterThan(0); expect(furthestLogoPixel).toBeLessThanOrEqual(size * .4 + 1.5)
      }
    }
    const regular = await rgba(await zip.file('android-chrome-512x512.png')!.async('nodebuffer'))
    expect(regular.data[3]).toBe(0)
    const bounds = alphaBounds(regular.data, 512, 512); expect(bounds.width / bounds.height).toBeCloseTo(fixture.ratio, 1)
    expect(Math.abs((bounds.minX + bounds.maxX + 1) / 2 - 256)).toBeLessThanOrEqual(1)
    const ico = await zip.file('favicon.ico')!.async('nodebuffer'); expect([...ico.subarray(0, 6)]).toEqual([0, 0, 1, 0, 2, 0])
    for (let index = 0; index < 2; index++) { const directory = 6 + index * 16; const size = ico[directory]; const length = ico.readUInt32LE(directory + 8); const offset = ico.readUInt32LE(directory + 12); expect(ico.subarray(offset, offset + length).equals(await zip.file(`favicon-${size}x${size}.png`)!.async('nodebuffer'))).toBe(true) }
    const manifest = JSON.parse(await zip.file('site.webmanifest')!.async('string')); expect(manifest.name).toBe('SENSITIVE_APP_Ș & <brand>'); expect(manifest.scope).toBe('/'); expect(manifest.start_url).toBe('/')
    for (const icon of manifest.icons) expect(zip.file(icon.src.slice(1))).not.toBeNull()
    const html = new JSDOM(await zip.file('integration.html')!.async('string')).window.document
    for (const link of html.querySelectorAll('link[href]')) expect(zip.file(link.getAttribute('href')!.slice(1))).not.toBeNull()
    expect(Boolean(zip.file('favicon.svg'))).toBe(fixture.mimeType === 'image/svg+xml')
    if (fixture.mimeType === 'image/svg+xml') { const svgMeta = await sharp(await zip.file('favicon.svg')!.async('nodebuffer')).metadata(); expect(svgMeta.width).toBe(512); expect(svgMeta.height).toBe(512) }
    await page.getByLabel('App name', { exact: true }).fill('Changed after generation')
    await expect(page.getByRole('button', { name: 'Download ZIP', exact: true })).toBeDisabled()
  }
  const events = await page.evaluate(() => (window as unknown as { __testSvgEvents: unknown[] }).__testSvgEvents)
  expect(JSON.stringify(events)).not.toContain('SENSITIVE_APP'); expect(JSON.stringify(events)).not.toContain('portrait.png')
})
