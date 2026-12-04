import DOMPurify from 'dompurify'
import { generate, ident, parse, walk, type CssNode } from 'css-tree'

export const SVG_LIMIT = 5 * 1024 * 1024
export const SVG_EXAMPLE = '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">\n  <circle cx="28" cy="32" r="22" fill="#087F5B"/>\n  <path d="M44 16 L60 32 L44 48 L32 32 Z" fill="#087F5B"/>\n</svg>'
const NS = 'http://www.w3.org/2000/svg'
const allowedTags = new Set('svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath title desc clipPath mask linearGradient radialGradient stop pattern image marker filter feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence style'.split(' ').map(value => value.toLowerCase()))
const reservedNames = new Set(['Await', 'Break', 'Case', 'Catch', 'Class', 'Const', 'Continue', 'Debugger', 'Default', 'Delete', 'Do', 'Else', 'Enum', 'Export', 'Extends', 'False', 'Finally', 'For', 'Function', 'If', 'Import', 'In', 'Instanceof', 'Interface', 'Let', 'New', 'Null', 'Package', 'Private', 'Protected', 'Public', 'Return', 'Static', 'Super', 'Switch', 'This', 'Throw', 'True', 'Try', 'Typeof', 'Var', 'Void', 'While', 'With', 'Yield', 'React', 'Vue', 'SvgProps', 'SVGProps'])

