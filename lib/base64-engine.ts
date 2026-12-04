export type Base64Variant = 'standard' | 'url'
export const BASE64_MAX_BYTES = 8 * 1024 * 1024

export function encodeBytes(bytes: Uint8Array, variant: Base64Variant = 'standard'): string {
  if (bytes.length > BASE64_MAX_BYTES) throw new Error('Files are limited to 8 MB.')
  const chunks: string[] = []
  for (let i = 0; i < bytes.length; i += 0x8000) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)))
  const result = btoa(chunks.join(''))
  return variant === 'url' ? result.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : result
}

export function encodeUtf8(text: string, variant: Base64Variant = 'standard'): string {
  const bytes = new TextEncoder().encode(text)
  if (new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes) !== text) throw new Error('Text contains an incomplete Unicode surrogate. Fix the text or encode the original file as binary.')
  return encodeBytes(bytes, variant)
}

export function decodeBytes(input: string, variant: Base64Variant = 'standard'): { bytes: Uint8Array; declaredMime: string | null } {
  if (input.length > BASE64_MAX_BYTES * 1.5 + 1024) throw new Error('Encoded input exceeds the 8 MB decoded-file limit.')
  let value = input.trim(); let declaredMime: string | null = null
  if (value.startsWith('data:')) {
    const match = /^data:([\w.+-]+\/[\w.+-]+)?(?:;charset=[\w.-]+)?;base64,([\s\S]*)$/.exec(value)
    if (!match) throw new Error('Use a data URI with a valid MIME type and ;base64, marker.')
    if (variant !== 'standard') throw new Error('Data URIs use standard Base64. Select Standard first.')
    declaredMime = match[1] || 'text/plain'; value = match[2]
  }
  value = value.replace(/[\t\n\r ]/g, '')
  const allowed = variant === 'standard' ? /^[A-Za-z0-9+/]*={0,2}$/ : /^[A-Za-z0-9_-]*={0,2}$/
  if (!allowed.test(value)) throw new Error(`Invalid ${variant === 'url' ? 'URL-safe' : 'standard'} Base64 characters or padding.`)
  const body = value.replace(/=+$/, '')
  const padding = value.length - body.length
  if (body.length % 4 === 1 || (variant === 'standard' && value.length % 4 !== 0) || (padding > 0 && value.length % 4 !== 0)) throw new Error('Invalid Base64 length or padding. Standard Base64 requires complete groups of four characters.')
  const padded = body.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - body.length % 4) % 4)
  if (padding && !value.endsWith('='.repeat((4 - body.length % 4) % 4))) throw new Error('Invalid Base64 padding.')
  let binary: string
  try { binary = atob(padded) } catch { throw new Error('Invalid Base64 data.') }
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  if (bytes.length > BASE64_MAX_BYTES) throw new Error('Decoded files are limited to 8 MB.')
  const canonical = encodeBytes(bytes, variant).replace(/=+$/, '')
  if (canonical !== body) throw new Error('Non-canonical Base64: unused padding bits must be zero.')
  return { bytes, declaredMime }
}

export function decodeUtf8(input: string, variant: Base64Variant = 'standard'): string {
  const { bytes } = decodeBytes(input, variant)
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
  catch { throw new Error('The decoded bytes are not valid UTF-8. Choose File / binary to download them unchanged.') }
}

export function sniffBinary(bytes: Uint8Array): { mime: string; extension: string } {
  const prefix = String.fromCharCode(...bytes.slice(0, 12))
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return { mime: 'image/png', extension: 'png' }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return { mime: 'image/jpeg', extension: 'jpg' }
  if (prefix.startsWith('GIF87a') || prefix.startsWith('GIF89a')) return { mime: 'image/gif', extension: 'gif' }
  if (prefix.startsWith('RIFF') && prefix.slice(8, 12) === 'WEBP') return { mime: 'image/webp', extension: 'webp' }
  if (prefix.startsWith('%PDF-')) return { mime: 'application/pdf', extension: 'pdf' }
  if (bytes[0] === 80 && bytes[1] === 75 && ((bytes[2] === 3 && bytes[3] === 4) || (bytes[2] === 5 && bytes[3] === 6) || (bytes[2] === 7 && bytes[3] === 8))) return { mime: 'application/zip', extension: 'zip' }
  return { mime: 'application/octet-stream', extension: 'bin' }
}
