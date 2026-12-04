import { generate, lexer, parse } from 'css-tree'

export interface TokenInput {
  brand: string
  accent: string
  surface: string
  text: string
  darkSurface: string
  darkText: string
  spacingBase: number
  radiusBase: number
  shadowStrength: number
  fontFamily: string
  fontSizeBase: number
  lineHeightBase: number
  includeDarkMode: boolean
}
export const DEFAULT_TOKENS: TokenInput = {
  brand: '#087f5b', accent: '#a65e2e', surface: '#ffffff', text: '#17211c',
  darkSurface: '#18211c', darkText: '#f2f7f4', spacingBase: 1, radiusBase: 0.75,
  shadowStrength: 1, fontFamily: '"Geist", "Segoe UI", sans-serif', fontSizeBase: 1,
  lineHeightBase: 1.5, includeDarkMode: true,
}
export type Rgba = { r: number; g: number; b: number; a: number }

export function parseTokenColor(input: string): Rgba {
  if (typeof input !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(input.trim())) throw new Error('Colors must be HEX: #RGB, #RGBA, #RRGGBB or #RRGGBBAA.')
  let value = input.trim().slice(1)
  if (value.length < 5) value = [...value].map(c => c + c).join('')
  return { r: parseInt(value.slice(0, 2), 16), g: parseInt(value.slice(2, 4), 16), b: parseInt(value.slice(4, 6), 16), a: value.length === 8 ? parseInt(value.slice(6, 8), 16) / 255 : 1 }
}
function toHex(color: Rgba): string {
  const channel = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
  return '#' + channel(color.r) + channel(color.g) + channel(color.b) + (color.a < 1 ? channel(color.a * 255) : '')
}
function mix(input: string, target: string, amount: number): string {
  const a = parseTokenColor(input); const b = parseTokenColor(target)
  return toHex({ r: a.r + (b.r - a.r) * amount, g: a.g + (b.g - a.g) * amount, b: a.b + (b.b - a.b) * amount, a: a.a })
}
function composite(fg: Rgba, bg: Rgba): Rgba {
  const alpha = fg.a + bg.a * (1 - fg.a)
  if (!alpha) return { r: 0, g: 0, b: 0, a: 0 }
  const channel = (key: 'r' | 'g' | 'b') => (fg[key] * fg.a + bg[key] * bg.a * (1 - fg.a)) / alpha
  return { r: channel('r'), g: channel('g'), b: channel('b'), a: alpha }
}
export function tokenContrast(foreground: string, background: string, canvas = '#ffffff'): number {
  const bg = composite(parseTokenColor(background), parseTokenColor(canvas))
  const fg = composite(parseTokenColor(foreground), bg)
  const luminance = (color: Rgba) => [color.r, color.g, color.b].map(v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0)
  const a = luminance(fg); const b = luminance(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
function number(value: number) { return Number(value.toFixed(6)).toString() }
function scale(base: string) {
  return { '50': mix(base, '#ffffff', 0.92), '100': mix(base, '#ffffff', 0.8), '200': mix(base, '#ffffff', 0.64), '300': mix(base, '#ffffff', 0.48), '400': mix(base, '#ffffff', 0.24), '500': toHex(parseTokenColor(base)), '600': mix(base, '#000000', 0.14), '700': mix(base, '#000000', 0.28), '800': mix(base, '#000000', 0.42), '900': mix(base, '#000000', 0.58) }
}
function safeFontStack(value: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 300) throw new Error('Enter a CSS font stack of 1–300 characters.')
  try {
    const ast = parse(value, { context: 'value', onParseError(error) { throw error } })
    if (lexer.matchProperty('font-family', ast).error) throw new Error('Invalid font stack')
    return generate(ast)
  } catch { throw new Error('Invalid font family. Use quoted names, for example "Avenir Next", sans-serif.') }
}
export function validateTokenInput(input: TokenInput): TokenInput {
  const result = { ...input }
  for (const key of ['brand', 'accent', 'surface', 'text', 'darkSurface', 'darkText'] as const) result[key] = toHex(parseTokenColor(input[key]))
  const ranges = { spacingBase: [0, 10], radiusBase: [0, 10], shadowStrength: [0, 2], fontSizeBase: [0.5, 4], lineHeightBase: [0.8, 3] }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = input[key as keyof typeof ranges]
    if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${key} must be a number from ${min} to ${max}.`)
  }
  result.fontFamily = safeFontStack(input.fontFamily)
  if (typeof input.includeDarkMode !== 'boolean') throw new Error('The dark-mode setting must be true or false.')
  return result
}
export function importTokenConfig(text: string): TokenInput {
  if (text.length > 20000) throw new Error('Configuration files are limited to 20 KB.')
  let parsed: { version?: number; config?: Partial<TokenInput> }
  try { parsed = JSON.parse(text) } catch { throw new Error('Choose a valid exported token configuration JSON file.') }
  if (!parsed || parsed.version !== 1 || !parsed.config || typeof parsed.config !== 'object') throw new Error('This is not a Konverter token configuration (version 1).')
  const clean = Object.fromEntries(Object.keys(DEFAULT_TOKENS).map(key => [key, parsed.config![key as keyof TokenInput] ?? DEFAULT_TOKENS[key as keyof TokenInput]]))
  return validateTokenInput(clean as unknown as TokenInput)
}
export function generateTokenBundle(source: TokenInput) {
  const input = validateTokenInput(source)
  const semantic = (surface: string, text: string) => ({ surface, 'surface-alt': mix(surface, text, 0.035), text, 'text-muted': mix(text, surface, 0.3), border: mix(surface, text, 0.16) })
  const colors = { brand: scale(input.brand), accent: scale(input.accent), ...semantic(input.surface, input.text) }
  const dark = input.includeDarkMode ? semantic(input.darkSurface, input.darkText) : null
  const spacing = Object.fromEntries(Object.entries({ xs: 0.5, sm: 0.75, md: 1, lg: 1.5, xl: 2, '2xl': 3 }).map(([name, factor]) => [name, `${number(input.spacingBase * factor)}rem`]))
  const radius = Object.fromEntries(Object.entries({ sm: 0.5, md: 1, lg: 1.5, xl: 2 }).map(([name, factor]) => [name, `${number(input.radiusBase * factor)}rem`]))
  radius.pill = '999px'
  const text = parseTokenColor(input.text)
  const shadow = Object.fromEntries(Object.entries({ sm: [2, 8, 0.06], md: [8, 24, 0.1], lg: [16, 40, 0.15] }).map(([key, [y, blur, alpha]]) => [key, `0 ${y}px ${blur}px rgb(${text.r} ${text.g} ${text.b} / ${number(alpha * input.shadowStrength)})`]))
  const typography = {
    family: input.fontFamily,
    size: Object.fromEntries(Object.entries({ sm: 0.875, base: 1, lg: 1.125, xl: 1.375, '2xl': 1.875 }).map(([key, factor]) => [key, `${number(input.fontSizeBase * factor)}rem`])),
    lineHeight: { tight: number(Math.max(0.8, input.lineHeightBase - 0.2)), base: number(input.lineHeightBase), relaxed: number(input.lineHeightBase + 0.2) },
  }
  const tokens = { version: 1, color: colors, spacing, radius, shadow, typography, ...(dark ? { dark: { color: dark } } : {}) }
  const variables: Record<string, string> = {}
  for (const [name, value] of Object.entries(colors)) {
    if (typeof value === 'string') variables[`--kv-color-${name}`] = value
    else for (const [step, color] of Object.entries(value)) variables[`--kv-color-${name}-${step}`] = color
  }
  for (const [group, values] of Object.entries({ space: spacing, radius, shadow })) for (const [name, value] of Object.entries(values)) variables[`--kv-${group}-${name}`] = value
  variables['--kv-font-sans'] = input.fontFamily
  for (const [name, value] of Object.entries(typography.size)) variables[`--kv-font-size-${name}`] = value
  for (const [name, value] of Object.entries(typography.lineHeight)) variables[`--kv-line-height-${name}`] = value
  const darkVariables = Object.fromEntries(Object.entries(dark || {}).map(([name, value]) => [`--kv-color-${name}`, value]))
  const declarations = (values: Record<string, string>) => Object.entries(values).map(([name, value]) => `  ${name}: ${value};`).join('\n')
  const css = `:root {\n${declarations(variables)}\n}\n${dark ? `\n[data-theme="dark"] {\n${declarations(darkVariables)}\n}\n` : ''}`
  const colorRefs = { brand: Object.fromEntries(Object.keys(colors.brand).map(key => [key, `var(--kv-color-brand-${key})`])), accent: Object.fromEntries(Object.keys(colors.accent).map(key => [key, `var(--kv-color-accent-${key})`])), ...Object.fromEntries(Object.keys(semantic(input.surface, input.text)).map(key => [key, `var(--kv-color-${key})`])) }
  const references = (group: string, values: Record<string, string>) => Object.fromEntries(Object.keys(values).map(key => [key, `var(--kv-${group}-${key})`]))
  const configV3 = { theme: { extend: { colors: colorRefs, spacing: references('space', spacing), borderRadius: references('radius', radius), boxShadow: references('shadow', shadow), fontFamily: { sans: ['var(--kv-font-sans)'] }, fontSize: references('font-size', typography.size), lineHeight: references('line-height', typography.lineHeight) } } }
  const tailwindV3 = `// Tailwind CSS v3. Import tokens.css in your application first.\nexport default ${JSON.stringify(configV3, null, 2)};\n`
  const themes: Record<string, string> = {}
  for (const name of Object.keys(variables)) {
    const key = name.replace('--kv-', '--').replace('--space-', '--spacing-').replace('--font-size-', '--text-').replace('--line-height-', '--leading-')
    themes[key] = `var(${name})`
  }
  const tailwindV4 = `@import "tailwindcss";\n\n${css}\n@theme inline {\n${declarations(themes)}\n}\n`
  return { tokens, variables, darkVariables, css, json: JSON.stringify(tokens, null, 2), tailwindV3, tailwindV4, tailwind: tailwindV3, config: JSON.stringify({ version: 1, config: input }, null, 2), contrast: { light: tokenContrast(input.text, input.surface), dark: input.includeDarkMode ? tokenContrast(input.darkText, input.darkSurface, '#101612') : null, brand: tokenContrast('#ffffff', input.brand) } }
}
