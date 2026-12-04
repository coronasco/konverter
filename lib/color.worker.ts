import { extractPalette } from './color-engine'

self.onmessage = (event: MessageEvent<{ pixels: Uint8ClampedArray; count: number; matte: [number, number, number] }>) => {
  try { self.postMessage({ colors: extractPalette(event.data.pixels, event.data.count, event.data.matte) }) }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'The image could not be processed.' }) }
}
