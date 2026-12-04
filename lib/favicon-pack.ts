import { canvasBlob, fitRectangle, loadLocalImage } from './export-utils'
import { parseSvg, sanitizeSvgDocument, serializeSvg, svgDimensions } from './svg-engine'

export interface FaviconAssetDefinition { fileName: string; size: number; purpose?: 'any' | 'maskable' }
export const faviconAssetDefinitions: FaviconAssetDefinition[] = [
  { fileName: 'favicon-16x16.png', size: 16 }, { fileName: 'favicon-32x32.png', size: 32 },
  { fileName: 'apple-touch-icon.png', size: 180 }, { fileName: 'android-chrome-192x192.png', size: 192, purpose: 'any' },
  { fileName: 'android-chrome-512x512.png', size: 512, purpose: 'any' },
  { fileName: 'maskable-icon-192x192.png', size: 192, purpose: 'maskable' }, { fileName: 'maskable-icon-512x512.png', size: 512, purpose: 'maskable' },
]
export interface FaviconManifestOptions { appName: string; shortName: string; description: string; themeColor: string; backgroundColor: string; startUrl?: string; scope?: string; assetPath?: string }
export interface FaviconRenderOptions extends FaviconManifestOptions { transparent: boolean; paddingPercent: number; maskablePaddingPercent: number }
export interface GeneratedFaviconAsset extends FaviconAssetDefinition { blob: Blob; dataUrl: string }
export interface FaviconPack { assets: GeneratedFaviconAsset[]; ico: Blob; svg?: string; manifest: string; html: string; options: FaviconRenderOptions }
const hex = (value: string) => /^#[a-fA-F0-9]{6}$/.test(value)
export function validateManifestOptions(options: FaviconManifestOptions) {
  if (!options.appName.trim() || options.appName.length > 80) throw new Error('App name must contain 1–80 characters.')
  if (!options.shortName.trim() || options.shortName.length > 24) throw new Error('Short name must contain 1–24 characters.')
  if (!hex(options.themeColor) || !hex(options.backgroundColor)) throw new Error('Theme and background colors must be six-digit HEX colors.')
  const startUrl = options.startUrl || '/'; const scope = options.scope || '/'; const assetPath = options.assetPath || '/'
  for (const path of [startUrl, scope, assetPath]) if (!path.startsWith('/') || path.startsWith('//') || /[\\\u0000-\u0020]/.test(path)) throw new Error('Use an absolute site path such as / or /app/, without a hostname or spaces.')
  if (/[?#]/.test(scope) || /[?#]/.test(assetPath) || !scope.endsWith('/') || !assetPath.endsWith('/')) throw new Error('Scope and asset directory must end with / and cannot contain a query or fragment.')
  if (!new URL(startUrl, 'https://example.com').pathname.startsWith(scope)) throw new Error('The start URL must be inside the app scope.')
  return { startUrl, scope, assetPath }
}
export function buildManifestJson(options: FaviconManifestOptions) {
  const { startUrl, scope, assetPath } = validateManifestOptions(options)
  return JSON.stringify({ name: options.appName.trim(), short_name: options.shortName.trim(), description: options.description, start_url: startUrl, scope, display: 'standalone', background_color: options.backgroundColor, theme_color: options.themeColor,
    icons: faviconAssetDefinitions.filter(asset => asset.size >= 192).map(asset => ({ src: `${assetPath}${asset.fileName}`, sizes: `${asset.size}x${asset.size}`, type: 'image/png', purpose: asset.purpose || 'any' })),
  }, null, 2)
}
export function buildHtmlSnippet(themeColor: string, assetPath = '/', includeSvg = false) {
  if (!hex(themeColor)) throw new Error('Theme color must be a six-digit HEX color.')
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const path = escape(assetPath)
  return [
    `<link rel="icon" href="${path}favicon.ico" sizes="16x16 32x32" />`,
    ...(includeSvg ? [`<link rel="icon" type="image/svg+xml" href="${path}favicon.svg" />`] : []),
    `<link rel="icon" type="image/png" sizes="32x32" href="${path}favicon-32x32.png" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${path}favicon-16x16.png" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${path}apple-touch-icon.png" />`,
    `<link rel="manifest" href="${path}site.webmanifest" />`, `<meta name="theme-color" content="${themeColor}" />`,
  ].join('\n')
}
export const guessAppName = (fileName: string) => fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, char => char.toUpperCase()).slice(0, 80)
export function buildIcoFromPngs(entries: Array<{ size: number; data: Uint8Array }>) {
  if (!entries.length || entries.length > 255) throw new Error('An ICO needs 1–255 PNG images.')
  const sizes = new Set<number>()
  for (const { size, data } of entries) {
    if (!Number.isInteger(size) || size < 1 || size > 256 || sizes.has(size)) throw new Error('ICO sizes must be unique whole numbers from 1 to 256.')
    sizes.add(size)
    if (data.length < 33 || [137, 80, 78, 71, 13, 10, 26, 10].some((byte, index) => data[index] !== byte)) throw new Error('An ICO entry is not a PNG image.')
    const pngView = new DataView(data.buffer, data.byteOffset, data.byteLength)
    if (pngView.getUint32(16) !== size || pngView.getUint32(20) !== size) throw new Error('PNG dimensions do not match the declared ICO size.')
  }
  let offset = 6 + 16 * entries.length
  const output = new Uint8Array(offset + entries.reduce((sum, entry) => sum + entry.data.length, 0)); const view = new DataView(output.buffer)
  view.setUint16(2, 1, true); view.setUint16(4, entries.length, true)
  entries.forEach((entry, index) => {
    const directory = 6 + index * 16; const dimension = entry.size === 256 ? 0 : entry.size
    view.setUint8(directory, dimension); view.setUint8(directory + 1, dimension); view.setUint16(directory + 4, 1, true); view.setUint16(directory + 6, 32, true)
    view.setUint32(directory + 8, entry.data.length, true); view.setUint32(directory + 12, offset, true)
    output.set(entry.data, offset); offset += entry.data.length
  })
  return output
}
export async function generateFaviconPack(source: Blob, options: FaviconRenderOptions, progress?: (done: number, total: number) => void, signal?: AbortSignal): Promise<FaviconPack> {
  validateManifestOptions(options)
  if (source.size > 10 * 1024 * 1024) throw new Error('Source files are limited to 10 MB.')
  for (const padding of [options.paddingPercent, options.maskablePaddingPercent]) if (!Number.isFinite(padding) || padding < 0 || padding > 40) throw new Error('Padding must be between 0 and 40%.')
  let svg: string | undefined; let sourceBlob = source
  if (source.type.includes('svg')) {
    svg = sanitizeSvgDocument(await source.text()).svg
    const dims = svgDimensions(svg); const doc = parseSvg(svg); doc.documentElement.setAttribute('width', String(dims.width)); doc.documentElement.setAttribute('height', String(dims.height))
    sourceBlob = new Blob([serializeSvg(doc)], { type: 'image/svg+xml' })
  }
  const image = await loadLocalImage(sourceBlob, signal); const assets: GeneratedFaviconAsset[] = []
  for (const definition of faviconAssetDefinitions) {
    if (signal?.aborted) throw new Error('Generation was cancelled.')
    const canvas = document.createElement('canvas'); canvas.width = definition.size; canvas.height = definition.size
    const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas is not available in this browser.')
    const maskable = definition.purpose === 'maskable'
    if (!options.transparent || maskable) { context.fillStyle = options.backgroundColor; context.fillRect(0, 0, definition.size, definition.size) }
    const fit = fitRectangle(image.naturalWidth, image.naturalHeight, definition.size, definition.size, (maskable ? options.maskablePaddingPercent : options.paddingPercent) / 100, maskable)
    context.drawImage(image, fit.x, fit.y, fit.width, fit.height)
    assets.push({ ...definition, blob: await canvasBlob(canvas), dataUrl: canvas.toDataURL('image/png') })
    progress?.(assets.length, faviconAssetDefinitions.length)
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  const icoData = buildIcoFromPngs(await Promise.all(assets.filter(asset => asset.size <= 32).map(async asset => ({ size: asset.size, data: new Uint8Array(await asset.blob.arrayBuffer()) }))))
  if (svg) {
    const sourceDoc = parseSvg(svg); const original = sourceDoc.documentElement
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"/>', 'image/svg+xml')
    if (!options.transparent) { const rect = doc.createElementNS('http://www.w3.org/2000/svg', 'rect'); rect.setAttribute('width', '512'); rect.setAttribute('height', '512'); rect.setAttribute('fill', options.backgroundColor); doc.documentElement.appendChild(rect) }
    const nested = doc.importNode(original, true); const fit = fitRectangle(image.naturalWidth, image.naturalHeight, 512, 512, options.paddingPercent / 100)
    nested.setAttribute('x', String(fit.x)); nested.setAttribute('y', String(fit.y)); nested.setAttribute('width', String(fit.width)); nested.setAttribute('height', String(fit.height)); nested.setAttribute('viewBox', svgDimensions(svg).viewBox)
    doc.documentElement.appendChild(nested); svg = serializeSvg(doc)
  }
  return { assets, ico: new Blob([icoData], { type: 'image/x-icon' }), svg, manifest: buildManifestJson(options), html: buildHtmlSnippet(options.themeColor, options.assetPath || '/', Boolean(svg)), options: { ...options } }
}
export async function faviconZip(pack: FaviconPack) {
  const { default: JSZip } = await import('jszip'); const zip = new JSZip()
  for (const asset of pack.assets) zip.file(asset.fileName, asset.blob)
  zip.file('favicon.ico', pack.ico); if (pack.svg) zip.file('favicon.svg', pack.svg)
  zip.file('site.webmanifest', pack.manifest); zip.file('integration.html', pack.html)
  zip.file('README.md', `# Favicon and PWA assets\n\nCopy the image files and site.webmanifest into your website's public directory at ${pack.options.assetPath || '/'}. Paste the tags in integration.html into the document head. Serve the manifest as application/manifest+json.\n\nThe ICO contains real 16px and 32px PNG entries. Maskable images have an opaque background and place the entire logo within the central 80% safe circle. SVG is included only for an SVG source. Raster animations use the first decoded frame.\n\nIcons and a manifest do not by themselves guarantee installation: your site must meet the browser's installability criteria and use HTTPS.\n`)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
