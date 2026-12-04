/** Optimization is pure string processing; large SVGs never run SVGO on the UI thread. */
export function optimizeSvgJob(source: string, precision?: number, signal?: AbortSignal): Promise<string> {
  signal?.throwIfAborted()
  if (typeof Worker === 'undefined') return Promise.reject(new Error('This browser cannot start local SVG optimization. Turn off Optimize to convert the SVG safely.'))
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./svg-optimize-worker.ts', import.meta.url), { type: 'module' })
    const cleanup = () => { worker.terminate(); signal?.removeEventListener('abort', abort) }
    const abort = () => { cleanup(); reject(new DOMException('SVG conversion cancelled.', 'AbortError')) }
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (event: MessageEvent<{ result?: string; error?: string }>) => {
      cleanup()
      if (event.data.error || typeof event.data.result !== 'string') reject(new Error(event.data.error || 'SVG optimization did not return a result.'))
      else resolve(event.data.result)
    }
    worker.onerror = () => { cleanup(); reject(new Error('Local SVG optimization could not start. Reload the page or turn off Optimize to convert safely.')) }
    worker.postMessage({ source, precision })
  })
}
