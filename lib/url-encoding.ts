export type UrlEncodingMode = 'component' | 'uri'
export type UrlEncodingAction = 'encode' | 'decode'

export function transformUrl(value: string, mode: UrlEncodingMode, action: UrlEncodingAction, plusAsSpace = false): string {
  if (value.length > 200_000) throw new Error('Use up to 200,000 characters at a time.')
  const input = action === 'decode' && mode === 'component' && plusAsSpace ? value.replace(/\+/g, ' ') : value
  try {
    if (action === 'encode') return mode === 'component' ? encodeURIComponent(input) : encodeURI(input)
    return mode === 'component' ? decodeURIComponent(input) : decodeURI(input)
  } catch {
    throw new Error(action === 'decode'
      ? 'Cannot decode this value. Check for incomplete percent escapes (such as %2) or invalid UTF-8 bytes.'
      : 'Cannot encode this text. It contains an incomplete Unicode character. Remove it and try again.')
  }
}
