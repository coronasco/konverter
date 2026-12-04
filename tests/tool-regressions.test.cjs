require('./load-ts.cjs')
const test = require('node:test')
const assert = require('node:assert/strict')
const yaml = require('js-yaml')
const { encodeBase64Text, decodeBase64Text, jsonToYaml, minifyCssSafely, escapeWifiValue, normalizeHttpUrl } = require('../lib/tool-transformations.ts')
const { generateSecurePassword, secureRandomIndex } = require('../lib/password-utils.ts')

test('UTF-8 Base64 round trips Romanian, CJK, emoji and whitespace', () => {
  for (const text of ['Bună ziua! 你好 👩🏽‍💻', '  \n\t', '', 'café'.repeat(10000)]) {
    assert.equal(decodeBase64Text(encodeBase64Text(text)), text)
    assert.equal(encodeBase64Text(text), Buffer.from(text).toString('base64'))
  }
})

test('Base64 accepts data URLs and URL-safe alphabet but rejects binary/invalid text', () => {
  assert.equal(decodeBase64Text('data:text/plain;base64,Y2Fmw6k='), 'café')
  assert.equal(decodeBase64Text(encodeBase64Text('😀').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')), '😀')
  assert.throws(() => decodeBase64Text('a'), /Invalid Base64/)
  assert.throws(() => decodeBase64Text('/w=='), /binary data/)
  assert.throws(() => decodeBase64Text('%%%'))
})

test('JSON to YAML round trips scalar roots, nested arrays, empty collections and special strings', () => {
  for (const value of [null, true, 123, 'yes', [], {}, [[], {}, null], {
    'special:key': 'false', date: '2026-12-04', words: 'hello: world # comment',
    multiline: 'line 1\nline 2', nested: [{ text: 'a"b', arr: [1, [2, 3], {}] }],
  }]) assert.deepEqual(yaml.load(jsonToYaml(value)), value)
})

test('CSS retains calc arithmetic, descendant selectors, strings and data URLs', () => {
  const input = '.outer :is(.a, .b) { width: calc(100% - 2rem); content: "a  +  b /* literal */"; background: url("data:image/svg+xml,<svg x=\'a b\'></svg>"); --size: 1  2; }'
  const output = minifyCssSafely(input)
  assert.match(output, /\.outer :is\(\.a, \.b\)/)
  assert.match(output, /calc\(100% - 2rem\)/)
  assert.ok(output.includes('"a  +  b /* literal */"'))
  assert.ok(output.includes('url("data:image/svg+xml,<svg x=\'a b\'></svg>")'))
  assert.ok(output.includes('--size: 1 2;'))
})

test('CSS preserves token-separating comments, licence comments and escaped selector whitespace', () => {
  assert.ok(minifyCssSafely('a/**/b { color: red; }').startsWith('a/**/b'))
  assert.ok(minifyCssSafely('/*! licence */\n.a { color: red; }').includes('/*! licence */'))
  assert.ok(minifyCssSafely(String.raw`.\31 23 { color: red; }`).includes(String.raw`.\31 23`))
})

test('CSS rejects incomplete structures without emitting partial output', () => {
  for (const value of ['a { color: red', 'a{width:calc(10px;}', 'a {content:"x}', 'a {/* nope', 'a[href="x" {color:red}']) assert.throws(() => minifyCssSafely(value))
})

test('Passwords use selected groups, exclusions, valid length and contain no accidental spaces', () => {
  const options = { length: 16, includeUppercase: true, includeLowercase: true, includeNumbers: true, includeSymbols: true, excludeSimilar: true, excludeAmbiguous: true }
  for (let index = 0; index < 30; index++) {
    const password = generateSecurePassword(options)
    assert.equal(password.length, 16)
    assert.match(password, /[A-Z]/)
    assert.match(password, /[a-z]/)
    assert.match(password, /[0-9]/)
    assert.match(password, /[^A-Za-z0-9]/)
    assert.doesNotMatch(password, /[\s il1Lo0O{}[\]()/\\'"`~,;:.<>]/)
  }
  assert.throws(() => generateSecurePassword({ ...options, length: 0 }))
  assert.throws(() => generateSecurePassword({ ...options, includeUppercase: false, includeLowercase: false, includeNumbers: false, includeSymbols: false }), /Select/)
})

test('Random character selection rejects the biased high tail', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  let calls = 0
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues(bytes) { bytes[0] = [255, 254, 19][calls++]; return bytes } } })
  try { assert.equal(secureRandomIndex(10), 9); assert.equal(calls, 3) }
  finally { Object.defineProperty(globalThis, 'crypto', original) }
})

test('Wi-Fi QR strings escape separators, quotes and backslashes', () => {
  assert.equal(escapeWifiValue('Guest;network:a,b"c\\d'), 'Guest\\;network\\:a\\,b\\"c\\\\d')
})

test('Short links permit only HTTP(S) without embedded credentials', () => {
  assert.equal(normalizeHttpUrl(' https://example.com/a?q=b '), 'https://example.com/a?q=b')
  for (const value of ['javascript:alert(1)', 'data:text/html,test', 'https://user:pass@example.com', 'not a URL']) assert.throws(() => normalizeHttpUrl(value))
})
