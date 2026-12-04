// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse as parseYaml } from 'yaml'
import postcss from 'postcss'
import tailwindV3 from 'tailwindcss-v3'
import { compile as compileTailwindV4 } from '@tailwindcss/node'
import { parse as parseCss } from 'css-tree'
import { processJson } from '../lib/json-engine'
import { processCss } from '../lib/css-engine'
import { decodeBytes, decodeUtf8, encodeBytes, encodeUtf8, sniffBinary } from '../lib/base64-engine'
import { AMBIGUOUS_CHARACTERS, DEFAULT_PASSWORD_OPTIONS, generatePassword, passwordEntropy, passwordGroups, randomBelow, SIMILAR_CHARACTERS, type RandomSource } from '../lib/password-engine'
import { DEFAULT_TOKENS, generateTokenBundle, importTokenConfig, parseTokenColor, tokenContrast } from '../lib/design-token-utils'

function sequence(values: number[]): RandomSource {
  let position = 0
  return buffer => { buffer[0] = values[position++ % values.length]; return buffer }
}

describe('JSON output integrity', () => {
  it('preserves unsafe integer and decimal source text while formatting and minifying', () => {
    const source = '{"integer":9007199254740993,"decimal":0.123456789012345678901,"huge":1e999}'
    const formatted = processJson(source, 'format')
    expect(formatted.output).toContain('9007199254740993')
    expect(formatted.output).toContain('0.123456789012345678901')
    expect(formatted.output).toContain('1e999')
    expect(processJson(formatted.output, 'minify').output).toBe(source)
    expect(formatted.warnings).toHaveLength(1)
    expect(() => processJson(source, 'yaml')).toThrow('prevent data loss')
  })
  it('preserves duplicate keys, including escaped duplicate names', () => {
    const source = '{"a":1,"\\u0061":2,"nested":{"a":3,"a":4}}'
    const result = processJson(source, 'minify')
    expect(result.output).toBe(source)
    expect(result.warnings[0]).toContain('2 duplicate keys')
    expect(() => processJson(source, 'yaml')).toThrow('prevent data loss')
  })
  it.each(['null', 'false', 'true', '0', '"România 👋"', '[1,{"a":"x\\ny"}]'])('handles top-level JSON %s', value => {
    expect(processJson(value, 'minify').output).toBe(value)
    expect(JSON.parse(processJson(value, 'format').output)).toEqual(JSON.parse(value))
  })
  it('sorts keys only when explicitly selected and does not drop duplicates', () => {
    expect(processJson('{"z":1,"a":2,"a":3}', 'minify').output).toBe('{"z":1,"a":2,"a":3}')
    expect(processJson('{"z":1,"a":2,"a":3}', 'minify', { sortKeys: true }).output).toBe('{"a":2,"a":3,"z":1}')
  })
  it('serializes YAML safely and reversibly for strings, Unicode and primitives', () => {
    const value = { yaml: 'yes: no', nullText: 'null', unicode: 'Bună 👋', multiline: 'a\nb\n', nested: [null, false, 1.25, { quote: '"test"' }] }
    expect(parseYaml(processJson(JSON.stringify(value), 'yaml').output)).toEqual(value)
    expect(parseYaml(processJson('false', 'yaml').output)).toBe(false)
    expect(parseYaml(processJson('null', 'yaml').output)).toBeNull()
    expect(parseYaml(processJson('1e3', 'yaml').output)).toBe(1000)
    expect(parseYaml(processJson('0.0', 'yaml').output)).toBe(0)
  })
  it('reports useful locations and rejects JSONC and trailing commas', () => {
    expect(() => processJson('{\n "a":\n}', 'format')).toThrow('line 3')
    expect(() => processJson('{"a":1,}', 'format')).toThrow('Invalid JSON')
    expect(() => processJson('{/*x*/"a":1}', 'format')).toThrow('Invalid JSON')
    expect(() => processJson('', 'format')).toThrow('Paste a JSON')
  })
  it('bounds nesting and the structure outline', () => {
    expect(() => processJson('['.repeat(130) + '0' + ']'.repeat(130), 'format')).toThrow('128 levels')
    const result = processJson(JSON.stringify(Array.from({ length: 400 }, (_, i) => i)), 'format')
    expect(result.nodeCount).toBe(401)
    expect(result.structure).toHaveLength(200)
  })
  it('treats script-like and prototype strings as data', () => {
    const source = '{"__proto__":{"polluted":true},"x":"</script><script>alert(1)</script>"}'
    expect(processJson(source, 'minify').output).toBe(source)
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
  })
})

