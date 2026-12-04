import { parseSvg, sanitizeSvgDocument, svgColors, svgDimensions } from './svg-engine'
export interface SVGValidationResult {
  isValid: boolean; error?: string; warnings?: string[]
  info?: { hasViewBox: boolean; dimensions: { width?: number; height?: number }; elementCount: number; fileSize: number; hasScripts: boolean; hasExternalReferences: boolean; colorCount: number; pathCount: number }
}
export interface SVGSanitizeOptions { removeScripts?: boolean; removeEventHandlers?: boolean; removeExternalReferences?: boolean; removeComments?: boolean; removeMetadata?: boolean; maxFileSize?: number; allowedElements?: string[] }
export function validateSvg(source: string, strict = false): SVGValidationResult {
  try {
    const doc = parseSvg(source); const clean = sanitizeSvgDocument(source)
    if (strict && clean.warnings.length) return { isValid: false, error: 'SVG contains unsupported or active content. Clean it before continuing.', warnings: clean.warnings }
    let dimensions = {}; try { dimensions = svgDimensions(clean.svg) } catch { /* Missing dimensions do not make XML invalid. */ }
    return { isValid: true, warnings: clean.warnings, info: { hasViewBox: doc.documentElement.hasAttribute('viewBox'), dimensions, elementCount: clean.elementCount, fileSize: new TextEncoder().encode(source).length, hasScripts: /<script|\son\w+=/i.test(source), hasExternalReferences: /(?:href|url)[^>]*https?:/i.test(source), colorCount: svgColors(clean.svg).length, pathCount: doc.querySelectorAll('path').length } }
  } catch (error) { return { isValid: false, error: error instanceof Error ? error.message : 'Invalid SVG.' } }
}
// Unsafe content is always removed, regardless of legacy flags.
export function sanitizeSvg(source: string, options?: Partial<SVGSanitizeOptions>) {
  if (options?.maxFileSize && new TextEncoder().encode(source).length > options.maxFileSize) throw new Error('SVG exceeds the requested file-size limit.')
  return sanitizeSvgDocument(source).svg
}
