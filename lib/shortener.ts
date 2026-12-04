export class ShortenerError extends Error {
  constructor(public code: 'invalid_url' | 'timeout' | 'rate_limit' | 'provider_unavailable' | 'invalid_response', message: string, public status = 502) { super(message); this.name = 'ShortenerError' }
}
export function normalizeHttpUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 8192) throw new ShortenerError('invalid_url', 'Enter a URL no longer than 8,192 characters.', 400)
  const text = value.trim()
  let url: URL
  try { url = new URL(text) } catch { throw new ShortenerError('invalid_url', 'Enter a complete HTTP or HTTPS URL.', 400) }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || /[\u0000-\u0020\u007f]/.test(text)) throw new ShortenerError('invalid_url', 'Use an HTTP or HTTPS URL without spaces or embedded credentials.', 400)
  return text
}

export async function shortenUrl(value: unknown, fetcher: typeof fetch = fetch, timeout = 10000): Promise<string> {
  const destination = normalizeHttpUrl(value)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetcher(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(destination)}`, { signal: controller.signal, cache: 'no-store', headers: { Accept: 'text/plain' } })
    if (response.status === 429) throw new ShortenerError('rate_limit', 'TinyURL is rate limiting requests. Please try again later.', 429)
    if (!response.ok) throw new ShortenerError('provider_unavailable', 'TinyURL is temporarily unavailable. Your original URL has been kept.')
    const result = (await response.text()).trim()
    let short: URL
    try { short = new URL(result) } catch { throw new ShortenerError('invalid_response', 'TinyURL did not return a valid short link. Please try again later.') }
    if (short.protocol !== 'https:' || !['tinyurl.com', 'www.tinyurl.com'].includes(short.hostname) || short.username || short.password || !/^\/[A-Za-z0-9_-]+$/.test(short.pathname) || short.search || short.hash) throw new ShortenerError('invalid_response', 'TinyURL did not return a valid short link. Please try again later.')
    return result
  } catch (error) {
    if (error instanceof ShortenerError) throw error
    if (controller.signal.aborted) throw new ShortenerError('timeout', 'TinyURL took too long to respond. Please try again.', 504)
    throw new ShortenerError('provider_unavailable', 'Could not reach TinyURL. Please try again when the service is available.')
  } finally { clearTimeout(timer) }
}
