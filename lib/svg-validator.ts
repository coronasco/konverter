import { logger } from './logger'

export interface SVGValidationResult {
  isValid: boolean
  error?: string
  warnings?: string[]
  info?: {
    hasViewBox: boolean
    dimensions: { width?: number; height?: number }
    elementCount: number
    fileSize: number
    hasScripts: boolean
    hasExternalReferences: boolean
    colorCount: number
    pathCount: number
  }
}

export interface SVGSanitizeOptions {
  removeScripts: boolean
  removeEventHandlers: boolean
  removeExternalReferences: boolean
  removeComments: boolean
  removeMetadata: boolean
  maxFileSize?: number // în bytes
  allowedElements?: string[]
}

/**
 * Validează și analizează un fișier SVG
 */
export function validateSvg(svgString: string, strict = false): SVGValidationResult {
  const warnings: string[] = []
  
  try {
    // Verificări de bază
    if (!svgString || typeof svgString !== 'string') {
      return { isValid: false, error: 'SVG input is empty or invalid' }
    }

    const trimmedSvg = svgString.trim()
    if (!trimmedSvg) {
      return { isValid: false, error: 'SVG input is empty' }
    }

    // Verifică dimensiunea fișierului
    const fileSize = new Blob([svgString]).size
    if (fileSize > 5 * 1024 * 1024) { // 5MB limit
      return { isValid: false, error: 'SVG file is too large (max 5MB allowed)' }
    }

    // Verifică dacă conține tag-ul SVG
    if (!trimmedSvg.includes('<svg')) {
      return { isValid: false, error: 'Input does not contain SVG element' }
    }

    // Verifică dacă are tag-ul de închidere
    if (!trimmedSvg.includes('</svg>') && !/<svg\b[^>]*\/>/.test(trimmedSvg)) {
      return { isValid: false, error: 'SVG is missing closing tag' }
    }

    // Verifică structura XML de bază
    if (!isWellFormedXML(trimmedSvg)) {
      return { isValid: false, error: 'SVG is not well-formed XML' }
    }

    // Parse SVG pentru analiză detaliată
    const parser = new DOMParser()
    const doc = parser.parseFromString(trimmedSvg, 'image/svg+xml')
    
    // Verifică pentru erori de parsing
    const parseError = doc.querySelector('parsererror')
    if (parseError) {
      return { isValid: false, error: 'SVG parsing error: Invalid XML structure' }
    }

    const svgElement = doc.documentElement
    if (svgElement.localName !== 'svg' || (svgElement.namespaceURI && svgElement.namespaceURI !== 'http://www.w3.org/2000/svg')) {
      return { isValid: false, error: 'No SVG element found' }
    }

    // Analizează atributele SVG
    const hasViewBox = svgElement.hasAttribute('viewBox')
    const width = svgElement.getAttribute('width')
    const height = svgElement.getAttribute('height')
    
    if (!hasViewBox && !width && !height) {
      if (strict) {
        return { isValid: false, error: 'SVG must have viewBox, width, or height attributes' }
      } else {
        warnings.push('SVG should have viewBox, width, or height attributes for proper scaling')
      }
    }

    // Verifică pentru conținut periculos
    const hasScripts = trimmedSvg.includes('<script') || /on\w+\s*=/.test(trimmedSvg)
    if (hasScripts) {
      if (strict) {
        return { isValid: false, error: 'SVG contains potentially dangerous scripts or event handlers' }
      } else {
        warnings.push('SVG contains scripts or event handlers that will be removed')
      }
    }

    // Verifică pentru referințe externe
    const hasExternalReferences = /href\s*=\s*["']https?:\/\//.test(trimmedSvg) || 
                                  /src\s*=\s*["']https?:\/\//.test(trimmedSvg)
    if (hasExternalReferences) {
      warnings.push('SVG contains external references that may not load properly')
    }

    // Analizează elementele SVG
    const allElements = doc.querySelectorAll('*')
    const elementCount = allElements.length
    
    // Verifică pentru elemente nevalide
    const invalidElements = Array.from(allElements).filter(el => 
      !isValidSVGElement(el.tagName.toLowerCase())
    )
    
    if (invalidElements.length > 0 && strict) {
      return { 
        isValid: false, 
        error: `Invalid SVG elements found: ${invalidElements.map(el => el.tagName).join(', ')}` 
      }
    }

    // Verifică dacă conține elemente vizibile
    const visualElements = doc.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, text, image, use, g')
    if (visualElements.length === 0) {
      warnings.push('SVG appears to be empty (no visible elements found)')
    }

    // Analizează culorile
    const colors = extractColors(trimmedSvg)
    const colorCount = colors.size

    // Analizează path-urile
    const paths = doc.querySelectorAll('path')
    const pathCount = paths.length

    // Verifică pentru path-uri invalide
    const invalidPaths = Array.from(paths).filter(path => {
      const d = path.getAttribute('d')
      return d && !isValidPathData(d)
    })

    if (invalidPaths.length > 0) {
      warnings.push(`${invalidPaths.length} path(s) have invalid data attributes`)
    }

    // Dimensiuni
    const dimensions: { width?: number; height?: number } = {}
    if (width) dimensions.width = parseFloat(width)
    if (height) dimensions.height = parseFloat(height)

    logger.debug('SVG validation completed', {
      fileSize,
      elementCount,
      colorCount,
      pathCount,
      hasWarnings: warnings.length > 0
    }, 'SVG_VALIDATOR')

    return {
      isValid: true,
      warnings: warnings.length > 0 ? warnings : undefined,
      info: {
        hasViewBox,
        dimensions,
        elementCount,
        fileSize,
        hasScripts,
        hasExternalReferences,
        colorCount,
        pathCount
      }
    }

  } catch (error) {
    logger.error('SVG validation failed', error, 'SVG_VALIDATOR')
    return { 
      isValid: false, 
      error: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }
  }
}

/**
 * Curăță și sanitizează un SVG
 */
export function sanitizeSvg(svgString: string, options: SVGSanitizeOptions = {
  removeScripts: true,
  removeEventHandlers: true,
  removeExternalReferences: false,
  removeComments: true,
  removeMetadata: true
}): string {
  const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml')
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') {
    throw new Error('Invalid SVG document.')
  }
  const svg = doc.documentElement
  const blockedElements = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed'])
  const unsafeUrl = (value: string) => {
    const normalized = value.replace(/[\u0000-\u0020]/g, '')
    if (normalized.startsWith('#')) return false
    if (/^data:image\/(png|jpeg|gif|webp);base64,/i.test(normalized)) return false
    return options.removeExternalReferences || !/^https?:/i.test(normalized)
  }
  const hasUnsafeCssUrl = (value: string) => Array.from(value.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)).some(match => unsafeUrl(match[2]))
  for (const element of Array.from(svg.querySelectorAll('*'))) {
    const name = element.localName.toLowerCase()
    if (blockedElements.has(name) || (element.namespaceURI && element.namespaceURI !== 'http://www.w3.org/2000/svg') ||
      (options.allowedElements && !options.allowedElements.map(name => name.toLowerCase()).includes(name)) ||
      (options.removeMetadata && name === 'metadata')) {
      element.remove()
    }
  }
  for (const element of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.localName.toLowerCase()
      const value = attribute.value
      if ((options.removeEventHandlers && name.startsWith('on')) ||
        (name === 'href' && unsafeUrl(value)) || name === 'src' ||
        (name === 'attributename' && /href|src|^on/i.test(value)) ||
        (name === 'style' && /@import|expression\s*\(|javascript:/i.test(value)) ||
        (options.removeExternalReferences && hasUnsafeCssUrl(value))) {
        element.removeAttributeNode(attribute)
      }
    }
    // Do not allow CSS to fetch remote resources in the preview or exported SVG.
    if (element.localName === 'style' && (/@import|expression\s*\(|javascript:/i.test(element.textContent ?? '') || hasUnsafeCssUrl(element.textContent ?? ''))) element.remove()
  }
  if (options.removeComments) {
    const walker = doc.createTreeWalker(svg, NodeFilter.SHOW_COMMENT)
    const comments: Node[] = []
    while (walker.nextNode()) comments.push(walker.currentNode)
    comments.forEach(comment => comment.parentNode?.removeChild(comment))
  }
  // Preserve title/desc, IDs, namespaces, and local references used by accessible artwork.
  if (!svg.hasAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const sanitized = new XMLSerializer().serializeToString(svg)
  if (options.maxFileSize && new Blob([sanitized]).size > options.maxFileSize) {
    throw new Error(`Sanitized SVG exceeds maximum size limit (${options.maxFileSize} bytes)`)
  }
  return sanitized
}

/**
 * Verifică dacă XML-ul este well-formed
 */
function isWellFormedXML(xmlString: string): boolean {
  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(xmlString, 'application/xml')
    return !doc.querySelector('parsererror')
  } catch {
    return false
  }
}

/**
 * Verifică dacă un element este valid în SVG
 */
function isValidSVGElement(tagName: string): boolean {
  const validElements = [
    'svg', 'g', 'defs', 'desc', 'metadata', 'title',
    'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'text', 'tspan', 'tref', 'textPath',
    'marker', 'pattern', 'clipPath', 'mask',
    'image', 'switch', 'foreignObject',
    'use', 'symbol',
    'linearGradient', 'radialGradient', 'stop',
    'animate', 'animateColor', 'animateMotion', 'animateTransform', 'set',
    'filter', 'feBlend', 'feColorMatrix', 'feComponentTransfer', 'feComposite',
    'feConvolveMatrix', 'feDiffuseLighting', 'feDisplacementMap', 'feDistantLight',
    'feDropShadow', 'feFlood', 'feFuncA', 'feFuncB', 'feFuncG', 'feFuncR',
    'feGaussianBlur', 'feImage', 'feMerge', 'feMergeNode', 'feMorphology',
    'feOffset', 'fePointLight', 'feSpecularLighting', 'feSpotLight', 'feTile',
    'feTurbulence', 'style'
  ]
  
  return validElements.some(element => element.toLowerCase() === tagName)
}

/**
 * Extrage culorile din SVG
 */
function extractColors(svgString: string): Set<string> {
  const colors = new Set<string>()
  
  // Regex pentru culori hex, rgb, hsl, named colors
  const colorRegex = /(#[0-9a-fA-F]{3,8}|rgb\([^)]+\)|hsl\([^)]+\)|rgba\([^)]+\)|hsla\([^)]+\)|\b(?:red|blue|green|yellow|black|white|gray|grey|orange|purple|pink|brown|cyan|magenta|lime|navy|teal|olive|maroon|silver|gold|violet|indigo|turquoise|coral|salmon|khaki|plum|orchid|tan|azure|beige|bisque|chocolate|crimson|fuchsia|lavender|linen|moccasin|peachpuff|seashell|thistle|tomato|wheat|aliceblue|antiquewhite|aqua|aquamarine|blanchedalmond|blueviolet|burlywood|cadetblue|chartreuse|cornflowerblue|cornsilk|darkblue|darkcyan|darkgoldenrod|darkgray|darkgrey|darkgreen|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|gainsboro|ghostwhite|goldenrod|greenyellow|honeydew|hotpink|indianred|ivory|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgrey|lightgreen|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|limegreen|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|navajowhite|oldlace|olivedrab|orangered|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|powderblue|rosybrown|royalblue|saddlebrown|sandybrown|seagreen|sienna|skyblue|slateblue|slategray|slategrey|springgreen|steelblue|yellowgreen)\b)/gi
  
  const matches = svgString.match(colorRegex)
  if (matches) {
    matches.forEach(color => colors.add(color.toLowerCase()))
  }
  
  return colors
}

/**
 * Verifică dacă datele path-ului sunt valide
 */
function isValidPathData(pathData: string): boolean {
  // Verificare simplă pentru comenzile path valide
  const validCommands = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\s,.-]+$/
  return validCommands.test(pathData.trim())
}
