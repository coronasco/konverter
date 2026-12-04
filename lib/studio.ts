import { trackEvent } from './analytics'

export const byteLength = (text: string) => new TextEncoder().encode(text).byteLength
export const formatBytes = (bytes: number) => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`

export async function copyText(text: string, toolId: string, format: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(text)
    trackEvent('copy_output', { tool_id: toolId, output_format: format })
    return true
  } catch {
    trackEvent('tool_error', { tool_id: toolId, error_code: 'clipboard_denied' })
    return false
  }
}

export function downloadBlob(blob: Blob, filename: string, toolId: string, format: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename.replace(/[\\/\u0000-\u001f]/g, '_')
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Safari needs the URL alive until the download navigation has started.
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
  trackEvent('export_download', { tool_id: toolId, output_format: format })
}
