export const MAX_IMAGE_BYTES = 20 * 1024 * 1024
export const MAX_IMAGE_PIXELS = 24_000_000
export const MAX_IMAGE_DIMENSION = 8192
export type ImageFormat = 'image/png' | 'image/jpeg' | 'image/webp'

/** Detect the file contents, rather than trusting its extension or declared MIME type. */
export function detectImageFormat(bytes: Uint8Array): ImageFormat {
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp'
  throw new Error('Choose a PNG, JPG or WebP image. Renaming a file does not convert it.')
}

export function validateImageDimensions(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Width and height must be positive whole numbers.')
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
    throw new Error('Use an image up to 24 megapixels, with each side no larger than 8,192 pixels.')
  }
}

export function resizeWithAspect(value: number, axis: 'width' | 'height', originalWidth: number, originalHeight: number) {
  if (axis === 'width') return { width: value, height: Math.max(1, Math.round(value * originalHeight / originalWidth)) }
  return { width: Math.max(1, Math.round(value * originalWidth / originalHeight)), height: value }
}

export function imageFilename(sourceName: string, type: ImageFormat): string {
  const stem = sourceName.replace(/\.[^.]*$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim() || 'image'
  return `${stem}-converted.${type === 'image/jpeg' ? 'jpg' : type.split('/')[1]}`
}

export function formatFileSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
