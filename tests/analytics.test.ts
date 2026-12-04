// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONSENT_KEY, isProductionHost, readConsent, safePageLocation, sanitizeEventParams, sizeBucket, trackEvent, type AnalyticsEvent } from '../lib/analytics'

let stored = new Map<string, string>()
const dispatch = vi.fn()
const gtag = vi.fn()
function host(hostname = 'www.konverter-online.com', pathname = '/json-formatter') {
  vi.stubGlobal('window', { location: { hostname, origin: `https://${hostname}`, pathname, search: '?SECRET=private', hash: '#private' }, dispatchEvent: dispatch, gtag })
}
beforeEach(() => {
  stored = new Map()
  dispatch.mockReset(); gtag.mockReset()
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) })
  vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', 'production')
  host()
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('analytics field whitelist', () => {
  it('keeps bounded metadata and drops all raw/password/file/URL/notes keys', () => {
    const clean = sanitizeEventParams({ tool_id: 'json-formatter', action: 'format', output_format: 'json', input_kind: 'text', size_bucket: '1kb_100kb', duration_bucket: '100ms_1s', error_code: 'invalid_input', raw: 'SECRET', text: 'SECRET', password: 'SECRET', url: 'https://private.example/path', file: 'private.svg', file_name: 'private.svg', filename: 'private.svg', project_name: 'private project', notes: 'private notes', payload: 'private payload', clipboard: 'private clipboard', error_message: 'input SECRET failed' })
    expect(clean).toEqual({ tool_id: 'json-formatter', action: 'format', output_format: 'json', input_kind: 'text', size_bucket: '1kb_100kb', duration_bucket: '100ms_1s', error_code: 'invalid_input' })
    expect(JSON.stringify(clean)).not.toContain('private')
    expect(JSON.stringify(clean)).not.toContain('SECRET')
  })
  it('drops invalid values, nested objects and high-cardinality values even under allowed keys', () => {
    expect(sanitizeEventParams({ tool_id: 'private-project', action: 'raw-secret', output_format: '<svg>', input_kind: 123, size_bucket: 65536, duration_bucket: { secret: true }, error_code: 'Error: password=SECRET' })).toEqual({})
  })
  it('handles prototype property names as unrecognized fields without throwing', () => {
    const params = JSON.parse('{"__proto__":"SECRET","constructor":"SECRET","toString":"SECRET","tool_id":"json-formatter"}')
    expect(sanitizeEventParams(params)).toEqual({ tool_id: 'json-formatter' })
    expect(({} as { SECRET?: boolean }).SECRET).toBeUndefined()
  })
  it('rejects unknown runtime event names', () => {
    stored.set(CONSENT_KEY, JSON.stringify({ analytics: true, ads: true }))
    trackEvent('raw_secret_event' as AnalyticsEvent, { tool_id: 'json-formatter' })
    expect(dispatch).not.toHaveBeenCalled(); expect(gtag).not.toHaveBeenCalled()
  })
})

describe('consent and environment isolation', () => {
  it('treats missing, corrupt and malformed consent as denied', () => {
    expect(readConsent()).toBeNull()
    for (const value of ['broken', '{}', 'true', '{"analytics":"true","ads":false}', '{"analytics":true}']) { stored.set(CONSENT_KEY, value); expect(readConsent()).toBeNull() }
    stored.set(CONSENT_KEY, '{"analytics":false,"ads":false}')
    expect(readConsent()).toEqual({ analytics: false, ads: false })
  })
  it('handles inaccessible storage safely', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new DOMException('Denied', 'SecurityError') } })
    expect(readConsent()).toBeNull()
    trackEvent('conversion_success', { tool_id: 'json-formatter', action: 'format' })
    expect(gtag).not.toHaveBeenCalled()
    expect(dispatch).toHaveBeenCalledTimes(1)
  })
  it.each(['localhost', '127.0.0.1', 'konverter-online.com', 'konverter-preview.vercel.app', 'attacker.example'])('does not send GA events from %s even with saved consent', hostname => {
    host(hostname); stored.set(CONSENT_KEY, '{"analytics":true,"ads":true}')
    expect(isProductionHost()).toBe(false)
    trackEvent('tool_view', { tool_id: 'json-formatter' })
    expect(gtag).not.toHaveBeenCalled()
    expect(dispatch).toHaveBeenCalledTimes(1)
  })
  it('keeps preview builds disabled even on the production hostname', () => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', 'preview')
    stored.set(CONSENT_KEY, '{"analytics":true,"ads":true}')
    expect(isProductionHost()).toBe(false)
    trackEvent('tool_view', { tool_id: 'json-formatter' })
    expect(gtag).not.toHaveBeenCalled()
  })
  it('sends only sanitized metadata after explicit production consent', () => {
    stored.set(CONSENT_KEY, '{"analytics":true,"ads":false}')
    trackEvent('conversion_success', { tool_id: 'json-formatter', action: 'format', output_format: 'json', password: 'SECRET' })
    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'conversion_success', { tool_id: 'json-formatter', action: 'format', output_format: 'json', page_location: 'https://www.konverter-online.com/json-formatter' })
    const detail = (dispatch.mock.calls[0][0] as CustomEvent).detail
    expect(detail).toEqual({ name: 'conversion_success', params: { tool_id: 'json-formatter', action: 'format', output_format: 'json' } })
  })
  it('stops future GA events immediately after a saved withdrawal', () => {
    stored.set(CONSENT_KEY, '{"analytics":true,"ads":false}')
    trackEvent('tool_view', { tool_id: 'json-formatter' })
    stored.set(CONSENT_KEY, '{"analytics":false,"ads":false}')
    trackEvent('conversion_success', { tool_id: 'json-formatter', action: 'format' })
    expect(gtag).toHaveBeenCalledTimes(1)
  })
})

describe('page and metric redaction', () => {
  it('excludes query strings, hashes and malformed paths from page_location', () => {
    expect(safePageLocation('/json-formatter')).toBe('https://www.konverter-online.com/json-formatter')
    expect(safePageLocation('/blog/svg-to-jsx-guide')).toBe('https://www.konverter-online.com/blog/svg-to-jsx-guide')
    for (const value of ['/json-formatter?secret=123', '/#private', '/%3Csvg%3E', '//evil.example', '/a/b/c']) expect(safePageLocation(value)).toBe('https://www.konverter-online.com/404')
  })
  it('buckets sizes instead of exposing exact input length', () => {
    expect([0, 1, 1023, 1024, 102399, 102400, 1048575, 1048576].map(sizeBucket)).toEqual(['empty', 'under_1kb', 'under_1kb', '1kb_100kb', '1kb_100kb', '100kb_1mb', '100kb_1mb', 'over_1mb'])
  })
})
