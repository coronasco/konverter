import { contrastRatio, luminance } from './color-engine'

export type QrKind = 'url' | 'text' | 'email' | 'phone' | 'wifi'
export interface QrInput {
  type: QrKind
  content: string
  email?: string
  subject?: string
  body?: string
  phone?: string
  ssid?: string
  password?: string
  encryption?: 'WPA' | 'WEP' | 'nopass'
  hidden?: boolean
}
export interface QrOptions { size: number; margin: number; foreground: string; background: string; errorCorrection: 'L' | 'M' | 'Q' | 'H' }
export const DEFAULT_QR_OPTIONS: QrOptions = { size: 512, margin: 4, foreground: '#17211c', background: '#ffffff', errorCorrection: 'M' }
export function escapeWifi(value: string): string { return value.replace(/[\\;:,\"]/g, '\\$&') }

export function buildQrPayload(input: QrInput): string {
  let payload: string
  switch (input.type) {
    case 'url': {
      payload = input.content.trim()
      let parsed: URL
      try { parsed = new URL(payload) } catch { throw new Error('Enter a complete HTTP or HTTPS URL.') }
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Use an HTTP or HTTPS URL without embedded credentials.')
      break
    }
    case 'text': payload = input.content; break
    case 'email': {
      const email = (input.email || '').trim()
      if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) throw new Error('Enter a valid email address.')
      const query = [input.subject ? `subject=${encodeURIComponent(input.subject)}` : '', input.body ? `body=${encodeURIComponent(input.body)}` : ''].filter(Boolean).join('&')
      payload = `mailto:${encodeURIComponent(email).replace(/%40/g, '@')}${query ? `?${query}` : ''}`
      break
    }
    case 'phone': {
      const phone = (input.phone || '').trim()
      if (!/^\+?[\d ().-]{3,30}$/.test(phone) || !/\d/.test(phone)) throw new Error('Enter a valid phone number, including its country code if needed.')
      payload = `tel:${phone.replace(/[ ().-]/g, '')}`
      break
    }
    case 'wifi': {
      if (!input.ssid?.trim()) throw new Error('Enter the Wi-Fi network name.')
      const encryption = input.encryption || 'WPA'
      if (!['WPA', 'WEP', 'nopass'].includes(encryption)) throw new Error('Choose a supported Wi-Fi security type.')
      if (encryption !== 'nopass' && !input.password) throw new Error('Enter the Wi-Fi password or select an open network.')
      payload = `WIFI:T:${encryption};S:${escapeWifi(input.ssid)};P:${encryption === 'nopass' ? '' : escapeWifi(input.password || '')};${input.hidden ? 'H:true;' : ''};`
      break
    }
    default: throw new Error('Choose a QR content type.')
  }
  if (!payload.length) throw new Error('Enter content to generate a QR code.')
  if (new TextEncoder().encode(payload).length > 2900) throw new Error('This content is too large for a QR code. Shorten it and try again.')
  return payload
}

export function validateQrOptions(options: QrOptions): void {
  if (!Number.isInteger(options.size) || options.size < 128 || options.size > 2048) throw new Error('Choose an integer size from 128 to 2048 pixels.')
  if (!Number.isInteger(options.margin) || options.margin < 4 || options.margin > 16) throw new Error('Use a quiet zone of 4 to 16 modules.')
  if (!['L', 'M', 'Q', 'H'].includes(options.errorCorrection)) throw new Error('Choose an error correction level.')
  if (contrastRatio(options.foreground, options.background) < 4.5 || luminance(options.foreground) >= luminance(options.background)) throw new Error('Use dark modules on a light background with contrast of at least 4.5:1.')
}

export async function createQrMatrix(payload: string, options: QrOptions): Promise<{ size: number; data: Uint8Array }> {
  validateQrOptions(options)
  const QRCode = await import('qrcode')
  try {
    const { modules } = QRCode.create(payload, { errorCorrectionLevel: options.errorCorrection })
    if (options.size / (modules.size + options.margin * 2) < 2) throw new Error('Increase the image size: this content needs at least two pixels per QR module.')
    return { size: modules.size, data: Uint8Array.from(modules.data) }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Increase')) throw error
    throw new Error('The content is too large for the selected error correction. Shorten it or choose a lower correction level.')
  }
}

export function qrSvg(matrix: { size: number; data: Uint8Array }, options: QrOptions, logo?: { dataUrl: string; size: number; shape: 'round' | 'square' | 'original'; width: number; height: number }): string {
  validateQrOptions(options)
  if (logo && (!Number.isFinite(logo.size) || logo.size < 8 || logo.size > 18 || !Number.isFinite(logo.width) || !Number.isFinite(logo.height) || logo.width <= 0 || logo.height <= 0 || !['round', 'square', 'original'].includes(logo.shape))) throw new Error('Use a valid logo between 8% and 18% of the QR width.')
  const total = matrix.size + options.margin * 2
  let path = ''
  for (let y = 0; y < matrix.size; y++) for (let x = 0; x < matrix.size; x++) if (matrix.data[y * matrix.size + x]) path += `M${x + options.margin} ${y + options.margin}h1v1h-1z`
  let image = ''
  if (logo) {
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logo.dataUrl)) throw new Error('Only locally decoded PNG logo data can be embedded.')
    const side = total * logo.size / 100, x = (total - side) / 2, pad = total * 0.008
    const fit = Math.min(side / logo.width, side / logo.height), w = logo.width * fit, h = logo.height * fit
    const shape = logo.shape === 'round' ? `<circle cx="${total / 2}" cy="${total / 2}" r="${side / 2}"/>` : `<rect x="${x}" y="${x}" width="${side}" height="${side}"/>`
    image = `<rect x="${x - pad}" y="${x - pad}" width="${side + pad * 2}" height="${side + pad * 2}" fill="${options.background}"/><defs><clipPath id="logo-clip">${shape}</clipPath></defs><image href="${logo.dataUrl}" x="${(total - w) / 2}" y="${(total - h) / 2}" width="${w}" height="${h}"${logo.shape === 'original' ? '' : ' clip-path="url(#logo-clip)"'}/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${options.size}" height="${options.size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${options.background}"/><path d="${path}" fill="${options.foreground}"/>${image}</svg>`
}