describe('CSS parser/minifier output', () => {
  it('retains declaration order, fallback values, calc spacing, strings, custom properties and nesting', async () => {
    const source = '@layer base { .a { display: block; display: grid; --gap: 1rem; width: calc(100% - 1rem); content: "a; b \\" c"; background: url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E"); & > .b { color: red; } } }'
    const result = await processCss(source)
    const declarations = (css: string) => { const pairs: [string, string][] = []; postcss.parse(css).walkDecls(decl => { pairs.push([decl.prop, decl.value.replace(/^url\((["']?)(.*?)\1\)$/, 'url($2)')]) }); return pairs }
    expect(declarations(result.output)).toEqual(declarations(source))
    expect(result.output).toContain('calc(100% - 1rem)')
    expect(result.output).toContain('&>.b')
    expect(result.inputBytes).toBe(new TextEncoder().encode(source).length)
    expect(result.outputBytes).toBe(new TextEncoder().encode(result.output).length)
  })
  it('preserves license comments once and puts UTF-8 charset first', async () => {
    const result = await processCss('@charset "UTF-8";\n/*! license */\n/* normal */\n.x { content: "ă"; }')
    expect(result.output.startsWith('@charset "UTF-8";')).toBe(true)
    expect(result.output.match(/license/g)).toHaveLength(1)
    expect(result.output).not.toContain('normal')
    expect(result.licenses).toBe(1)
  })
  it('uses a real prefixer only when requested', async () => {
    const source = '.a { user-select: none; appearance: none; }'
    expect((await processCss(source)).output).not.toContain('-webkit-')
    expect((await processCss(source, { prefix: true })).output).toContain('-webkit-user-select:none;user-select:none')
  })
  it.each(['.a { color: red;', '.a { content: "unfinished; }', '.a { color red; }', ''])('rejects invalid stylesheet %s', async css => {
    await expect(processCss(css)).rejects.toThrow()
  })
})

describe('Base64 byte integrity', () => {
  it('round-trips every possible byte and detects binary that is not UTF-8', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    const encoded = encodeBytes(bytes)
    expect(decodeBytes(encoded).bytes).toEqual(bytes)
    expect(() => decodeUtf8(encoded)).toThrow('not valid UTF-8')
    expect(sniffBinary(bytes)).toEqual({ mime: 'application/octet-stream', extension: 'bin' })
  })
  it.each(['', 'Salut, România 👋', '\ufeffBOM retained', 'line one\nline two\u0000'])('round-trips UTF-8 %s', input => {
    expect(decodeUtf8(encodeUtf8(input))).toBe(input)
  })
  it('supports URL-safe alphabet and optional URL padding', () => {
    const bytes = new Uint8Array([255, 254, 253])
    expect(encodeBytes(bytes, 'url')).toBe('__79')
    expect(decodeBytes('__79', 'url').bytes).toEqual(bytes)
    expect(decodeUtf8('YQ', 'url')).toBe('a')
    expect(decodeUtf8('YQ==', 'url')).toBe('a')
  })
  it.each(['x', 'abc', 'a===', 'AA=A', 'AA===', 'AB==', '/x==', 'YWJj$'])('rejects invalid or noncanonical Base64 %s', input => {
    expect(() => decodeBytes(input)).toThrow()
  })
  it('validates data URIs and preserves their decoded bytes', () => {
    expect(decodeUtf8('data:text/plain;charset=utf-8;base64,' + encodeUtf8('Bună'))).toBe('Bună')
    expect(() => decodeBytes('data:text/html,abc')).toThrow('data URI')
    expect(() => decodeBytes('data:text/plain;base64,YQ==', 'url')).toThrow('Standard')
    expect(decodeUtf8(' Y Q = = \n')).toBe('a')
  })
  it('sniffs known file types without trusting an arbitrary declared MIME', () => {
    expect(sniffBinary(new Uint8Array([137,80,78,71,13,10,26,10])).extension).toBe('png')
    expect(sniffBinary(new TextEncoder().encode('%PDF-1.7')).mime).toBe('application/pdf')
    expect(sniffBinary(new TextEncoder().encode('<html>'))).toEqual({ mime: 'application/octet-stream', extension: 'bin' })
    expect(sniffBinary(new Uint8Array([80,75,3,99])).extension).toBe('bin')
  })
  it('refuses incomplete Unicode instead of silently replacing it', () => {
    expect(() => encodeUtf8('\ud800')).toThrow('incomplete Unicode')
  })
})

describe('Cryptographic password rules', () => {
  it('rejects the modulo-biased tail of the random range', () => {
    let calls = 0
    const random: RandomSource = buffer => { buffer[0] = calls++ === 0 ? 0xffffffff : 17; return buffer }
    expect(randomBelow(10, random)).toBe(7)
    expect(calls).toBe(2)
  })
  it('rejects whole candidates until every category is present', () => {
    const result = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 4 }, sequence([0, 0, 0, 0, 0, 26, 52, 62]))
    expect(result.password).toBe('Aa0!')
  })
  it('never emits excluded similar/ambiguous characters or accidental spaces', () => {
    const options = { ...DEFAULT_PASSWORD_OPTIONS, length: 128, excludeSimilar: true, excludeAmbiguous: true, requireEach: false }
    const result = generatePassword(options, sequence(Array.from({ length: 100 }, (_, i) => i)))
    expect([...result.password].some(char => (SIMILAR_CHARACTERS + AMBIGUOUS_CHARACTERS + ' ').includes(char))).toBe(false)
    expect(result.password.length).toBe(128)
  })
  it('validates empty alphabets, nonintegral lengths and limits', () => {
    expect(() => passwordGroups({ ...DEFAULT_PASSWORD_OPTIONS, uppercase: false, lowercase: false, numbers: false, symbols: false })).toThrow('Select at least')
    for (const length of [0, 3, 129, 10.5, NaN]) expect(() => generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length })).toThrow()
  })
  it('computes entropy from the actual conditional sample space', () => {
    const options = { ...DEFAULT_PASSWORD_OPTIONS, lowercase: false, symbols: false, length: 4 }
    expect(passwordEntropy(options)).toBeCloseTo(Math.log2(36 ** 4 - 26 ** 4 - 10 ** 4), 10)
    expect(Number.isFinite(passwordEntropy({ ...DEFAULT_PASSWORD_OPTIONS, length: 128 }))).toBe(true)
  })
})

describe('Design token export integrity', () => {
  it('produces deterministic, parseable JSON and CSS with consistent semantic values', () => {
    const first = generateTokenBundle(DEFAULT_TOKENS)
    expect(first).toEqual(generateTokenBundle({ ...DEFAULT_TOKENS }))
    expect(JSON.parse(first.json).color.brand['500']).toBe('#087f5b')
    expect(() => parseCss(first.css)).not.toThrow()
    expect(first.css).toContain('--kv-color-surface: #ffffff')
    expect(first.css).toContain('[data-theme="dark"]')
  })
  it('supports alpha, zero and small spacing without clamping them silently', () => {
    const result = generateTokenBundle({ ...DEFAULT_TOKENS, brand: '#08f8', spacingBase: 0, radiusBase: 0 })
    expect(result.tokens.color.brand['500']).toBe('#0088ff88')
    expect(result.tokens.spacing.md).toBe('0rem')
    expect(result.tokens.radius.md).toBe('0rem')
    expect(generateTokenBundle({ ...DEFAULT_TOKENS, spacingBase: 0.001 }).tokens.spacing.xs).toBe('0.0005rem')
  })
  it('handles quoted font names safely and refuses CSS injection', () => {
    const result = generateTokenBundle({ ...DEFAULT_TOKENS, fontFamily: '"Avenir Next", "O\'Reilly Sans", sans-serif' })
    expect(() => parseCss(result.css)).not.toThrow()
    expect(result.variables['--kv-font-sans']).toContain("O'Reilly Sans")
    expect(() => generateTokenBundle({ ...DEFAULT_TOKENS, fontFamily: 'sans-serif; } body { display:none' })).toThrow('Invalid font')
  })
  it('calculates WCAG contrast after alpha compositing', () => {
    expect(tokenContrast('#000', '#fff')).toBeCloseTo(21, 10)
    expect(tokenContrast('#fff', '#fff')).toBe(1)
    expect(tokenContrast('#0000', '#fff')).toBe(1)
    expect(tokenContrast('#00000080', '#fff')).toBeGreaterThan(3.9)
    expect(tokenContrast('#00000080', '#fff')).toBeLessThan(4.1)
  })
  it('rejects invalid colors and out-of-range values', () => {
    for (const color of ['#ggg', '#12', 'red', '#123456789', '']) expect(() => parseTokenColor(color)).toThrow('Colors must')
    expect(() => generateTokenBundle({ ...DEFAULT_TOKENS, spacingBase: -1 })).toThrow('spacingBase')
    expect(() => generateTokenBundle({ ...DEFAULT_TOKENS, fontSizeBase: NaN })).toThrow('fontSizeBase')
  })
  it('round-trips versioned local configuration and distinguishes it from output token JSON', () => {
    const bundle = generateTokenBundle(DEFAULT_TOKENS)
    expect(generateTokenBundle(importTokenConfig(bundle.config)).css).toBe(bundle.css)
    expect(() => importTokenConfig(bundle.json)).toThrow('configuration')
    expect(() => importTokenConfig('{"version":2,"config":{}}')).toThrow('configuration')
    expect(generateTokenBundle({ ...DEFAULT_TOKENS, includeDarkMode: false }).css).not.toContain('[data-theme=')
  })
  it('imports the exported Tailwind v3 module and builds real utilities', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'konverter-tokens-v3-'))
    try {
      const bundle = generateTokenBundle({ ...DEFAULT_TOKENS, fontFamily: '"Avenir Next", "O\'Reilly Sans", sans-serif' })
      const file = join(directory, 'tailwind.config.mjs')
      writeFileSync(file, bundle.tailwindV3)
      const imported = execFileSync(process.execPath, ['--input-type=module', '-e', 'const m = await import(process.argv[1]); process.stdout.write(JSON.stringify(m.default));', pathToFileURL(file).href], { encoding: 'utf8' })
      const config = JSON.parse(imported) as tailwindV3.Config
      config.content = [{ raw: '<div class="bg-brand-500 text-text p-md rounded-md font-sans shadow-md"></div>' }]
      const result = await postcss([tailwindV3(config)]).process('@tailwind utilities;', { from: undefined })
      const rules = new Map<string, string>()
      postcss.parse(result.css).walkRules(rule => { rules.set(rule.selector, rule.toString()) })
      expect(rules.get('.bg-brand-500')).toContain('var(--kv-color-brand-500)')
      expect(rules.get('.p-md')).toContain('var(--kv-space-md)')
      expect(rules.get('.font-sans')).toContain('var(--kv-font-sans)')
      expect(rules.get('.shadow-md')).toContain('var(--kv-shadow-md)')
    } finally { rmSync(directory, { recursive: true, force: true }) }
  })
  it('builds a real Tailwind v4 stylesheet using the exported @theme mappings', async () => {
    const bundle = generateTokenBundle(DEFAULT_TOKENS)
    const compiler = await compileTailwindV4(bundle.tailwindV4, { base: process.cwd(), onDependency: () => undefined })
    const built = compiler.build(['bg-brand-500', 'text-text', 'p-md', 'rounded-md', 'font-sans', 'shadow-md'])
    const rules = new Map<string, string>()
    postcss.parse(built).walkRules(rule => { rules.set(rule.selector, rule.toString()) })
    expect(rules.get('.bg-brand-500')).toContain('var(--kv-color-brand-500)')
    expect(rules.get('.p-md')).toContain('var(--kv-space-md)')
    expect(rules.get('.text-text')).toContain('var(--kv-color-text)')
    expect(rules.get('[data-theme="dark"]')).toContain('--kv-color-surface: #18211c')
    expect(rules.get(':root')).toContain('--kv-space-md: 1rem')
  })
})
