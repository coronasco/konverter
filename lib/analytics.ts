import { toolCatalog } from './tool-catalog'

export type AnalyticsEvent = 'tool_view' | 'tool_start' | 'conversion_success' | 'copy_output' | 'export_download' | 'tool_error' | 'support_click'
export type Consent = { analytics: boolean; ads: boolean }
export const CONSENT_KEY = 'konverter-consent-v1'
export const ANALYTICS_ID = 'G-X53DYH5BFR'
export const ADSENSE_ID = 'ca-pub-7278381785440044'
const events = new Set<AnalyticsEvent>(['tool_view', 'tool_start', 'conversion_success', 'copy_output', 'export_download', 'tool_error', 'support_click'])
const allowed: Record<string, Set<string>> = {
  tool_id: new Set(toolCatalog.map(tool => tool.id)),
  action: new Set(['view', 'convert', 'format', 'minify', 'validate', 'generate', 'extract', 'encode', 'decode', 'upload', 'example', 'copy', 'download', 'export', 'start', 'pause', 'resume', 'stop', 'edit', 'import', 'backup', 'shorten', 'support', 'optimize', 'yaml', 'sort', 'reset', 'palette', 'tokens', 'css', 'json', 'react', 'vue', 'sprite']),
  output_format: new Set(['svg', 'css', 'base64', 'jsx', 'tsx', 'react', 'vue', 'sprite', 'png', 'jpeg', 'jpg', 'webp', 'pdf', 'ico', 'zip', 'json', 'yaml', 'yml', 'text', 'txt', 'binary', 'csv', 'url', 'password', 'html', 'tailwind-v3', 'tailwind-v4', 'manifest']),
  input_kind: new Set(['text', 'file', 'example', 'svg', 'image', 'binary', 'url', 'configuration', 'manual', 'legacy']),
  size_bucket: new Set(['empty', 'under_1kb', '1kb_100kb', '100kb_1mb', 'over_1mb']),
  duration_bucket: new Set(['under_100ms', '100ms_1s', '1s_5s', 'over_5s']),
  error_code: new Set(['invalid_input', 'invalid_file', 'too_large', 'conversion_failed', 'clipboard_denied', 'export_failed', 'provider_error', 'provider_timeout', 'rate_limited', 'storage_unavailable', 'storage_corrupt', 'conflict', 'unsupported', 'capacity', 'unknown']),
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function sanitizeEventParams(params: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(params).filter(([key, value]) => Object.hasOwn(allowed, key) && typeof value === 'string' && allowed[key].has(value))) as Record<string, string>
}

export function safePageLocation(pathname: string) {
  const safePath = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(pathname) ? pathname : '/404'
  return `${typeof window === 'undefined' ? 'https://www.konverter-online.com' : window.location.origin}${safePath}`
}

export function readConsent(): Consent | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null')
    if (stored && typeof stored.analytics === 'boolean' && typeof stored.ads === 'boolean') return stored
  } catch { /* A missing/corrupt consent choice never opts someone in. */ }
  return null
}

export function isProductionHost() {
  return typeof window !== 'undefined' && window.location.hostname === 'www.konverter-online.com' && process.env.NEXT_PUBLIC_DEPLOY_ENV !== 'preview'
}

export function trackEvent(name: AnalyticsEvent, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined' || !events.has(name)) return
  const safe = sanitizeEventParams(params)
  // A local CustomEvent is observable by the QA harness. It never contains user input.
  window.dispatchEvent(new CustomEvent('konverter:analytics', { detail: { name, params: safe } }))
  if (isProductionHost() && readConsent()?.analytics && window.gtag) window.gtag('event', name, { ...safe, page_location: safePageLocation(window.location.pathname) })
}

export function sizeBucket(bytes: number) {
  return bytes === 0 ? 'empty' : bytes < 1024 ? 'under_1kb' : bytes < 102400 ? '1kb_100kb' : bytes < 1048576 ? '100kb_1mb' : 'over_1mb'
}
