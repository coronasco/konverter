import { componentName, makeResponsive, namespaceSvg, parseSvg, reactComponent, sanitizeSvgDocument, serializeSvg, svgDimensions, vueComponent } from './svg-engine'
import { generate, parse, walk } from 'css-tree'

export interface ParsedIconFile { id: string; fileName: string; componentName: string; viewBox: string; svg: string; innerSvg: string; warnings: string[] }
export interface IconFileError { name: string; index: number; error: string }
const kebab = (value: string) => value.replace(/\.[^.]+$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'icon'
function currentColorSvg(source: string) {
  const doc = parseSvg(source)
  const recolorable = (value: string) => !/^(?:none|currentColor|inherit|transparent|url\()/i.test(value.trim())
  for (const el of doc.querySelectorAll('*')) {
    for (const attr of ['fill', 'stroke']) { const value = el.getAttribute(attr); if (value && recolorable(value)) el.setAttribute(attr, 'currentColor') }
    const applyStyle = (style: string, inline: boolean) => {
      const ast = parse(style, { context: inline ? 'declarationList' : 'stylesheet' })
      walk(ast, node => { if (node.type === 'Declaration' && ['fill', 'stroke'].includes(node.property) && recolorable(generate(node.value))) node.value = parse('currentColor', { context: 'value' }) as typeof node.value })
      return generate(ast)
    }
    if (el.hasAttribute('style')) el.setAttribute('style', applyStyle(el.getAttribute('style')!, true))
    if (el.localName === 'style') el.textContent = applyStyle(el.textContent || '', false)
  }
  if (!doc.documentElement.hasAttribute('fill')) doc.documentElement.setAttribute('fill', 'currentColor')
  return serializeSvg(doc)
}
export function parseIconBatch(files: Array<{ name: string; content: string }>, useCurrentColor = false) {
  const names = new Set<string>(); const fileNames = new Set<string>(); const icons: ParsedIconFile[] = []; const errors: IconFileError[] = []
  files.forEach((file, index) => {
    try {
      const safe = sanitizeSvgDocument(file.content)
      const seed = componentName(file.name); const fileSeed = kebab(file.name)
      let name = seed; let fileName = fileSeed; let suffix = 2
      while (names.has(name) || fileNames.has(fileName)) { name = `${seed}${suffix}`; fileName = `${fileSeed}-${suffix++}` }
      names.add(name); fileNames.add(fileName)
      const normalized = makeResponsive(useCurrentColor ? currentColorSvg(safe.svg) : safe.svg)
      const svg = namespaceSvg(normalized, `icon-${fileName}`)
      const doc = parseSvg(svg)
      icons.push({ id: fileName, fileName, componentName: name, viewBox: svgDimensions(svg).viewBox, svg, innerSvg: Array.from(doc.documentElement.childNodes).map(node => new XMLSerializer().serializeToString(node)).join(''), warnings: safe.warnings })
    } catch (error) { errors.push({ name: file.name, index, error: error instanceof Error ? error.message : 'This SVG could not be read.' }) }
  })
  return { icons, errors }
}
export function parseIconFiles(files: Array<{ name: string; content: string }>, useCurrentColor: boolean) {
  const result = parseIconBatch(files, useCurrentColor)
  if (result.errors.length) throw new Error(`${result.errors.length} SVG file(s) could not be converted. Review per-file errors.`)
  return result.icons
}
export const generateReactComponent = (icon: ParsedIconFile) => reactComponent(icon.svg, icon.componentName, true)
export const generateVueComponent = (icon: ParsedIconFile) => vueComponent(icon.svg, icon.componentName)
export function generateSprite(icons: ParsedIconFile[]) {
  const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml')
  for (const icon of icons) {
    const source = parseSvg(namespaceSvg(icon.svg, `sprite-${icon.fileName}`)).documentElement
    const symbol = doc.createElementNS('http://www.w3.org/2000/svg', 'symbol')
    for (const attr of Array.from(source.attributes)) if (!['id', 'xmlns', 'width', 'height'].includes(attr.name)) symbol.setAttribute(attr.name, attr.value)
    symbol.setAttribute('id', icon.fileName)
    for (const child of Array.from(source.childNodes)) symbol.appendChild(doc.importNode(child, true))
    doc.documentElement.appendChild(symbol)
  }
  return serializeSvg(doc)
}
export const generateReactIndex = (icons: ParsedIconFile[]) => icons.map(icon => `export { ${icon.componentName} } from './${icon.componentName}'`).join('\n') + '\n'
export const generateVueIndex = (icons: ParsedIconFile[]) => icons.map(icon => `export { default as ${icon.componentName} } from './${icon.componentName}.vue'`).join('\n') + '\n'
export interface IconPackOptions { react: boolean; vue: boolean; sprite: boolean; index: boolean }
export function iconPackFiles(icons: ParsedIconFile[], options: IconPackOptions) {
  if (!icons.length) throw new Error('Add at least one valid SVG.')
  if (!options.react && !options.vue && !options.sprite) throw new Error('Choose React, Vue, or sprite output.')
  const files: Record<string, string> = {}
  for (const icon of icons) {
    files[`svg/${icon.fileName}.svg`] = icon.svg
    if (options.react) files[`react/${icon.componentName}.tsx`] = generateReactComponent(icon)
    if (options.vue) files[`vue/${icon.componentName}.vue`] = generateVueComponent(icon)
  }
  if (options.react && options.index) files['react/index.ts'] = generateReactIndex(icons)
  if (options.vue && options.index) files['vue/index.ts'] = generateVueIndex(icons)
  if (options.sprite) files['sprite.svg'] = generateSprite(icons)
  const first = icons[0]
  files['README.md'] = `# Icon pack\n\nGenerated locally with Konverter. ${icons.length} icons.\n\n## React 18+\n\nImport ${first.componentName} from './react/${first.componentName}' and render <${first.componentName} width={24} height={24} aria-label="Description" />. Each instance uses React useId() for independent gradients and clipping. For multiple React roots, use distinct identifierPrefix values.\n\n## Vue 3.5+\n\nImport ${first.componentName} from './vue/${first.componentName}.vue' and render <${first.componentName} width="24" height="24" aria-label="Description" />. Each instance uses Vue useId(). For multiple Vue apps, set a distinct app.config.idPrefix.\n\n## Sprite\n\nPlace sprite.svg alongside your public assets. Use <svg viewBox="${first.viewBox}" width="24" height="24"><use href="/sprite.svg#${first.fileName}" /></svg>. Keep each icon's own viewBox. Internal IDs are namespaced per symbol.\n\n## SVG originals\n\nThe svg/ folder contains sanitized, namespaced, responsive SVGs. No external resources or scripts are included. currentColor changes solid fill/stroke only when selected; none, opacity, gradient and pattern references are preserved.\n`
  return files
}
export async function buildIconZip(icons: ParsedIconFile[], options: IconPackOptions) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const [path, content] of Object.entries(iconPackFiles(icons, options))) zip.file(path, content)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
