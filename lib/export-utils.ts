import { downloadBlob } from './studio'
import { parseSvg, sanitizeSvgDocument, serializeSvg, svgDimensions } from './svg-engine'

export interface ExportOptions { format: string; width: number; height: number; backgroundColor: string; quality?: number }
export function fitRectangle(sourceWidth: number, sourceHeight: number, width: number, height: number, padding = 0, maskable = false) {
  if (![sourceWidth, sourceHeight, width, height].every(value => Number.isFinite(value) && value > 0) || !Number.isFinite(padding) || padding < 0 || padding >= 0.5) throw new Error('Invalid image dimensions or padding.')
  const availableWidth = width * (1 - 2 * padding); const availableHeight = height * (1 - 2 * padding)
  let scale = Math.min(availableWidth / sourceWidth, availableHeight / sourceHeight)
  // Every corner of the source fits in the central 80% diameter safe circle.
  if (maskable) scale = Math.min(scale, Math.min(width, height) * 0.8 / Math.hypot(sourceWidth, sourceHeight))
  const drawWidth = sourceWidth * scale; const drawHeight = sourceHeight * scale
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight }
}
export function validateExportSize(width: number, height: number) {
  if (![width, height].every(value => Number.isInteger(value) && value >= 1 && value <= 4096) || width * height > 16_777_216) throw new Error('Export dimensions must be whole numbers from 1 to 4096 pixels, up to 16 megapixels.')
}
export function loadLocalImage(source: Blob | string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image(); const url = typeof source === 'string' ? source : URL.createObjectURL(source)
    let completed = false
    const finish = (error?: Error) => {
      if (completed) return
      completed = true; image.onload = null; image.onerror = null
      signal?.removeEventListener('abort', abort)
      if (typeof source !== 'string') URL.revokeObjectURL(url)
      if (error) reject(error); else resolve(image)
    }
    const abort = () => { image.src = ''; finish(new Error('Image processing was cancelled.')) }
    image.onload = () => image.naturalWidth * image.naturalHeight > 40_000_000 ? finish(new Error('Source images are limited to 40 megapixels.')) : finish()
    image.onerror = () => finish(new Error('The image could not be decoded. Use a valid SVG, PNG, JPEG, WebP or GIF.'))
    if (signal?.aborted) { abort(); return }
    signal?.addEventListener('abort', abort, { once: true }); image.src = url
  })
}
export function canvasBlob(canvas: HTMLCanvasElement, type = 'image/png', quality = 1): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) reject(new Error('This browser could not generate the image.'))
    else if (blob.type !== type) reject(new Error(`This browser does not support ${type} export. Choose PNG instead.`))
    else resolve(blob)
  }, type, quality))
}
export async function svgImageBlob(source: string, options: ExportOptions) {
  validateExportSize(options.width, options.height)
  const safe = sanitizeSvgDocument(source).svg
  const dimensions = svgDimensions(safe); const doc = parseSvg(safe)
  doc.documentElement.setAttribute('width', String(dimensions.width)); doc.documentElement.setAttribute('height', String(dimensions.height))
  const image = await loadLocalImage(new Blob([serializeSvg(doc)], { type: 'image/svg+xml' }))
  const canvas = document.createElement('canvas'); canvas.width = options.width; canvas.height = options.height
  const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas is not available in this browser.')
  const format = options.format === 'jpg' ? 'jpeg' : options.format
  if (!['png', 'jpeg', 'webp'].includes(format)) throw new Error('Choose PNG, JPEG or WebP.')
  if (options.backgroundColor !== 'transparent' || format === 'jpeg') {
    if (options.backgroundColor !== 'transparent' && !/^#[a-fA-F0-9]{6}$/.test(options.backgroundColor)) throw new Error('Background must be a six-digit HEX color.')
    context.fillStyle = options.backgroundColor === 'transparent' ? '#ffffff' : options.backgroundColor
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  const fit = fitRectangle(image.naturalWidth, image.naturalHeight, canvas.width, canvas.height)
  context.drawImage(image, fit.x, fit.y, fit.width, fit.height)
  const quality = options.quality ?? 90
  if (!Number.isFinite(quality) || quality < 1 || quality > 100) throw new Error('Quality must be between 1 and 100.')
  return canvasBlob(canvas, `image/${format}`, quality / 100)
}
export async function svgPdfBlob(source: string, options?: { width?: number; height?: number; backgroundColor?: string }) {
  const width = options?.width ?? 1024; const height = options?.height ?? 1024
  const blob = await svgImageBlob(source, { format: 'png', width, height, backgroundColor: options?.backgroundColor || 'transparent', quality: 100 })
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: width > height ? 'landscape' : 'portrait', unit: 'pt', format: [width * .75, height * .75] })
  pdf.addImage(new Uint8Array(await blob.arrayBuffer()), 'PNG', 0, 0, width * .75, height * .75)
  return pdf.output('blob')
}
export async function exportToImage(source: string, options: ExportOptions) {
  const format = options.format === 'jpg' ? 'jpeg' : options.format
  downloadBlob(await svgImageBlob(source, options), `svg-export-${options.width}x${options.height}.${format === 'jpeg' ? 'jpg' : format}`, 'svg-converter', format)
}
export async function exportToPdf(source: string, options?: { width?: number; height?: number; backgroundColor?: string }) { downloadBlob(await svgPdfBlob(source, options), 'svg-export.pdf', 'svg-converter', 'pdf') }
export async function iconSizeZipBlob(source: string, sizes: number[], options: ExportOptions) {
  const { default: JSZip } = await import('jszip'); const zip = new JSZip()
  for (const size of sizes) zip.file(`icon-${size}.png`, await svgImageBlob(source, { ...options, format: 'png', width: size, height: size }))
  return zip.generateAsync({ type: 'blob' })
}
export async function exportIconSet(source: string, sizes: number[], options: ExportOptions) { downloadBlob(await iconSizeZipBlob(source, sizes, options), 'svg-icon-sizes.zip', 'svg-converter', 'zip') }

export const getExportFilename = (format: string, width: number, height: number) => `svg-export-${width}x${height}.${format}`
