import { processJson, type JsonAction } from './json-engine'
import { processCss } from './css-engine'
import { decodeBytes, decodeUtf8, encodeBytes, encodeUtf8, sniffBinary, type Base64Variant } from './base64-engine'

type Job = { kind: 'json'; input: string; action: JsonAction; options: { indent?: number; sortKeys?: boolean } }
  | { kind: 'css'; input: string; options: { prefix?: boolean } }
  | { kind: 'base64'; input: string | Uint8Array; action: 'encode' | 'decode'; options: { variant: Base64Variant; binary: boolean; dataUri: boolean; mime: string } }

self.onmessage = async (event: MessageEvent<Job>) => {
  try {
    const job = event.data
    let result: unknown
    if (job.kind === 'json') result = processJson(job.input, job.action, job.options)
    else if (job.kind === 'css') result = await processCss(job.input, job.options)
    else if (job.action === 'encode') {
      const value = typeof job.input === 'string' ? encodeUtf8(job.input, job.options.variant) : encodeBytes(job.input, job.options.variant)
      result = { text: job.options.dataUri ? `data:${job.options.mime};base64,${value}` : value, bytes: null, mime: 'text/plain', extension: 'txt' }
    } else if (job.options.binary) {
      const { bytes } = decodeBytes(job.input as string, job.options.variant)
      result = { text: '', bytes, ...sniffBinary(bytes) }
    } else result = { text: decodeUtf8(job.input as string, job.options.variant), bytes: null, mime: 'text/plain;charset=utf-8', extension: 'txt' }
    self.postMessage({ result })
  } catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'The local operation could not complete.' }) }
}

export type { Job as CodeDataJob }
