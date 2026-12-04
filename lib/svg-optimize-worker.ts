import { optimizeSvgMarkup } from './svg-optimize'

self.onmessage = async (event: MessageEvent<{ source: string; precision?: number }>) => {
  try { self.postMessage({ result: await optimizeSvgMarkup(event.data.source, event.data.precision) }) }
  catch (failure) { self.postMessage({ error: failure instanceof Error ? failure.message : 'SVG optimization failed.' }) }
}
