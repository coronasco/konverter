import { prepareSvg, convertToJsx } from './svg-utils'

export interface ParsedIconFile {
  id: string
  fileName: string
  componentName: string
  viewBox: string
  svg: string
  innerSvg: string
}

function parseSvg(svg: string): Element {
  return new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
}

export function parseIconFiles(files: Array<{ name: string; content: string }>, useCurrentColor: boolean): ParsedIconFile[] {
  const usedFiles = new Set<string>()
  const usedComponents = new Set<string>()
  return files.map(file => {
    const seed = file.name.replace(/\.svg$/i, '')
    const stem = seed.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'icon'
    let componentSeed = seed.split(/[^a-zA-Z0-9]+/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join('') || 'Icon'
    if (!/^[A-Z]/.test(componentSeed)) componentSeed = `Icon${componentSeed}`
    let fileName = stem
    let componentName = componentSeed
    for (let suffix = 2; usedFiles.has(fileName) || usedComponents.has(componentName); suffix++) {
      fileName = `${stem}-${suffix}`
      componentName = `${componentSeed}${suffix}`
    }
    usedFiles.add(fileName)
    usedComponents.add(componentName)
    let svg: Element
    try { svg = parseSvg(prepareSvg(file.content)) } catch { throw new Error(`${file.name}: invalid SVG. Check its XML markup.`) }
    if (!svg.hasAttribute('viewBox')) {
      const width = svg.getAttribute('width') ?? ''
      const height = svg.getAttribute('height') ?? ''
      if (!/^\d+(?:\.\d+)?(?:px)?$/.test(width) || !/^\d+(?:\.\d+)?(?:px)?$/.test(height) || !parseFloat(width) || !parseFloat(height)) {
        throw new Error(`${file.name}: add a viewBox or numeric width and height before creating an icon pack.`)
      }
      svg.setAttribute('viewBox', `0 0 ${parseFloat(width)} ${parseFloat(height)}`)
    }
    // Scale only the root. Width and height on rect/image/filter children are artwork.
    svg.setAttribute('width', '1em')
    svg.setAttribute('height', '1em')
    if (useCurrentColor) {
      for (const element of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
        for (const attribute of ['fill', 'stroke']) {
          const value = element.getAttribute(attribute)
          if (value && !/^(none|currentColor|url\()/i.test(value)) element.setAttribute(attribute, 'currentColor')
        }
      }
    }
    const serializer = new XMLSerializer()
    const normalized = serializer.serializeToString(svg)
    return { id: fileName, fileName, componentName, viewBox: svg.getAttribute('viewBox')!, svg: normalized, innerSvg: Array.from(svg.childNodes).map(node => serializer.serializeToString(node)).join('') }
  })
}

export function generateReactComponent(icon: ParsedIconFile): string {
  return convertToJsx(icon.svg).replace('function SvgIcon(', `function ${icon.componentName}(`)
}

export function generateVueComponent(icon: ParsedIconFile): string {
  // Keep XML attribute names for Vue/SVG; React camel casing belongs only in JSX.
  // v-pre prevents artwork text such as {{name}} being treated as template code.
  const svg = parseSvg(icon.svg)
  svg.setAttribute('v-pre', '')
  return `<template>\n  ${new XMLSerializer().serializeToString(svg)}\n</template>\n\n<script setup lang="ts">\ndefineOptions({ name: '${icon.componentName}' })\n</script>\n`
}

export function generateSprite(icons: ParsedIconFile[]): string {
  const symbols = icons.map(icon => {
    const svg = parseSvg(icon.svg)
    const ids = new Map(Array.from(svg.querySelectorAll('[id]')).map(element => [element.id, `${icon.fileName}-${element.id}`]))
    const replaceUrls = (value: string) => value.replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (match, quote, id) => ids.has(id) ? `url(${quote}#${ids.get(id)}${quote})` : match)
    for (const element of [svg, ...Array.from(svg.querySelectorAll('*'))]) {
      for (const attribute of Array.from(element.attributes)) {
        if (attribute.name === 'id') element.setAttribute('id', ids.get(attribute.value) ?? attribute.value)
        else if (attribute.localName === 'href' && attribute.value.startsWith('#')) attribute.value = `#${ids.get(attribute.value.slice(1)) ?? attribute.value.slice(1)}`
        else if (attribute.name.startsWith('aria-')) attribute.value = attribute.value.split(' ').map(id => ids.get(id) ?? id).join(' ')
        else attribute.value = replaceUrls(attribute.value)
      }
      if (element.localName === 'style') {
        element.textContent = replaceUrls(element.textContent ?? '').replace(/([^{}]+)\{/g, (rule, selector: string) => {
          let updated = selector
          ids.forEach((newId, oldId) => { updated = updated.replace(new RegExp(`#${oldId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g'), `#${newId}`) })
          return `${updated}{`
        })
      }
    }
    const symbol = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'symbol')
    for (const attribute of Array.from(svg.attributes)) {
      if (!['id', 'width', 'height', 'xmlns'].includes(attribute.name)) symbol.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value)
    }
    symbol.setAttribute('id', icon.fileName)
    for (const node of Array.from(svg.childNodes)) symbol.appendChild(node)
    return new XMLSerializer().serializeToString(symbol)
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join('\n')}\n</svg>\n`
}

export function generateReactIndex(icons: ParsedIconFile[]): string {
  return icons.map(icon => `export { default as ${icon.componentName} } from './${icon.componentName}'`).join('\n')
}

export function generateVueIndex(icons: ParsedIconFile[]): string {
  return icons.map(icon => `export { default as ${icon.componentName} } from './${icon.componentName}.vue'`).join('\n')
}
