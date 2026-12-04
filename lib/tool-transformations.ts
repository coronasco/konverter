/** UTF-8 Base64, including emoji and non-Latin text. */
export function encodeBase64Text(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
  return btoa(binary)
}

export function decodeBase64Text(value: string): string {
  const input = value.trim().replace(/^data:[^,]*;base64,/i, '').replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(input) || input.length % 4 === 1) {
    throw new Error('Invalid Base64. Paste an encoded string or a Base64 data URL.')
  }
  const binary = atob(input)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0)))
  } catch {
    throw new Error('This Base64 contains binary data, not UTF-8 text. Use a file decoder for images or other binary files.')
  }
}

/** Quote all YAML strings/keys so dates, booleans, colons and newlines stay strings. */
export function jsonToYaml(value: unknown, depth = 0): string {
  const indent = '  '.repeat(depth)
  if (Array.isArray(value)) {
    if (!value.length) return `${indent}[]\n`
    return value.map(item => isContainer(item)
      ? `${indent}-\n${jsonToYaml(item, depth + 1)}`
      : `${indent}- ${yamlScalar(item)}\n`).join('')
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
    if (!entries.length) return `${indent}{}\n`
    return entries.map(([key, item]) => isContainer(item)
      ? `${indent}${JSON.stringify(key)}:\n${jsonToYaml(item, depth + 1)}`
      : `${indent}${JSON.stringify(key)}: ${yamlScalar(item)}\n`).join('')
  }
  return `${indent}${yamlScalar(value)}\n`
}

function isContainer(value: unknown): boolean {
  return value !== null && typeof value === 'object' && Object.keys(value).length > 0
}

function yamlScalar(value: unknown): string {
  return JSON.stringify(value) ?? 'null'
}

/** Conservative lexer: never rewrite strings, escapes, math, selectors, or custom properties. */
export function minifyCssSafely(input: string): string {
  let result = ''
  let quote = ''
  let pendingSpace = false
  let parentheses = 0
  let braces = 0
  let brackets = 0
  for (let index = 0; index < input.length; index++) {
    const char = input[index]
    const next = input[index + 1]
    if (quote) {
      result += char
      if (char === '\\') result += input[++index] ?? ''
      else if (char === quote) quote = ''
      continue
    }
    if (char === '\\') {
      if (pendingSpace && result) result += ' '
      pendingSpace = false
      result += char + (input[++index] ?? '')
      // CSS hex escapes can end in significant whitespace; preserve that terminator.
      if (/[0-9a-f]/i.test(input[index] ?? '')) {
        let length = 1
        while (length < 6 && /[0-9a-f]/i.test(input[index + 1] ?? '') && input[index + 1]) {
          result += input[++index]
          length++
        }
        if (/\s/.test(input[index + 1] ?? '') && input[index + 1]) result += input[++index]
      }
      continue
    }
    if (char === '/' && next === '*') {
      const end = input.indexOf('*/', index + 2)
      if (end < 0) throw new Error('Unclosed CSS comment.')
      // Preserve licence comments and token boundaries such as a/**/b.
      if (input[index + 2] === '!') {
        if (pendingSpace && result) result += ' '
        result += input.slice(index, end + 2)
        pendingSpace = false
      } else if (result && !/[\s{;:,]/.test(result.at(-1)!)) {
        // A CSS comment can separate tokens without creating a descendant combinator.
        result += '/**/'
      }
      index = end + 1
      continue
    }
    if (/\s/.test(char)) {
      pendingSpace = true
      continue
    }
    // Whitespace within values can affect custom-property substitution. Preserve one
    // space except directly around braces and semicolons outside parentheses.
    if (pendingSpace && result && (parentheses > 0 || !/[{};]/.test(char)) && !/[{;]/.test(result.at(-1)!)) result += ' '
    pendingSpace = false
    if (char === '"' || char === "'") quote = char
    else if (char === '(') parentheses++
    else if (char === ')') {
      if (--parentheses < 0) throw new Error('Unexpected closing parenthesis in CSS.')
    } else if (parentheses === 0 && char === '[') brackets++
    else if (parentheses === 0 && char === ']') {
      if (--brackets < 0) throw new Error('Unexpected closing bracket in CSS.')
    } else if (parentheses === 0 && char === '{') braces++
    else if (parentheses === 0 && char === '}') {
      if (--braces < 0) throw new Error('Unexpected closing brace in CSS.')
    }
    result += char
  }
  if (quote || parentheses || braces || brackets) throw new Error('Incomplete CSS: check quotes, parentheses, brackets and braces.')
  return result.trim()
}

export function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1')
}

export function normalizeHttpUrl(value: string): string {
  const url = new URL(value.trim())
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use an http:// or https:// URL without embedded login details.')
  }
  return url.href
}
