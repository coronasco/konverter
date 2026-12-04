import test from 'node:test'
import assert from 'node:assert/strict'
import { detectImageFormat, imageFilename, resizeWithAspect, validateImageDimensions } from '../lib/image-conversion.ts'
import { transformUrl } from '../lib/url-encoding.ts'

test('component encoding round-trips Unicode, emoji and structural characters', () => {
  const text = 'café & tea / ☕?x=1+#'
  const encoded = transformUrl(text, 'component', 'encode')
  assert.equal(encoded, 'caf%C3%A9%20%26%20tea%20%2F%20%E2%98%95%3Fx%3D1%2B%23')
  assert.equal(transformUrl(encoded, 'component', 'decode'), text)
})

test('complete URL mode preserves syntax while component mode escapes it', () => {
  assert.equal(transformUrl('https://example.com/a b?q=café#end', 'uri', 'encode'), 'https://example.com/a%20b?q=caf%C3%A9#end')
  assert.equal(transformUrl('%2F%3F%26%3D%23', 'uri', 'decode'), '%2F%3F%26%3D%23')
  assert.equal(transformUrl('%2F%3F%26%3D%23', 'component', 'decode'), '/?&=#')
})

test('form decoding distinguishes plus spaces from encoded literal plus', () => {
  assert.equal(transformUrl('a+b%2Bc', 'component', 'decode'), 'a+b+c')
  assert.equal(transformUrl('a+b%2Bc', 'component', 'decode', true), 'a b+c')
  assert.equal(transformUrl('https://example.com/?q=a+b', 'uri', 'decode', true), 'https://example.com/?q=a+b')
})

test('malformed percent escapes and invalid Unicode are rejected', () => {
  for (const bad of ['%', '%2', '%ZZ', '%FF', '%C0%AF', '%E2%98']) assert.throws(() => transformUrl(bad, 'component', 'decode'), /Cannot decode/)
  assert.throws(() => transformUrl('\uD800', 'component', 'encode'), /incomplete Unicode/)
  assert.throws(() => transformUrl('a'.repeat(200_001), 'component', 'encode'), /200,000/)
  assert.equal(transformUrl('a'.repeat(200_000), 'component', 'encode').length, 200_000)
})

test('image signatures detect actual PNG, JPG and WebP content', () => {
  assert.equal(detectImageFormat(Uint8Array.from([137,80,78,71,13,10,26,10])), 'image/png')
  assert.equal(detectImageFormat(Uint8Array.from([255,216,255,224])), 'image/jpeg')
  assert.equal(detectImageFormat(new TextEncoder().encode('RIFF1234WEBPVP8 ')), 'image/webp')
  assert.throws(() => detectImageFormat(new TextEncoder().encode('<svg>not a PNG</svg>')), /Choose a PNG/)
  assert.throws(() => detectImageFormat(new Uint8Array()), /Choose a PNG/)
})

test('image dimension guard rejects excessive allocations and invalid input', () => {
  assert.doesNotThrow(() => validateImageDimensions(6000, 4000))
  assert.doesNotThrow(() => validateImageDimensions(8192, 1))
  for (const [w, h] of [[6001, 4000], [8193, 1], [1, 8193], [0, 1], [-1, 1], [2.5, 1], [NaN, 1], [Infinity, 1]]) assert.throws(() => validateImageDimensions(w, h))
})

test('resizing keeps source proportions and at least one pixel on the other axis', () => {
  assert.deepEqual(resizeWithAspect(320, 'width', 640, 480), { width: 320, height: 240 })
  assert.deepEqual(resizeWithAspect(100, 'height', 640, 480), { width: 133, height: 100 })
  assert.deepEqual(resizeWithAspect(1, 'width', 8192, 1), { width: 1, height: 1 })
})

test('download extensions follow the output format, with safe filenames', () => {
  assert.equal(imageFilename('photo.webp', 'image/jpeg'), 'photo-converted.jpg')
  assert.equal(imageFilename('photo.jpg', 'image/png'), 'photo-converted.png')
  assert.equal(imageFilename('my.photo.png', 'image/webp'), 'my.photo-converted.webp')
  assert.equal(imageFilename('../image?.jpg', 'image/png'), '..-image--converted.png')
})
