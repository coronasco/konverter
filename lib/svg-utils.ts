import { validateSvg as validateSvgAdvanced, sanitizeSvg, type SVGValidationResult } from './svg-validator'
import { encodeBase64Text } from './tool-transformations'

export function prepareSvg(svg: string): string {
  return sanitizeSvg(svg, { removeScripts: true, removeEventHandlers: true, removeExternalReferences: true, removeComments: false, removeMetadata: false })
}

export async function optimizeSvg(svgString: string, level: 'conservative' | 'balanced' | 'aggressive' | 'maximum' = 'balanced'): Promise<string> {
  const validation = validateSvgAdvanced(svgString)
  if (!validation.isValid) throw new Error(validation.error || 'Invalid SVG')
  const safe = sanitizeSvg(svgString, {
    removeScripts: true, removeEventHandlers: true, removeExternalReferences: true,
    removeComments: true, removeMetadata: level !== 'conservative',
  })
  const doc = new DOMParser().parseFromString(safe, 'image/svg+xml')
  const svg = doc.documentElement
  if (level !== 'conservative') {
    for (const element of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
      element.removeAttribute('version')
      element.removeAttribute('enable-background')
      // Only shorten literal color attributes. Preserve IDs, text, paths and references.
      for (const attribute of ['fill', 'stroke', 'stop-color', 'flood-color']) {
        const color = element.getAttribute(attribute)
        if (color && /^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$/i.test(color)) {
          element.setAttribute(attribute, color.replace(/^#(.).(.).(.).$/, '#$1$2$3'))
        }
      }
    }
  }
  if (level === 'aggressive' || level === 'maximum') {
    const walker = doc.createTreeWalker(svg, NodeFilter.SHOW_TEXT)
    const emptyText: Node[] = []
    while (walker.nextNode()) {
      const node = walker.currentNode
      let preserve = false
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (['text', 'tspan', 'textPath', 'title', 'desc', 'style'].includes(parent.localName) || parent.getAttribute('xml:space') === 'preserve') preserve = true
      }
      if (!node.textContent?.trim() && !preserve) emptyText.push(node)
    }
    emptyText.forEach(node => node.parentNode?.removeChild(node))
  }
  return new XMLSerializer().serializeToString(svg)
}

export function urlEncodeSvg(svgString: string): string {
  return `background-image: url("data:image/svg+xml,${encodeURIComponent(svgString).replace(/'/g, '%27')}");`
}

export function base64EncodeSvg(svgString: string): string {
  return `background-image: url("data:image/svg+xml;base64,${encodeBase64Text(svgString)}");`
}

function jsxName(name: string): string {
  if (name.startsWith('aria-') || name.startsWith('data-')) return name
  const aliases: Record<string, string> = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', 'xlink:href': 'xlinkHref', 'xmlns:xlink': 'xmlnsXlink', 'xml:space': 'xmlSpace', 'xml:lang': 'xmlLang' }
  return aliases[name] ?? name.replace(/[-:]([a-z])/g, (_, char: string) => char.toUpperCase())
}

function styleObject(value: string): Record<string, string> {
  const style = document.createElement('span').style
  style.cssText = value
  const result: Record<string, string> = {}
  for (let index = 0; index < style.length; index++) {
    const property = style[index]
    const key = property.startsWith('--') ? property : jsxName(property).replace(/^Ms/, 'ms')
    result[key] = style.getPropertyValue(property).trim()
  }
  return result
}

function buildComponent(svgString: string, requestedName: string, configurableColors: boolean): string {
  const name = /^[A-Z][A-Za-z0-9]*$/.test(requestedName) ? requestedName : 'SvgIcon'
  const doc = new DOMParser().parseFromString(prepareSvg(svgString), 'image/svg+xml')
  const root = doc.documentElement
  const colors = new Map<string, { name: string; value: string }>()
  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
      return node.textContent ? `{${JSON.stringify(node.textContent)}}` : ''
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const element = node as Element
    const attributes = Array.from(element.attributes).map(attribute => {
      const attributeName = jsxName(attribute.name)
      if (attribute.name === 'style') return `style={${JSON.stringify(styleObject(attribute.value))} as CSSProperties}`
      if (/^(tabindex|aria-(colcount|colindex|colspan|level|posinset|rowcount|rowindex|rowspan|setsize|valuemax|valuemin|valuenow))$/i.test(attribute.name) && Number.isFinite(Number(attribute.value))) {
        return `${attributeName}={${Number(attribute.value)}}`
      }
      if (configurableColors && ['fill', 'stroke'].includes(attribute.name) && !/^(none|currentColor|url\()/i.test(attribute.value)) {
        const key = `${attribute.name}:${attribute.value}`
        if (!colors.has(key)) colors.set(key, { name: `${attribute.name}${colors.size}`, value: attribute.value })
        return `${attributeName}={${colors.get(key)!.name}}`
      }
      return `${attributeName}={${JSON.stringify(attribute.value)}}`
    })
    if (element === root) attributes.push('{...props}')
    const children = Array.from(element.childNodes).map(serialize).join('')
    return `<${element.localName}${attributes.length ? ` ${attributes.join(' ')}` : ''}${children ? `>${children}</${element.localName}>` : ' />'}`
  }
  const markup = serialize(root)
  const colorList = Array.from(colors.values())
  const propsType = colorList.length ? `SVGProps<SVGSVGElement> & {\n${colorList.map(color => `  ${color.name}?: string`).join('\n')}\n}` : 'SVGProps<SVGSVGElement>'
  const parameter = colorList.length ? `{ ${colorList.map(color => `${color.name} = ${JSON.stringify(color.value)}`).join(', ')}, ...props }: IconProps` : 'props: IconProps'
  const imports = markup.includes('style={') ? 'SVGProps, CSSProperties' : 'SVGProps'
  return `import type { ${imports} } from 'react'\n\ntype IconProps = ${propsType}\n\nexport default function ${name}(${parameter}) {\n  return (\n    ${markup}\n  )\n}\n`
}

export function convertToJsx(svgString: string): string {
  return buildComponent(svgString, 'SvgIcon', false)
}

export function generateReactComponent(svgString: string, componentName = 'SvgIcon'): string {
  return buildComponent(svgString, componentName, true)
}

export function validateSvg(svgString: string): { isValid: boolean; error?: string; warnings?: string[] } {
  const result = validateSvgAdvanced(svgString, false)
  return { isValid: result.isValid, error: result.error, warnings: result.warnings }
}

export { validateSvgAdvanced, sanitizeSvg }
export type { SVGValidationResult }
