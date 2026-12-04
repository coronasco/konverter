import { test, expect, type Page, type Locator } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { parse as parseYaml } from 'yaml'

async function download(page: Page, button: Locator) {
  const pending = page.waitForEvent('download')
  await button.click()
  const result = await pending
  const file = await result.path()
  if (!file) throw new Error('The browser did not produce a downloaded file.')
  return { name: result.suggestedFilename(), bytes: await readFile(file) }
}
async function recordAnalytics(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __testEvents: unknown[] }
    state.__testEvents = []
    window.addEventListener('konverter:analytics', event => state.__testEvents.push((event as CustomEvent).detail))
  })
}
async function events(page: Page) {
  return page.evaluate(() => (window as unknown as { __testEvents: { name: string; params: Record<string, string> }[] }).__testEvents)
}

test('JSON worker preserves exact values and exports real JSON/YAML; errors recover', async ({ page, context, browserName }, testInfo) => {
  await recordAnalytics(page)
  const consoleMessages: string[] = []
  page.on('console', message => consoleMessages.push(message.text()))
  await page.goto('/json-formatter')
  await page.getByRole('button', { name: 'Load example', exact: true }).click()
  expect((await events(page)).filter(event => event.name === 'conversion_success')).toHaveLength(0)
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue(/România/)
  const source = '{"SENSITIVE_TEST_KEY":9007199254740993,"duplicate":1,"duplicate":2,"unicode":"Bună 👋","newline":"a\\nb"}'
  await page.getByLabel('JSON source', { exact: true }).fill(source)
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue(/9007199254740993/)
  const exported = await download(page, page.getByRole('button', { name: 'Download', exact: true }))
  expect(exported.name).toBe('formatted.json')
  const output = exported.bytes.toString('utf8')
  expect(output).toContain('9007199254740993')
  expect(output.match(/"duplicate"/g)).toHaveLength(2)
  // Playwright's clipboard permission names are Chromium-specific. WebKit uses
  // the trusted click below, without stubbing the API or claiming an OS readback.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const clipboardAvailable = await page.evaluate(() => typeof navigator.clipboard?.writeText === 'function')
  if (browserName === 'chromium') expect(clipboardAvailable).toBe(true)
  await page.getByRole('button', { name: 'Copy JSON', exact: true }).click()
  if (clipboardAvailable) {
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible()
    if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(output)
    else testInfo.annotations.push({ type: 'clipboard-verification', description: 'Actual clipboard write and resolved success UI verified; independent clipboard readback is verified by the Chromium project.' })
    expect((await events(page)).filter(event => event.name === 'copy_output')).toHaveLength(1)
  } else {
    await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('Clipboard access was denied')
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toHaveCount(0)
    expect((await events(page)).filter(event => event.name === 'copy_output')).toHaveLength(0)
    testInfo.annotations.push({ type: 'clipboard-unavailable', description: 'This browser does not expose Clipboard.writeText. The explicit error path was verified; successful copy was not verified here.' })
  }
  await page.getByRole('button', { name: 'JSON → YAML', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('prevent data loss')
  await page.getByLabel('JSON source', { exact: true }).fill('{\n "bad":\n}')
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('line 3')
  await page.getByLabel('JSON source', { exact: true }).fill('{"quote":"yes: no","emoji":"👋","array":[false,null]}')
  await page.getByRole('button', { name: 'JSON → YAML', exact: true }).click()
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue(/emoji:/)
  const yaml = await download(page, page.getByRole('button', { name: 'Download', exact: true }))
  expect(yaml.name).toBe('formatted.yaml')
  expect(parseYaml(yaml.bytes.toString('utf8'))).toEqual({ quote: 'yes: no', emoji: '👋', array: [false, null] })
  expect(JSON.stringify(await events(page))).not.toContain('SENSITIVE_TEST_KEY')
  expect(consoleMessages.join('\n')).not.toContain('SENSITIVE_TEST_KEY')
})

test('CSS worker exports a stylesheet with identical computed styles and real vendor prefixes', async ({ page, context }) => {
  const source = `/*! fixture license */
@layer base {
  .frame { width: 320px; }
  .probe { --gutter: 16px; display: block; display: grid; width: calc(100% - 1rem); padding: var(--gutter); color: rgb(8, 127, 91); user-select: none; background-image: url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%3E%3C/svg%3E"); & span { font-weight: 700; } }
  .probe::before { content: 'ready; "to ship"'; }
}
@media (min-width: 700px) { .probe { border: 2px solid #087f5b; } }`
  await page.goto('/css-minifier')
  await page.getByLabel('CSS source', { exact: true }).fill(source)
  await page.getByRole('button', { name: 'Minify CSS', exact: true }).click()
  await expect(page.getByLabel('Minified CSS result', { exact: true })).toHaveValue(/calc\(100% - 1rem\)/)
  const exported = await download(page, page.getByRole('button', { name: 'Download CSS', exact: true }))
  expect(exported.name).toBe('styles.min.css')
  const minified = exported.bytes.toString('utf8')
  expect(minified.match(/fixture license/g)).toHaveLength(1)
  const fixture = await context.newPage()
  await fixture.setViewportSize({ width: 1000, height: 800 })
  async function styles(css: string) {
    await fixture.setContent(`<style>${css}</style><div class="frame"><div class="probe"><span>Content</span></div></div>`)
    return fixture.locator('.probe').evaluate(element => {
      const style = getComputedStyle(element)
      return { display: style.display, width: style.width, padding: style.padding, color: style.color, border: style.border, background: style.backgroundImage, content: getComputedStyle(element, '::before').content, childWeight: getComputedStyle(element.querySelector('span')!).fontWeight }
    })
  }
  expect(await styles(minified)).toEqual(await styles(source))
  await fixture.close()
  await page.getByText('Compatibility options', { exact: true }).click()
  await page.getByLabel('Add vendor prefixes with Autoprefixer').check()
  await expect(page.getByLabel('Minified CSS result', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Minify CSS', exact: true }).click()
  await expect(page.getByLabel('Minified CSS result', { exact: true })).toHaveValue(/-webkit-user-select:none/)
  await page.getByLabel('CSS source', { exact: true }).fill('.probe { color red; }')
  await page.getByRole('button', { name: 'Minify CSS', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('CSS could not be parsed')
  await page.getByRole('button', { name: 'Load example', exact: true }).click()
  await page.getByRole('button', { name: 'Minify CSS', exact: true }).click()
  await expect(page.getByLabel('Minified CSS result', { exact: true })).toHaveValue(/@layer/)
})

test('Base64 worker round-trips UTF-8 and an exported binary file byte for byte', async ({ page }) => {
  await recordAnalytics(page)
  await page.goto('/base64-converter')
  const text = 'SENSITIVE_TEXT_ȘȚ: Salut, România 👋'
  await page.getByLabel('Text to encode', { exact: true }).fill(text)
  await page.getByRole('button', { name: 'Encode Base64', exact: true }).click()
  await expect(page.getByLabel('Base64 conversion result', { exact: true })).toHaveValue(Buffer.from(text).toString('base64'))
  await page.getByRole('button', { name: 'Decode', exact: true }).click()
  await page.getByLabel('Base64 to decode', { exact: true }).fill(Buffer.from(text).toString('base64'))
  await page.getByRole('button', { name: 'Decode Base64', exact: true }).click()
  await expect(page.getByLabel('Base64 conversion result', { exact: true })).toHaveValue(text)
  const textFile = await download(page, page.getByRole('button', { name: 'Download result', exact: true }))
  expect(textFile.bytes.toString('utf8')).toBe(text)
  await page.getByRole('button', { name: 'Encode', exact: true }).click()
  await page.getByRole('combobox', { name: 'Data type', exact: true }).selectOption('binary')
  const bytes = Buffer.from(Array.from({ length: 256 }, (_, i) => i))
  await page.getByLabel('Choose a binary file to encode', { exact: true }).setInputFiles({ name: 'all-bytes.bin', mimeType: 'application/octet-stream', buffer: bytes })
  await expect(page.getByText('all-bytes.bin · 256 bytes', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Encode Base64', exact: true }).click()
  await expect(page.getByLabel('Base64 conversion result', { exact: true })).toHaveValue(bytes.toString('base64'))
  const b64File = await download(page, page.getByRole('button', { name: 'Download result', exact: true }))
  expect(b64File.bytes.toString('ascii')).toBe(bytes.toString('base64'))
  await page.getByRole('button', { name: 'Decode', exact: true }).click()
  await page.getByLabel('Base64 to decode', { exact: true }).fill(bytes.toString('base64'))
  await page.getByRole('button', { name: 'Decode Base64', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Download file', exact: true })).toBeEnabled()
  const decoded = await download(page, page.getByRole('button', { name: 'Download file', exact: true }))
  expect(decoded.name).toBe('decoded.bin')
  expect(decoded.bytes.equals(bytes)).toBe(true)
  await page.getByRole('combobox', { name: 'Data type', exact: true }).selectOption('text')
  await page.getByRole('button', { name: 'Decode Base64', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('not valid UTF-8')
  await page.getByLabel('Base64 to decode', { exact: true }).fill('YQ==')
  await page.getByRole('button', { name: 'Decode Base64', exact: true }).click()
  await expect(page.getByLabel('Base64 conversion result', { exact: true })).toHaveValue('a')
  expect(JSON.stringify(await events(page))).not.toContain('SENSITIVE_TEXT')
  expect(JSON.stringify(await events(page))).not.toContain('all-bytes')
})

test('Password generation obeys selected rules and reports clipboard denial truthfully', async ({ page }) => {
  await recordAnalytics(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new DOMException('Denied', 'NotAllowedError') } } }))
  await page.goto('/password-generator')
  await expect(page.getByLabel('Generated password', { exact: true })).toHaveValue('')
  await page.getByLabel('Password length', { exact: true }).fill('32')
  await page.getByLabel('Exclude similar characters (i, l, 1, L, o, 0, O)', { exact: true }).check()
  await page.getByLabel('Exclude ambiguous punctuation', { exact: true }).check()
  await page.getByRole('button', { name: 'Generate password', exact: true }).click()
  const password = await page.getByLabel('Generated password', { exact: true }).inputValue()
  expect(password.length).toBe(32)
  expect(password).toMatch(/[A-Z]/)
  expect(password).toMatch(/[a-z]/)
  expect(password).toMatch(/[0-9]/)
  expect(password).toMatch(/[^A-Za-z0-9]/)
  expect(password).not.toMatch(/[il1Lo0O{}[\]()/\\'"`~,;:.<>]/)
  await page.getByRole('button', { name: 'Copy password', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('Clipboard access was denied')
  await expect(page.getByRole('button', { name: 'Copied', exact: true })).toHaveCount(0)
  expect(JSON.stringify(await events(page))).not.toContain(password)
  const saved = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(saved).not.toContain(password)
  for (const name of ['Uppercase', 'Lowercase', 'Numbers', 'Symbols']) await page.getByLabel(name, { exact: false }).uncheck()
  await page.getByRole('button', { name: 'Generate password', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('Select at least one')
})

test('Design token CSS renders real light/dark components and exports all formats', async ({ page, context }) => {
  await recordAnalytics(page)
  await page.goto('/design-token-generator')
  expect((await events(page)).filter(event => event.name === 'conversion_success')).toHaveLength(0)
  await page.getByRole('button', { name: 'Generate tokens', exact: true }).click()
  await expect(page.getByLabel('CSS variables output', { exact: true })).toHaveValue(/--kv-color-brand-500/)
  const css = await download(page, page.getByRole('button', { name: 'Download tokens.css', exact: true }))
  const fixture = await context.newPage()
  await fixture.setContent(`<style>${css.bytes.toString('utf8')}.token-test{background:var(--kv-color-surface);color:var(--kv-color-text);padding:var(--kv-space-md);border-radius:var(--kv-radius-md);font-family:var(--kv-font-sans)}</style><div class="token-test">Token fixture</div>`)
  const light = await fixture.locator('.token-test').evaluate(element => { const css = getComputedStyle(element); return [css.backgroundColor, css.color, css.padding, css.borderRadius, css.fontFamily] })
  expect(light.slice(0, 4)).toEqual(['rgb(255, 255, 255)', 'rgb(23, 33, 28)', '16px', '12px'])
  expect(light[4]).toContain('Geist')
  await fixture.locator('html').evaluate(element => element.setAttribute('data-theme', 'dark'))
  expect(await fixture.locator('.token-test').evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(24, 33, 28)')
  await fixture.close()
  await page.getByRole('button', { name: 'JSON', exact: true }).click()
  const json = await download(page, page.getByRole('button', { name: 'Download tokens.json', exact: true }))
  expect(JSON.parse(json.bytes.toString('utf8')).color.brand['500']).toBe('#087f5b')
  await page.getByRole('button', { name: 'Tailwind v3', exact: true }).click()
  const v3 = await download(page, page.getByRole('button', { name: 'Download tailwind.config.mjs', exact: true }))
  expect(v3.bytes.toString('utf8')).toContain('export default')
  await page.getByRole('button', { name: 'Tailwind v4', exact: true }).click()
  const v4 = await download(page, page.getByRole('button', { name: 'Download theme.css', exact: true }))
  expect(v4.bytes.toString('utf8')).toContain('@theme inline')
  await page.getByLabel('Brand', { exact: true }).fill('#zzzzzz')
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('Colors must be HEX')
  await expect(page.getByRole('button', { name: 'Download theme.css', exact: true })).toBeDisabled()
  await page.getByLabel('Brand', { exact: true }).fill('#08f8')
  await page.getByRole('button', { name: 'Generate tokens', exact: true }).click()
  await expect(page.getByLabel('Tailwind v4 output', { exact: true })).toHaveValue(/#0088ff88/)
})
