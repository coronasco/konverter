export interface ExtractedColor {
  hex: string
  rgb: string
  hsl: string
  percentage: number
  channels: [number, number, number]
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}

export function rgbToHsl(r: number, g: number, b: number): string {
  const [red, green, blue] = [r, g, b].map(v => v / 255)
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue)
  const delta = max - min, lightness = (max + min) / 2
  let hue = 0
  if (delta) {
    if (max === red) hue = ((green - blue) / delta) % 6
    else if (max === green) hue = (blue - red) / delta + 2
    else hue = (red - green) / delta + 4
    hue = ((hue * 60) + 360) % 360
  }
  const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0
  return `hsl(${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%)`
}

export function luminance(hex: string): number {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error('Use a six-digit HEX color.')
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const linear = rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** Deterministic weighted median-cut. Transparent pixels are ignored;
 * partially transparent pixels are composited onto the selected matte first. */
export function extractPalette(pixels: Uint8ClampedArray | Uint8Array, count = 6, matte: [number, number, number] = [255, 255, 255]): ExtractedColor[] {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new Error('Choose between 1 and 12 colors.')
  if (pixels.length % 4) throw new Error('Invalid RGBA pixels.')
  type Point = { rgb: [number, number, number]; n: number }
  const histogram = new Map<number, Point>()
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255
    if (!alpha) continue
    const rgb = [0, 1, 2].map(c => Math.round(pixels[i + c] * alpha + matte[c] * (1 - alpha))) as [number, number, number]
    const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    const existing = histogram.get(key)
    if (existing) existing.n++
    else histogram.set(key, { rgb, n: 1 })
  }
  if (!histogram.size) throw new Error('This image is fully transparent. There are no visible colors to extract.')
  const boxes: Point[][] = [[...histogram.values()].sort((a, b) => a.rgb[0] - b.rgb[0] || a.rgb[1] - b.rgb[1] || a.rgb[2] - b.rgb[2])]
  const range = (box: Point[]) => [0, 1, 2].map(c => {
    let min = 255, max = 0
    for (const p of box) { min = Math.min(min, p.rgb[c]); max = Math.max(max, p.rgb[c]) }
    return max - min
  })
  while (boxes.length < count) {
    let chosen = -1, score = -1, axis = 0
    boxes.forEach((box, i) => {
      if (box.length < 2) return
      const ranges = range(box), max = Math.max(...ranges)
      const weight = box.reduce((sum, p) => sum + p.n, 0)
      if (max * weight > score) { chosen = i; score = max * weight; axis = ranges.indexOf(max) }
    })
    if (chosen < 0 || score <= 0) break
    const box = boxes[chosen].slice().sort((a, b) => a.rgb[axis] - b.rgb[axis] || a.rgb[0] - b.rgb[0] || a.rgb[1] - b.rgb[1] || a.rgb[2] - b.rgb[2])
    const total = box.reduce((sum, p) => sum + p.n, 0)
    let acc = 0, cut = 1
    for (let i = 0; i < box.length - 1; i++) { acc += box[i].n; cut = i + 1; if (acc >= total / 2) break }
    boxes.splice(chosen, 1, box.slice(0, cut), box.slice(cut))
  }
  const merged = new Map<string, { rgb: [number, number, number]; n: number }>()
  for (const box of boxes) {
    const n = box.reduce((sum, p) => sum + p.n, 0)
    const rgb = [0, 1, 2].map(c => Math.round(box.reduce((sum, p) => sum + p.rgb[c] * p.n, 0) / n)) as [number, number, number]
    const hex = rgbToHex(...rgb), existing = merged.get(hex)
    if (existing) existing.n += n
    else merged.set(hex, { rgb, n })
  }
  const total = [...merged.values()].reduce((sum, p) => sum + p.n, 0)
  return [...merged.entries()].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).map(([hex, { rgb, n }]) => ({
    hex, channels: rgb, rgb: `rgb(${rgb.join(' ')})`, hsl: rgbToHsl(...rgb), percentage: Math.round(n / total * 10000) / 100,
  }))
}

export function paletteCss(colors: ExtractedColor[]): string {
  return `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c.hex};`).join('\n')}\n}\n`
}
