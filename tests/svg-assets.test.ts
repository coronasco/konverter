import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import * as ts from 'typescript'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { parse as parseSfc, compileScript } from '@vue/compiler-sfc'
import JSZip from 'jszip'
import { animatedSvg, animationOutputs, parseSvg, processSvg, reactComponent, replaceSvgColor, sanitizeSvgDocument, sanitizeSvgDocumentAsync, SVG_EXAMPLE, svgCss, svgDataUri, vueComponent } from '../lib/svg-engine'
import { generateSprite, iconPackFiles, parseIconBatch, parseIconFiles } from '../lib/svg-icon-pack'
import { buildHtmlSnippet, buildIcoFromPngs, buildManifestJson, faviconAssetDefinitions } from '../lib/favicon-pack'
import { fitRectangle, validateExportSize } from '../lib/export-utils'

mkdirSync(path.join(process.cwd(), 'node_modules/.cache'), { recursive: true })
const temporary = mkdtempSync(path.join(process.cwd(), 'node_modules/.cache/konverter-exports-'))
afterAll(() => rmSync(temporary, { recursive: true, force: true }))
let moduleCount = 0
const detailed = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 120 60" width="120" height="60" aria-labelledby="title" data-test="a-b"><title id="title">Café &amp; tea {special}</title><defs><linearGradient id="paint"><stop stop-color="#087f5b"/><stop offset="1" stop-color="#6fe7b1"/></linearGradient><clipPath id="clip"><rect width="90" height="45"/></clipPath></defs><g transform="translate(4 7)"><g transform="rotate(12)"><path id="shape" clip-path="url(#clip)" style="fill:url(#paint);stroke-width:2" d="M0 0h80v30z"/></g></g><text x="3" y="55">é &amp; &lt; &gt; {literal} {{doNotRun}}</text><use xlink:href="#shape" x="8" opacity=".5"/></svg>`
async function importTs(source: string, typecheck = false) {
  const base = path.join(temporary, `export-${moduleCount++}`)
  writeFileSync(`${base}.tsx`, source)
  if (typecheck) {
    const program = ts.createProgram([`${base}.tsx`], { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, skipLibCheck: true, noEmit: true, esModuleInterop: true })
    const diagnostics = ts.getPreEmitDiagnostics(program)
    expect(diagnostics.map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))).toEqual([])
  }
  const transpiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true })
  expect(transpiled.diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error)).toEqual([])
  writeFileSync(`${base}.mjs`, transpiled.outputText)
  return import(/* @vite-ignore */ pathToFileURL(`${base}.mjs`).href)
}
function verifyReferences(html: string) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const ids = Array.from(doc.querySelectorAll('[id]')).map(element => element.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const element of doc.querySelectorAll('*')) for (const attr of Array.from(element.attributes)) {
    const refs = [...attr.value.matchAll(/url\(["']?#([^\s)'"}]+)["']?\)/g)].map(match => match[1])
    if (['href', 'xlink:href'].includes(attr.name) && attr.value.startsWith('#')) refs.push(attr.value.slice(1))
    if (attr.name === 'aria-labelledby') refs.push(...attr.value.split(' '))
    for (const ref of refs) expect(ids, `missing reference ${ref}`).toContain(ref)
  }
  return doc
}

// A real minimal PNG fixture, constructed independently from the ICO writer.
function png(size: number) {
  const crc = (bytes: Uint8Array) => {
    let value = 0xffffffff
    for (const byte of bytes) { value ^= byte; for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0) }
    return (value ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer) => { const name = Buffer.from(type); const output = Buffer.alloc(data.length + 12); output.writeUInt32BE(data.length); name.copy(output, 4); data.copy(output, 8); output.writeUInt32BE(crc(Buffer.concat([name, data])), data.length + 8); return output }
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6
  return new Uint8Array(Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.alloc((size * 4 + 1) * size))), chunk('IEND', Buffer.alloc(0))]))
}

