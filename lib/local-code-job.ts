import type { CodeDataJob } from './code-data-worker'

/** One cancellable local worker per operation. User input never leaves the browser. */
export function runCodeJob<T>(job: CodeDataJob, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Operation cancelled.', 'AbortError')); return }
    const worker = new Worker(new URL('./code-data-worker.ts', import.meta.url), { type: 'module' })
    const cleanup = () => { worker.terminate(); signal?.removeEventListener('abort', abort) }
    const abort = () => { cleanup(); reject(new DOMException('Operation cancelled.', 'AbortError')) }
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (event: MessageEvent<{ result?: T; error?: string }>) => {
      cleanup()
      if (event.data.error) reject(new Error(event.data.error))
      else resolve(event.data.result as T)
    }
    worker.onerror = () => { cleanup(); reject(new Error('The local processing worker could not start. Reload the page and try again.')) }
    worker.postMessage(job)
  })
}
