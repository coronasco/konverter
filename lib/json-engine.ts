import { parseTree, printParseErrorCode, type Node, type ParseError } from 'jsonc-parser'
import { stringify as stringifyYaml } from 'yaml'

export const JSON_MAX_BYTES = 2 * 1024 * 1024
export type JsonAction = 'format' | 'minify' | 'validate' | 'yaml'
export type JsonStructureRow = { path: string; type: string; value: string; depth: number }
export type JsonResult = { output: string; format: 'json' | 'yaml'; warnings: string[]; structure: JsonStructureRow[]; nodeCount: number }

function location(input: string, offset: number) {
  const lines = input.slice(0, offset).split('\n')
  return `line ${lines.length}, column ${lines.at(-1)!.length + 1}`
}

function normalizedNumber(raw: string): string {
  const [mantissa, exponent = '0'] = raw.toLowerCase().split('e')
  const negative = mantissa.startsWith('-')
  const digits = mantissa.replace('-', '').replace('.', '')
  const decimals = (mantissa.split('.')[1] || '').length
  let power = Number(exponent) - decimals
  let significant = digits.replace(/^0+/, '') || '0'
  if (significant === '0') return negative ? '-0e0' : '0e0'
  while (significant.length > 1 && significant.endsWith('0')) { significant = significant.slice(0, -1); power++ }
  return `${negative ? '-' : ''}${significant}e${power}`
}

/** Operates on source spans, never round-tripping JSON through JavaScript numbers. */
export function processJson(input: string, action: JsonAction, options: { indent?: number; sortKeys?: boolean } = {}): JsonResult {
  if (new TextEncoder().encode(input).length > JSON_MAX_BYTES) throw new Error('JSON is limited to 2 MB. Split the document before processing.')
  if (!input.trim()) throw new Error('Paste a JSON value or load the example first.')
  const errors: ParseError[] = []
  let root: Node | undefined
  try { root = parseTree(input, errors, { allowTrailingComma: false, disallowComments: true }) }
  catch { throw new Error('This document is too deeply nested to parse safely. The supported limit is 128 levels.') }
  if (errors.length || !root) {
    const error = errors[0]
    throw new Error(error ? `Invalid JSON at ${location(input, error.offset)}: ${printParseErrorCode(error.error)}.` : 'A JSON value is required.')
  }
  const warnings: string[] = []
  const structure: JsonStructureRow[] = []
  let duplicateCount = 0
  let lossyNumbers = 0
  let nodeCount = 0
  const raw = (node: Node) => input.slice(node.offset, node.offset + node.length)
  function inspect(node: Node, path: string, depth: number) {
    if (depth > 128) throw new Error('JSON nesting exceeds the supported limit of 128 levels.')
    nodeCount++
    if (structure.length < 200) structure.push({ path, type: node.type, depth, value: node.type === 'object' || node.type === 'array' ? `${node.children?.length || 0} items` : raw(node).slice(0, 100) })
    if (node.type === 'number') {
      const source = raw(node)
      const value = Number(source)
      if (!Number.isFinite(value) || normalizedNumber(source) !== normalizedNumber(JSON.stringify(value))) lossyNumbers++
    }
    if (node.type === 'object') {
      const seen = new Set<string>()
      for (const property of node.children || []) {
        const [key, value] = property.children!
        if (seen.has(key.value)) duplicateCount++
        seen.add(key.value)
        inspect(value, `${path}[${JSON.stringify(key.value)}]`, depth + 1)
      }
    } else if (node.type === 'array') (node.children || []).forEach((child, i) => inspect(child, `${path}[${i}]`, depth + 1))
  }
  inspect(root, '$', 0)
  if (duplicateCount) warnings.push(`${duplicateCount} duplicate key${duplicateCount === 1 ? '' : 's'} preserved. Some JSON consumers keep only the last value.`)
  if (lossyNumbers) warnings.push(`${lossyNumbers} numeric value${lossyNumbers === 1 ? '' : 's'} exceed safe JavaScript serialization. Original number text is preserved.`)
  const indent = action === 'minify' ? 0 : options.indent === 4 ? 4 : 2
  const space = (depth: number) => ' '.repeat(depth * indent)
  function emit(node: Node, depth = 0): string {
    if (node.type !== 'object' && node.type !== 'array') return raw(node)
    const object = node.type === 'object'
    const children = [...(node.children || [])]
    if (object && options.sortKeys) children.sort((a, b) => {
      const left = a.children![0].value as string; const right = b.children![0].value as string
      return left < right ? -1 : left > right ? 1 : 0
    })
    const entries = children.map(child => object
      ? raw(child.children![0]) + (indent ? ': ' : ':') + emit(child.children![1], depth + 1)
      : emit(child, depth + 1))
    const open = object ? '{' : '['; const close = object ? '}' : ']'
    if (!entries.length) return open + close
    return indent ? `${open}\n${entries.map(entry => space(depth + 1) + entry).join(',\n')}\n${space(depth)}${close}` : open + entries.join(',') + close
  }
  let output: string
  if (action === 'yaml') {
    if (duplicateCount || lossyNumbers) throw new Error('YAML conversion stopped to prevent data loss: resolve duplicate keys and numbers that cannot round-trip through JavaScript. JSON formatting and minification preserve them.')
    // YAML's maintained serializer handles quoting, multiline strings, primitives and Unicode.
    output = stringifyYaml(JSON.parse(emit(root)), { indent: indent || 2, lineWidth: 100 })
  } else output = action === 'validate' ? input.trim() : emit(root)
  return { output, format: action === 'yaml' ? 'yaml' : 'json', warnings, structure, nodeCount }
}