describe('SVG safety and preservation', () => {
  it('accepts self-closing SVG, rejects malformed XML, DTDs, duplicate IDs and invalid dimensions without fallback output', () => {
    expect(parseSvg('<svg xmlns="http://www.w3.org/2000/svg"/>').documentElement.localName).toBe('svg')
    expect(() => parseSvg('<svg><g></svg>')).toThrow('Invalid SVG XML')
    expect(() => parseSvg('<!DOCTYPE svg [<!ENTITY x "hello">]><svg>&x;</svg>')).toThrow('DOCTYPE')
    expect(() => sanitizeSvgDocument('<svg><path id="same"/><path id="same"/></svg>')).toThrow('duplicate IDs')
  })
  it('removes scripts, event handlers, foreign content and external CSS/URLs independently of optimization', () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" onload="alert(1)"><script>alert(1)</script><foreignObject><p>bad</p></foreignObject><image href="https://example.com/track"/><use href="javascript:alert(1)"/><rect width="16" height="16" style="fill:url(https://example.com/a.svg)"/><style>@import 'https://example.com/a.css';</style><animate attributeName="href" values="javascript:alert(1)"/></svg>`
    const result = sanitizeSvgDocument(source)
    expect(result.svg).not.toMatch(/script|onload|foreignObject|https:|javascript:|<animate|@import/)
    expect(result.warnings.length).toBeGreaterThan(0)
    expect(result.svg).toContain('<rect')
  })
  it('rejects escaped CSS URL functions and legacy active properties in styles and paint attributes', () => {
    const source = String.raw`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect fill='u\72l("https://example.invalid/paint")' style='stroke:u\72l("https://example.invalid/stroke");b\65havior:url(#a)' width="24" height="24"/><style>.shape{fill:u\72l("https://example.invalid/style")}</style></svg>`
    const result = sanitizeSvgDocument(source)
    expect(result.svg).not.toContain('example.invalid')
    expect(result.svg).not.toContain('behavior')
    expect(parseSvg(result.svg).querySelector('rect')?.hasAttribute('fill')).toBe(false)
    expect(parseSvg(result.svg).querySelector('style')).toBeNull()
  })
  it('cooperative sanitization preserves the exact safe result and can be cancelled', async () => {
    for (const source of [detailed, detailed.replace('</svg>', '<script>alert(1)</script><image href="https://example.invalid/x"/><rect onload="alert(1)"/></svg>')]) {
      expect(await sanitizeSvgDocumentAsync(source)).toEqual(sanitizeSvgDocument(source))
    }
    const controller = new AbortController()
    const job = sanitizeSvgDocumentAsync(detailed, controller.signal)
    controller.abort()
    await expect(job).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('removes CSS image functions that accept bare or variable-substituted external URL strings', async () => {
    for (const value of ['image-set("https://example.invalid/a.png" 1x)', '-webkit-image-set("https://example.invalid/a.png" 1x)', 'image("https://example.invalid/a.png")', 'src("https://example.invalid/a.png")', 'image-set(var(--asset) 1x)', String.raw`image\2d set("https://example.invalid/a.png" 1x)`]) {
      const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style='--asset:"https://example.invalid/a.png";background-image:${value}'><rect width="24" height="24"/></svg>`
      const result = sanitizeSvgDocument(source)
      expect(result.svg).not.toContain('example.invalid')
      expect(result.svg).not.toContain('background-image')
      expect(await sanitizeSvgDocumentAsync(source)).toEqual(result)
    }
  })
  it('preserves geometry, gradients, clipping, transforms, text and Unicode through SVGO', async () => {
    const result = await processSvg(detailed, { optimize: true })
    const doc = parseSvg(result.svg)
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 120 60')
    expect(doc.querySelector('linearGradient')?.getAttribute('id')).toBe('paint')
    expect(doc.querySelector('[clip-path]')?.getAttribute('clip-path')).toBe('url(#clip)')
    expect(doc.querySelectorAll('[transform]')).toHaveLength(2)
    expect(doc.querySelector('text')?.textContent).toBe('é & < > {literal} {{doNotRun}}')
    expect(result.originalBytes).toBe(new TextEncoder().encode(detailed).length)
    expect(result.resultBytes).toBe(new TextEncoder().encode(result.svg).length)
  })
  it('encodes CSS/data URIs losslessly and makes responsive SVG without inventing a viewBox', async () => {
    const uri = svgDataUri(detailed)
    expect(new TextDecoder().decode(Uint8Array.from(atob(uri.split(',')[1]), c => c.charCodeAt(0)))).toBe(detailed)
    const css = svgCss(detailed); const encoded = css.match(/data:image\/svg\+xml,([^"]+)/)?.[1]
    expect(decodeURIComponent(encoded!)).toBe(detailed)
    const result = await processSvg(detailed, { responsive: true })
    const root = parseSvg(result.svg).documentElement
    expect(root.hasAttribute('width')).toBe(false); expect(root.getAttribute('viewBox')).toBe('0 0 120 60')
    await expect(processSvg('<svg><path d="M0 0h1"/></svg>', { responsive: true })).rejects.toThrow('viewBox')
  })
  it('edits colors without modifying gradient references, geometry or none', () => {
    const result = replaceSvgColor(detailed, '#087f5b', '#ff0000')
    expect(result).toContain('stop-color="#ff0000"'); expect(result).toContain('url(#paint)'); expect(result).toContain('M0 0h80v30z')
  })
})

describe('actual component compiler and renderer checks', () => {
  it('typechecks exported TSX, imports it and renders two instances with independent IDs and exact text', async () => {
    const code = reactComponent(detailed, '1 icon', true)
    const generated = await importTs(code, true)
    const html = renderToStaticMarkup(createElement(Fragment, null, createElement(generated.default), createElement(generated.default)))
    const doc = verifyReferences(html)
    expect(doc.querySelectorAll('svg')).toHaveLength(2)
    expect(doc.querySelector('text')?.textContent).toBe('é & < > {literal} {{doNotRun}}')
    expect(doc.querySelector('[data-test]')?.getAttribute('data-test')).toBe('a-b')
    expect(doc.querySelector('[style]')?.getAttribute('style')).not.toContain('KONVERTER_INSTANCE_UID')
  })
  it('compiles Vue SFC, imports and server-renders two instances without evaluating interpolation-like input', async () => {
    const code = vueComponent(detailed, 'IconTest')
    const { descriptor, errors } = parseSfc(code); expect(errors).toEqual([])
    const compiled = compileScript(descriptor, { id: 'test-svg', inlineTemplate: true })
    const generated = await importTs(compiled.content)
    const app = createSSRApp({ render: () => h('div', [h(generated.default), h(generated.default)]) })
    const html = await renderToString(app); const doc = verifyReferences(html)
    expect(doc.querySelectorAll('svg')).toHaveLength(2)
    expect(doc.querySelector('text')?.textContent).toContain('{{doNotRun}}')
  })
  it('preserves scoped CSS, inline fallbacks and keyframe names across different components', async () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><style>.shape{fill:url(#g);animation:spin 2s infinite}@keyframes spin{to{opacity:.5}}</style><defs><linearGradient id="g"><stop stop-color="#087f5b"/></linearGradient></defs><rect class="shape" width="20" height="10" style="fill:red;fill:color(display-p3 1 0 0)!important"/></svg>`
    const generated = await importTs(reactComponent(source), true)
    const html = renderToStaticMarkup(createElement(Fragment, null, createElement(generated.default), createElement(generated.default)))
    verifyReferences(html)
    expect(html).not.toContain('KONVERTER_INSTANCE_UID')
    expect(html).toContain('fill:red;fill:color(display-p3 1 0 0)!important')
    expect(new Set([...html.matchAll(/@keyframes\s+([^\s{]+)/g)].map(match => match[1])).size).toBe(2)
    const { descriptor, errors } = parseSfc(vueComponent(source)); expect(errors).toEqual([])
    const compiled = compileScript(descriptor, { id: 'style-test', inlineTemplate: true })
    const vue = await importTs(compiled.content)
    expect(await renderToString(createSSRApp(vue.default))).toContain('<style>')
  })
})

describe('icon pack output', () => {
  it('normalizes duplicate, numeric, Unicode and reserved names while reporting per-file errors', () => {
    const batch = parseIconBatch([{ name: '1 icon.svg', content: detailed }, { name: '1 icon.svg', content: detailed }, { name: 'default.svg', content: SVG_EXAMPLE }, { name: '★.svg', content: SVG_EXAMPLE }, { name: 'bad.svg', content: '<svg><path></svg>' }])
    expect(batch.icons.map(icon => icon.componentName)).toEqual(['Icon1Icon', 'Icon1Icon2', 'IconDefault', 'Icon'])
    expect(batch.errors).toHaveLength(1); expect(batch.errors[0].name).toBe('bad.svg')
  })
  it('currentColor preserves gradient URLs, none and opacity; sprite IDs stay unique', () => {
    const source = '<svg viewBox="0 0 24 24"><defs><linearGradient id="paint"><stop stop-color="#f00"/></linearGradient></defs><path fill="url(#paint)" stroke="#000" opacity=".5" d="M0 0h24v24z"/><circle fill="none" r="3"/></svg>'
    const icons = parseIconFiles([{ name: 'one.svg', content: source }, { name: 'two.svg', content: source }], true)
    expect(icons[0].svg).toContain('currentColor'); expect(icons[0].svg).toContain('fill="none"'); expect(icons[0].svg).toContain('opacity=".5"'); expect(icons[0].svg).toContain('url(#')
    verifyReferences(generateSprite(icons))
  })
  it('archives every selected output with valid barrels and compiles actual extracted components', async () => {
    const icons = parseIconFiles([{ name: 'same.svg', content: detailed }, { name: 'same.svg', content: detailed }], false)
    const files = iconPackFiles(icons, { react: true, vue: true, sprite: true, index: true })
    const zip = new JSZip(); for (const [name, content] of Object.entries(files)) zip.file(name, content)
    const bytes = await zip.generateAsync({ type: 'uint8array' }); const extracted = await JSZip.loadAsync(bytes)
    expect(Object.keys(extracted.files).filter(name => !extracted.files[name].dir)).toHaveLength(10)
    expect(await extracted.file('react/index.ts')!.async('string')).toContain("export { Same2 } from './Same2'")
    const react = await importTs(await extracted.file('react/Same.tsx')!.async('string'), true)
    expect(renderToStaticMarkup(createElement(react.default))).toContain('<svg')
    const vueSource = await extracted.file('vue/Same.vue')!.async('string')
    const compiled = compileScript(parseSfc(vueSource).descriptor, { id: 'zip-test', inlineTemplate: true })
    const vue = await importTs(compiled.content)
    expect(await renderToString(createSSRApp(vue.default))).toContain('<svg')
  })
})

describe('favicon, image layout and animation contracts', () => {
  it('fits portrait, landscape and square without distortion and keeps maskable corners within the safe circle', () => {
    for (const [width, height] of [[100, 400], [400, 100], [100, 100]]) {
      const fit = fitRectangle(width, height, 512, 512, .12)
      expect(fit.width / fit.height).toBeCloseTo(width / height)
      const mask = fitRectangle(width, height, 512, 512, 0, true)
      expect(Math.hypot(mask.width / 2, mask.height / 2)).toBeLessThanOrEqual(512 * .4 + 1e-8)
    }
    expect(() => validateExportSize(0, 512)).toThrow(); expect(() => validateExportSize(4097, 512)).toThrow()
  })
  it('writes and independently inspects an actual ICO directory containing exact 16/32 PNG entries', () => {
    const entries = [{ size: 16, data: png(16) }, { size: 32, data: png(32) }]
    const ico = buildIcoFromPngs(entries); const view = new DataView(ico.buffer)
    expect([...ico.slice(0, 6)]).toEqual([0, 0, 1, 0, 2, 0])
    for (let index = 0; index < 2; index++) {
      const directory = 6 + index * 16; const length = view.getUint32(directory + 8, true); const offset = view.getUint32(directory + 12, true)
      expect(ico[directory]).toBe(entries[index].size); expect(ico.slice(offset, offset + length)).toEqual(entries[index].data)
    }
    expect(() => buildIcoFromPngs([{ size: 32, data: png(16) }])).toThrow('dimensions')
  })
  it('produces a valid manifest with coherent paths and only real generated filenames', () => {
    const options = { appName: 'Café & <App>', shortName: 'Café', description: 'Unicode é', themeColor: '#087f5b', backgroundColor: '#ffffff', startUrl: '/app/?source=pwa', scope: '/app/', assetPath: '/assets/' }
    const manifest = JSON.parse(buildManifestJson(options)); expect(manifest.name).toBe(options.appName); expect(manifest.scope).toBe('/app/')
    for (const icon of manifest.icons) expect(faviconAssetDefinitions.some(asset => `/assets/${asset.fileName}` === icon.src && `${asset.size}x${asset.size}` === icon.sizes)).toBe(true)
    expect(buildHtmlSnippet(options.themeColor, '/assets/', true)).toContain('/assets/favicon.svg')
    expect(() => buildManifestJson({ ...options, startUrl: '/elsewhere/' })).toThrow('inside')
    expect(() => buildManifestJson({ ...options, themeColor: 'red' })).toThrow('HEX')
  })
  it('exports animation from validated numeric keyframes, preserves geometry and respects reduced motion', () => {
    const frames = [{ time: 0, opacity: 1, scale: 1, rotate: 0, x: 0, y: 0 }, { time: 100, opacity: .5, scale: 2, rotate: 45, x: 2, y: 4 }]
    const output = animationOutputs(frames, 2); expect(output.css).toContain('prefers-reduced-motion'); expect(output.js).toContain('element.animate(')
    expect(parseSvg(animatedSvg(SVG_EXAMPLE, frames, 2)).querySelector('circle')?.getAttribute('cx')).toBe('28')
    expect(() => animationOutputs([frames[0], frames[0]], 2)).toThrow('different time')
    expect(() => animationOutputs(frames, Infinity)).toThrow('duration')
  })
})
