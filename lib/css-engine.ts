import * as cssTree from 'css-tree'
import postcss from 'postcss'

export const CSS_MAX_BYTES = 2 * 1024 * 1024
export const PREFIX_TARGETS = ['Chrome >= 100', 'Edge >= 100', 'Firefox >= 100', 'Safari >= 14', 'iOS >= 14']
export type CssResult = { output: string; inputBytes: number; outputBytes: number; reduction: number; licenses: number; prefixed: boolean }

export async function processCss(input: string, options: { prefix?: boolean } = {}): Promise<CssResult> {
  const inputBytes = new TextEncoder().encode(input).length
  if (!input.trim()) throw new Error('Paste a stylesheet or load the example first.')
  if (inputBytes > CSS_MAX_BYTES) throw new Error('Stylesheets are limited to 2 MB. Split larger files before minifying.')
  try {
    // PostCSS rejects unclosed blocks/strings; CSSTree supplies a grammar-based serializer.
    let root = postcss.parse(input, { from: undefined })
    if (options.prefix) {
      const { default: autoprefixer } = await import('autoprefixer')
      const result = await postcss([autoprefixer({ overrideBrowserslist: PREFIX_TARGETS, grid: false })]).process(root, { from: undefined, map: false })
      root = result.root
    }
    const licenses: string[] = []
    root.walkComments(comment => {
      if (comment.text.startsWith('!') || /@license|@preserve|copyright/i.test(comment.text)) licenses.push(`/*${comment.text}*/`)
      comment.remove()
    })
    let charset = ''
    root.walkAtRules('charset', rule => { charset = '@charset "UTF-8";'; rule.remove() })
    const ast = cssTree.parse(root.toString(), {
      positions: true,
      parseCustomProperty: false,
      onParseError(error) { throw error },
    })
    const output = charset + (licenses.length ? licenses.join('\n') + '\n' : '') + cssTree.generate(ast)
    // Reparse the produced stylesheet as an independent structural validation pass.
    postcss.parse(output, { from: undefined })
    const outputBytes = new TextEncoder().encode(output).length
    return { output, inputBytes, outputBytes, reduction: (inputBytes - outputBytes) / inputBytes * 100, licenses: licenses.length, prefixed: !!options.prefix }
  } catch (error) {
    const detail = error as { line?: number; column?: number; reason?: string; message?: string }
    // Parser messages sometimes include source snippets; report only position and a fixed explanation.
    const position = detail.line ? ` at line ${detail.line}, column ${detail.column || 1}` : ''
    throw new Error(`CSS could not be parsed${position}. Check braces, quotes, selectors and declaration syntax. Unsupported syntax is preserved only when it can be parsed safely.`)
  }
}