export function componentName(value: string) {
  const seed = value.replace(/\.[^.]+$/, '').split(/[^a-zA-Z0-9]+/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join('') || 'Icon'
  return (/^[0-9]/.test(seed) || reservedNames.has(seed) ? `Icon${seed}` : seed)
}

export function parseSvg(source: string): Document {
  if (!source.trim()) throw new Error('Paste SVG code or choose an SVG file first.')
  if (new TextEncoder().encode(source).length > SVG_LIMIT) throw new Error('SVG files are limited to 5 MB.')
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('DOCTYPE and entity declarations are not supported. Remove the declaration and try again.')
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw new Error('Invalid SVG XML. Check the root <svg> element, closing tags and quoted attributes.')
  if (doc.documentElement.namespaceURI && doc.documentElement.namespaceURI !== NS) throw new Error('The SVG root has an unsupported XML namespace.')
  const elements = doc.querySelectorAll('*')
  if (elements.length > 20000) throw new Error('This SVG is too complex. Use fewer than 20,000 elements.')
  for (const element of elements) {
    let depth = 0
    for (let parent = element.parentElement; parent; parent = parent.parentElement) if (++depth > 128) throw new Error('SVG nesting exceeds the supported depth of 128.')
  }
  return doc
}

export function serializeSvg(doc: Document | Element) {
  const root = doc instanceof Document ? doc.documentElement : doc
  if (root.localName === 'svg' && !root.getAttribute('xmlns')) root.setAttribute('xmlns', NS)
  return new XMLSerializer().serializeToString(root)
}

function safeReference(value: string, image = false) {
  const compact = value.trim()
  return /^#[^\s]+$/.test(compact) || (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(compact))
}

function sanitizeCss(source: string, declarations: boolean): string {
  try {
    const ast = parse(source, { context: declarations ? 'declarationList' : 'stylesheet', positions: false })
    let unsafe = false
    walk(ast, node => {
      if (node.type === 'Raw') unsafe = true
      if (node.type === 'Url' && !safeReference(node.value)) unsafe = true
      // CSS escape sequences are decoded by browsers even when the parser
      // represents the spelling as a generic function or property identifier.
      // Image functions may accept bare strings (or variable-substituted strings)
      // as network URLs without producing a Url node in the CSS syntax tree.
      if (node.type === 'Function' && /^(expression|url|src|image|image-set|-webkit-image-set|cross-fade|-webkit-cross-fade)$/i.test(ident.decode(node.name))) unsafe = true
      if (node.type === 'Declaration' && /^(behavior|-moz-binding)$/i.test(ident.decode(node.property))) unsafe = true
      if (node.type === 'Atrule' && !['media', 'supports', 'keyframes', '-webkit-keyframes'].includes(node.name.toLowerCase())) unsafe = true
    })
    return unsafe ? '' : generate(ast)
  } catch { return '' }
}

export interface SafeSvg { svg: string; warnings: string[]; elementCount: number }
const purifierOptions = { USE_PROFILES: { svg: true, svgFilters: true }, ADD_TAGS: ['style'], ADD_ATTR: ['xml:space', 'xmlns:xlink', 'data-konverter-root'], SANITIZE_DOM: false, RETURN_TRUSTED_TYPE: false as const }
function sanitizeElement(element: Element, warnings: Set<string>, seenIds: Set<string>) {
  if (!allowedTags.has(element.localName.toLowerCase()) || (element.namespaceURI && element.namespaceURI !== NS)) {
    element.remove(); warnings.add('Unsupported or active elements were removed.'); return
  }
  for (const attr of Array.from(element.attributes)) {
    const lower = attr.name.toLowerCase()
    if (/^on/i.test(attr.localName) || ['xml:base', 'src', 'srcset'].includes(lower) || lower.startsWith('v-') || lower.startsWith(':') || lower.startsWith('@')) {
      element.removeAttributeNode(attr); warnings.add('Event handlers and active attributes were removed.'); continue
    }
    if (lower === 'href' || lower === 'xlink:href') {
      if (!safeReference(attr.value, ['image', 'feimage'].includes(element.localName.toLowerCase()))) {
        element.removeAttributeNode(attr); warnings.add('External and unsafe references were removed.')
      }
    } else if (lower === 'style') {
      const clean = sanitizeCss(attr.value, true)
      if (clean) element.setAttribute('style', clean)
      else { element.removeAttributeNode(attr); warnings.add('Unsupported or externally linked styles were removed.') }
    } else if (['fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker', 'marker-start', 'marker-mid', 'marker-end', 'cursor'].includes(lower) || /url\s*\(/i.test(attr.value) || /(?:javascript|vbscript)\s*:/i.test(attr.value)) {
      const css = sanitizeCss(`value:${attr.value}`, true)
      if (!css) { element.removeAttributeNode(attr); warnings.add('External and unsafe references were removed.') }
    }
  }
  if (element.localName === 'style') {
    const css = sanitizeCss(element.textContent || '', false)
    if (!css) { element.remove(); warnings.add('Unsupported or externally linked styles were removed.') }
    else element.textContent = css
  }
  const id = element.getAttribute('id')
  if (id) {
    if (seenIds.has(id)) throw new Error('The SVG contains duplicate IDs. Give each definition a unique ID before converting.')
    seenIds.add(id)
  }
}
/** Security cleaning is intentionally separate from optimization. */
export function sanitizeSvgDocument(source: string): SafeSvg {
  const original = parseSvg(source)
  const warnings = new Set<string>()
  const seenIds = new Set<string>()
  for (const element of Array.from(original.querySelectorAll('*'))) sanitizeElement(element, warnings, seenIds)
  // DOMPurify removes remaining unexpected namespace/attribute combinations.
  // SVG IDs such as 'title' must remain linked. Preview uses an isolated img;
  // generated framework components namespace every ID before insertion.
  const cleaned = DOMPurify.sanitize(serializeSvg(original), purifierOptions)
  const doc = parseSvg(cleaned)
  if (DOMPurify.removed.length) warnings.add('Unsupported attributes were removed for a safe preview and export.')
  return { svg: serializeSvg(doc), warnings: [...warnings], elementCount: doc.querySelectorAll('*').length }
}

/** Yield between browser-DOM stages and small allowlist batches without weakening security. */
async function yieldSvgWork(signal?: AbortSignal) {
  signal?.throwIfAborted()
  await new Promise<void>(resolve => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}
export async function sanitizeSvgDocumentAsync(source: string, signal?: AbortSignal): Promise<SafeSvg> {
  await yieldSvgWork(signal)
  const original = parseSvg(source)
  await yieldSvgWork(signal)
  const warnings = new Set<string>(); const seenIds = new Set<string>()
  let sliceStarted = performance.now(); let index = 0
  for (const element of Array.from(original.querySelectorAll('*'))) {
    sanitizeElement(element, warnings, seenIds)
    if (++index % 128 === 0 && performance.now() - sliceStarted > 8) { await yieldSvgWork(signal); sliceStarted = performance.now() }
  }
  await yieldSvgWork(signal)
  const serialized = serializeSvg(original)
  await yieldSvgWork(signal)
  const cleaned = DOMPurify.sanitize(serialized, purifierOptions)
  if (DOMPurify.removed.length) warnings.add('Unsupported attributes were removed for a safe preview and export.')
  await yieldSvgWork(signal)
  const doc = parseSvg(cleaned)
  await yieldSvgWork(signal)
  return { svg: serializeSvg(doc), warnings: [...warnings], elementCount: doc.querySelectorAll('*').length }
}

export function svgDimensions(source: string) {
  const root = parseSvg(source).documentElement
  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (box && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) return { x: box[0], y: box[1], width: box[2], height: box[3], viewBox: box.join(' ') }
  const physical = (value: string | null) => {
    const match = value?.trim().match(/^(\d*\.?\d+)(px|pt|pc|mm|cm|in)?$/)
    if (!match) return 0
    return Number(match[1]) * ({ px: 1, pt: 96 / 72, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }[match[2] || 'px'] || 1)
  }
  const width = physical(root.getAttribute('width')); const height = physical(root.getAttribute('height'))
  if (!(width > 0 && height > 0)) throw new Error('Add a valid viewBox or positive width and height in px before using responsive sizing or image export.')
  return { x: 0, y: 0, width, height, viewBox: `0 0 ${width} ${height}` }
}

export function makeResponsive(source: string) {
  const doc = parseSvg(source); const root = doc.documentElement
  root.setAttribute('viewBox', svgDimensions(source).viewBox)
  root.removeAttribute('width'); root.removeAttribute('height')
  return serializeSvg(doc)
}

export async function processSvg(source: string, options: { optimize?: boolean; responsive?: boolean; precision?: number; signal?: AbortSignal } = {}) {
  const large = source.length > 64 * 1024
  options.signal?.throwIfAborted()
  const safe = large ? await sanitizeSvgDocumentAsync(source, options.signal) : sanitizeSvgDocument(source)
  if (large) await yieldSvgWork(options.signal)
  let svg = options.responsive ? makeResponsive(safe.svg) : safe.svg
  if (options.optimize) {
    if (large) {
      const { optimizeSvgJob } = await import('./svg-optimize-job')
      svg = await optimizeSvgJob(svg, options.precision, options.signal)
      await yieldSvgWork(options.signal)
    } else {
      const { optimizeSvgMarkup } = await import('./svg-optimize')
      svg = await optimizeSvgMarkup(svg, options.precision)
    }
    parseSvg(svg)
  }
  if (large) await yieldSvgWork(options.signal)
  const colors = svgColors(svg)
  if (large) await yieldSvgWork(options.signal)
  options.signal?.throwIfAborted()
  return { ...safe, svg, originalSvg: safe.svg, colors, originalBytes: new TextEncoder().encode(source).length, resultBytes: new TextEncoder().encode(svg).length }
}

export function svgCss(source: string) { return `background-image: url("data:image/svg+xml,${encodeURIComponent(source).replace(/'/g, '%27')}");` }
export function svgDataUri(source: string) {
  const bytes = new TextEncoder().encode(source)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.slice(i, i + 8192))
  return `data:image/svg+xml;base64,${btoa(binary)}`
}

export function svgColors(source: string) {
  const doc = parseSvg(source); const colors = new Set<string>()
  for (const el of doc.querySelectorAll('*')) {
    for (const name of ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']) {
      const value = el.getAttribute(name)
      if (value && !/^(?:none|currentColor|inherit|url\()/i.test(value)) colors.add(value)
    }
    const style = el.localName === 'style' ? el.textContent : el.getAttribute('style')
    if (style) walk(parse(style, { context: el.localName === 'style' ? 'stylesheet' : 'declarationList' }), node => {
      if (node.type === 'Declaration' && ['fill', 'stroke', 'stop-color', 'color'].includes(node.property)) {
        const value = generate(node.value)
        if (!/^(?:none|currentColor|inherit|url\()/i.test(value)) colors.add(value)
      }
    })
  }
  return [...colors].slice(0, 40)
}

export function replaceSvgColor(source: string, original: string, replacement: string) {
  if (!/^#[a-fA-F0-9]{6}$/.test(replacement)) throw new Error('Choose a six-digit HEX color.')
  const doc = parseSvg(source)
  for (const el of doc.querySelectorAll('*')) {
    for (const name of ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']) if (el.getAttribute(name) === original) el.setAttribute(name, replacement)
    if (el.hasAttribute('style') || el.localName === 'style') {
      const ast = parse(el.localName === 'style' ? el.textContent || '' : el.getAttribute('style')!, { context: el.localName === 'style' ? 'stylesheet' : 'declarationList' })
      walk(ast, node => { if (node.type === 'Declaration' && ['fill', 'stroke', 'stop-color', 'color'].includes(node.property) && generate(node.value) === original) node.value = parse(replacement, { context: 'value' }) as typeof node.value })
      if (el.localName === 'style') el.textContent = generate(ast); else el.setAttribute('style', generate(ast))
    }
  }
  return serializeSvg(doc)
}

function attributeName(name: string) {
  if (/^(aria-|data-)/.test(name)) return name
  const special: Record<string, string> = { class: 'className', for: 'htmlFor', 'xmlns:xlink': 'xmlnsXlink', 'xml:space': 'xmlSpace', 'xml:lang': 'xmlLang', 'xlink:href': 'xlinkHref', 'xlink:title': 'xlinkTitle', tabindex: 'tabIndex', 'crossorigin': 'crossOrigin' }
  return special[name] || name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase())
}
function cssProperty(name: string) {
  if (name.startsWith('--')) return name
  return name.replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}
function styleObject(value: string, marker: string) {
  const values: string[] = []
  walk(parse(value, { context: 'declarationList' }), node => {
    if (node.type === 'Declaration') values.push(`${JSON.stringify(cssProperty(node.property))}: ${jsString(generate(node.value), marker)}`)
  })
  return `{ ${values.join(', ')} }`
}
function jsString(value: string, marker: string) { return value.split(marker).map(part => JSON.stringify(part)).join(' + uid + ') }

/** Rewrite IDs AND references, and scope stylesheet selectors to this SVG instance. */
export function namespaceSvg(source: string, prefix: string, scopeStyles = true) {
  const doc = parseSvg(source); const root = doc.documentElement; const ids = new Map<string, string>(); const animations = new Map<string, string>()
  for (const style of doc.querySelectorAll('style')) walk(parse(style.textContent || ''), node => { if (node.type === 'Atrule' && /keyframes$/i.test(node.name) && node.prelude) { const name = generate(node.prelude); if (!animations.has(name)) animations.set(name, `${prefix}-animation${animations.size}`) } })
  let index = 0
  for (const el of doc.querySelectorAll('[id]')) ids.set(el.getAttribute('id')!, `${prefix}-id${index++}`)
  const replaceUrl = (value: string) => {
    try {
      const ast = parse(value, { context: 'value' })
      walk(ast, node => { if (node.type === 'Url' && node.value.startsWith('#') && ids.has(node.value.slice(1))) node.value = `#${ids.get(node.value.slice(1))}` })
      return generate(ast)
    } catch { return value }
  }
  function rewriteCss(sourceCss: string, inline: boolean) {
    const ast = parse(sourceCss, { context: inline ? 'declarationList' : 'stylesheet' })
    walk(ast, {
      enter(node: CssNode) {
        if (node.type === 'Atrule' && /keyframes$/i.test(node.name) && node.prelude && animations.has(generate(node.prelude))) node.prelude = parse(animations.get(generate(node.prelude))!, { context: 'atrulePrelude', atrule: node.name }) as typeof node.prelude
        if (node.type === 'Declaration' && /^(?:-webkit-)?animation(?:-name)?$/.test(node.property)) walk(node.value, value => { if (value.type === 'Identifier' && animations.has(value.name)) value.name = animations.get(value.name)! })
        if (node.type === 'AttributeSelector' && node.name.name === 'data-konverter-root' && node.value?.type === 'String') node.value.value = prefix
        if (node.type === 'IdSelector' && ids.has(node.name)) node.name = ids.get(node.name)!
        if (node.type === 'Url' && node.value.startsWith('#') && ids.has(node.value.slice(1))) node.value = `#${ids.get(node.value.slice(1))}`
      },
    })
    if (!inline && scopeStyles) {
      const scope = `[data-konverter-root="${prefix}"]`
      walk(ast, function (node) {
        if (node.type === 'Rule' && node.prelude.type === 'SelectorList' && (!this.atrule || !/keyframes$/i.test(this.atrule.name))) {
          const selectors: string[] = []
          node.prelude.children.forEach(selector => {
            let selectorText = generate(selector)
            if (selectorText.includes(':root')) selectorText = selectorText.replace(/:root\b/g, scope)
            selectors.push(`${scope}:is(${selectorText})`, `${scope} :is(${selectorText})`)
          })
          node.prelude = parse(selectors.join(','), { context: 'selectorList' }) as typeof node.prelude
        }
      })
    }
    return generate(ast)
  }
  for (const el of doc.querySelectorAll('*')) {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name === 'id') el.setAttribute(attr.name, ids.get(attr.value)!)
      else if (['href', 'xlink:href'].includes(attr.name) && attr.value.startsWith('#') && ids.has(attr.value.slice(1))) el.setAttribute(attr.name, `#${ids.get(attr.value.slice(1))}`)
      else if (['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns'].includes(attr.name)) el.setAttribute(attr.name, attr.value.split(/\s+/).map(id => ids.get(id) || id).join(' '))
      else if (attr.name === 'style') el.setAttribute('style', rewriteCss(attr.value, true))
      else if (/url\s*\(/i.test(attr.value)) el.setAttribute(attr.name, replaceUrl(attr.value))
    }
    if (el.localName === 'style') el.textContent = rewriteCss(el.textContent || '', false)
  }
  root.setAttribute('data-konverter-root', prefix)
  return serializeSvg(doc)
}

function prepareComponent(source: string) {
  let safe = sanitizeSvgDocument(source).svg
  const doc = parseSvg(safe)
  // Duplicate inline declarations (fallbacks) and !important cannot be represented
  // by a React style object. Preserve them in a scoped stylesheet.
  let css = ''; let count = 0
  for (const el of doc.querySelectorAll('[style]')) {
    const style = el.getAttribute('style')!; const names = new Set<string>(); let needsStylesheet = false
    walk(parse(style, { context: 'declarationList' }), node => { if (node.type === 'Declaration') { if (names.has(node.property) || node.important) needsStylesheet = true; names.add(node.property) } })
    if (needsStylesheet) {
      let className = `konverter-style-${count++}`
      while (safe.includes(className)) className += '-x'
      el.setAttribute('class', `${el.getAttribute('class') || ''} ${className}`.trim()); el.removeAttribute('style')
      css += `.${className}{${style}}`
    }
  }
  if (css) { const style = doc.createElementNS(NS, 'style'); style.textContent = css; doc.documentElement.prepend(style) }
  safe = serializeSvg(doc)
  let marker = 'KONVERTER_INSTANCE_UID'
  while (safe.includes(marker)) marker += '_X'
  return { doc: parseSvg(namespaceSvg(safe, marker)), marker }
}

export function reactComponent(source: string, name = 'SvgIcon', typescript = true) {
  const { doc, marker } = prepareComponent(source)
  function render(node: Node, depth = 2): string {
    const indent = '  '.repeat(depth)
    if (node.nodeType === 3 || node.nodeType === 4) return node.textContent ? `${indent}{${jsString(node.textContent, marker)}}` : ''
    if (node.nodeType !== 1) return ''
    const el = node as Element
    const attributes = Array.from(el.attributes).filter(attr => attr.name !== 'xmlns:xlink').map(attr => attr.name === 'style' ? `style={${styleObject(attr.value, marker)}${typescript ? ' as CSSProperties' : ''}}` : `${attributeName(attr.name)}={${jsString(attr.value, marker)}}`)
    const opening = `${indent}<${el.localName}${attributes.length ? ` ${attributes.join(' ')}` : ''}${el === doc.documentElement ? ' {...props}' : ''}`
    const children = Array.from(el.childNodes).map(child => render(child, depth + 1)).filter(Boolean)
    return children.length ? `${opening}>\n${children.join('\n')}\n${indent}</${el.localName}>` : `${opening} />`
  }
  const validName = componentName(name)
  return `import { useId${typescript ? ', type SVGProps, type CSSProperties' : ''} } from 'react'\n\nexport function ${validName}(props${typescript ? ': SVGProps<SVGSVGElement>' : ''}) {\n  const uid = 'k-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')\n  return (\n${render(doc.documentElement)}\n  )\n}\n\nexport default ${validName}\n`
}

export function vueComponent(source: string, name = 'SvgIcon') {
  const { doc, marker } = prepareComponent(source)
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  function render(node: Node, depth = 1): string {
    const indent = '  '.repeat(depth)
    if (node.nodeType === 3 || node.nodeType === 4) return node.textContent ? `${indent}${node.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/{/g, '&#123;')}` : ''
    if (node.nodeType !== 1) return ''
    const el = node as Element
    if (el.localName === 'style') return `${indent}<component :is="'style'" v-text="${escape(jsString(el.textContent || '', marker))}" />`
    // Vue compiles all untrusted attribute values as string expressions, avoiding
    // accidental interpolation/directives. No input is executed.
    const attrs = Array.from(el.attributes).map(attr => `:${attr.name}="${escape(jsString(attr.value, marker))}"`)
    const opening = `${indent}<${el.localName}${attrs.length ? ` ${attrs.join(' ')}` : ''}${el === doc.documentElement ? ' v-bind="$attrs"' : ''}`
    const children = Array.from(el.childNodes).map(child => render(child, depth + 1)).filter(Boolean)
    return children.length ? `${opening}>\n${children.join('\n')}\n${indent}</${el.localName}>` : `${opening} />`
  }
  return `<script setup lang="ts">\nimport { useId } from 'vue'\ndefineOptions({ name: ${JSON.stringify(componentName(name))}, inheritAttrs: false })\nconst uid = 'k-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')\n</script>\n\n<template>\n${render(doc.documentElement)}\n</template>\n`
}

export interface AnimationFrame { time: number; opacity: number; scale: number; rotate: number; x: number; y: number }
export function animationOutputs(frames: AnimationFrame[], duration: number) {
  if (!Number.isFinite(duration) || duration < 0.1 || duration > 60) throw new Error('Animation duration must be between 0.1 and 60 seconds.')
  if (frames.length < 2 || frames.length > 20) throw new Error('Use 2 to 20 keyframes.')
  const sorted = [...frames].sort((a, b) => a.time - b.time)
  for (const frame of sorted) if (!Object.values(frame).every(Number.isFinite) || frame.time < 0 || frame.time > 100 || frame.opacity < 0 || frame.opacity > 1 || frame.scale < 0 || frame.scale > 10 || Math.abs(frame.x) > 5000 || Math.abs(frame.y) > 5000 || Math.abs(frame.rotate) > 3600) throw new Error('Check keyframe ranges: 0–100% time, 0–1 opacity, 0–10 scale.')
  if (new Set(sorted.map(frame => frame.time)).size !== sorted.length) throw new Error('Each keyframe needs a different time.')
  const transform = (frame: AnimationFrame) => `translate(${frame.x}px, ${frame.y}px) rotate(${frame.rotate}deg) scale(${frame.scale})`
  const css = `.konverter-animated { transform-box: fill-box; transform-origin: center; animation: konverter-motion ${duration}s ease-in-out infinite; }\n@keyframes konverter-motion {\n${sorted.map(frame => `  ${frame.time}% { opacity: ${frame.opacity}; transform: ${transform(frame)}; }`).join('\n')}\n}\n@media (prefers-reduced-motion: reduce) { .konverter-animated { animation: none; } }`
  const js = `const element = document.querySelector('.konverter-animated');\nif (element && !matchMedia('(prefers-reduced-motion: reduce)').matches) {\n  element.animate(${JSON.stringify(sorted.map(frame => ({ offset: frame.time / 100, opacity: frame.opacity, transform: transform(frame) })), null, 2)}, { duration: ${duration * 1000}, iterations: Infinity, easing: 'ease-in-out' });\n}`
  return { css, js }
}

export function animatedSvg(source: string, frames: AnimationFrame[], duration: number) {
  const { css } = animationOutputs(frames, duration); const doc = parseSvg(source)
  const style = doc.createElementNS(NS, 'style'); style.textContent = css
  const group = doc.createElementNS(NS, 'g'); group.setAttribute('class', 'konverter-animated')
  for (const node of Array.from(doc.documentElement.childNodes)) if (!(node instanceof Element) || !['defs', 'title', 'desc', 'style'].includes(node.localName)) group.appendChild(node)
  doc.documentElement.append(style, group)
  return serializeSvg(doc)
}
