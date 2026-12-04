import { test, expect, type Page, type Route } from '@playwright/test'

const CONSENT = 'konverter-consent-v1'
const PRODUCTION = 'https://www.konverter-online.com'
type CapturedEvent = { name: string; params: Record<string, string> }
const isTracker = (url: URL) => /(?:^|\.)(?:googletagmanager\.com|google-analytics\.com|googlesyndication\.com|doubleclick\.net|vitals\.vercel-insights\.com)$/.test(url.hostname) || url.pathname.startsWith('/_vercel/insights')
async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as { __analyticsEvents: unknown[] }
    state.__analyticsEvents = []
    window.addEventListener('konverter:analytics', event => state.__analyticsEvents.push((event as CustomEvent).detail))
  })
}
async function captured(page: Page): Promise<CapturedEvent[]> {
  return page.evaluate(() => (window as unknown as { __analyticsEvents: CapturedEvent[] }).__analyticsEvents)
}
async function stubTrackers(page: Page) {
  const requests: string[] = []
  await page.route('**/*', async route => {
    if (isTracker(new URL(route.request().url()))) { requests.push(route.request().url()); await route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* Analytics intercepted by the test. */' }) }
    else await route.continue()
  })
  return requests
}
async function isolatedProduction(page: Page, baseURL: string) {
  // Every production-host resource is served from the test server. Analytics scripts are
  // intercepted and replaced with empty scripts: no request reaches Google or Vercel.
  const requested: string[] = []
  const unexpected: string[] = []
  await page.route('**/*', async (route: Route) => {
    const url = new URL(route.request().url())
    if (isTracker(url)) { requested.push(url.toString()); await route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* Isolated consent-branch test; no third-party code. */' }); return }
    if (url.origin === PRODUCTION) {
      const response = await page.request.fetch(`${baseURL}${url.pathname}${url.search}`, { method: route.request().method(), headers: { ...route.request().headers(), host: new URL(baseURL).host } })
      await route.fulfill({ response }); return
    }
    if (url.protocol === 'blob:' || url.protocol === 'data:') { await route.continue(); return }
    unexpected.push(url.toString()); await route.abort()
  })
  return { requested, unexpected }
}
async function gaQueue(page: Page) {
  return page.evaluate(() => (window.dataLayer || []).map(value => Array.from(value as ArrayLike<unknown>)))
}

test('local/preview stays free of GA, AdSense and Vercel requests even with saved opt-in; settings work', async ({ page }) => {
  await page.addInitScript(key => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ analytics: true, ads: true })) }, CONSENT)
  const requested = await stubTrackers(page)
  await page.goto('/json-formatter?private=SECRET_LOCAL#private')
  await page.getByRole('button', { name: 'Load example', exact: true }).click()
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue(/Konverter/)
  expect(requested).toEqual([])
  expect(await page.locator('#konverter-ga, #konverter-ads, script[src*="/_vercel/insights"]').count()).toBe(0)
  await page.getByRole('button', { name: 'Privacy choices', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Your privacy choices', exact: true })).toBeVisible()
  const localReload = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Allow analytics', exact: true }).click()
  await localReload
  await expect(page.getByRole('region', { name: 'Your privacy choices', exact: true })).toHaveCount(0)
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), CONSENT)).toEqual({ analytics: true, ads: false })
  expect(requested).toEqual([])
})

test('tool_view deduplicates rerenders/navigation; conversions count actual operations only', async ({ page }) => {
  await recordEvents(page)
  await page.goto('/json-formatter')
  await expect.poll(async () => (await captured(page)).filter(e => e.name === 'tool_view').length).toBe(1)
  await page.getByRole('button', { name: 'Load example', exact: true }).click()
  await page.getByLabel('JSON source', { exact: true }).fill('{"PRIVATE_INPUT_CANARY":"secret value"}')
  expect((await captured(page)).filter(e => e.name === 'conversion_success')).toHaveLength(0)
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.getByLabel('Formatted output', { exact: true })).toHaveValue(/PRIVATE_INPUT_CANARY/)
  expect((await captured(page)).filter(e => e.name === 'conversion_success')).toHaveLength(1)
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  expect((await captured(page)).filter(e => e.name === 'tool_view')).toHaveLength(1)
  expect((await captured(page)).filter(e => e.name === 'conversion_success')).toHaveLength(1)
  await page.getByLabel('JSON source', { exact: true }).fill('{invalid}')
  await page.getByRole('button', { name: 'Format JSON', exact: true }).click()
  await expect(page.locator('.tool-workspace').getByRole('alert')).toContainText('Invalid JSON')
  expect((await captured(page)).filter(e => e.name === 'conversion_success')).toHaveLength(1)
  expect((await captured(page)).filter(e => e.name === 'tool_error')).toHaveLength(1)
  const nav = page.getByRole('navigation', { name: 'All tools', exact: true })
  await nav.getByRole('link', { name: 'CSS Minifier', exact: true }).click()
  await expect.poll(async () => (await captured(page)).filter(e => e.name === 'tool_view').length).toBe(2)
  await nav.getByRole('link', { name: 'CSS Minifier', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'CSS Minifier', exact: true, level: 1 })).toBeVisible()
  expect((await captured(page)).filter(e => e.name === 'tool_view')).toHaveLength(2)
  await nav.getByRole('link', { name: 'JSON Formatter', exact: true }).click()
  await expect.poll(async () => (await captured(page)).filter(e => e.name === 'tool_view').length).toBe(3)
  const all = await captured(page)
  expect(all.filter(e => e.name === 'tool_view').map(e => e.params.tool_id)).toEqual(['json-formatter', 'css-minifier', 'json-formatter'])
  expect(JSON.stringify(all)).not.toContain('PRIVATE_INPUT_CANARY')
  expect(JSON.stringify(all)).not.toContain('secret value')
})

test('isolated production branch honors consent, redacts URLs and stops scripts after withdrawal', async ({ page, baseURL }) => {
  const { requested, unexpected } = await isolatedProduction(page, baseURL!)
  await page.goto(`${PRODUCTION}/json-formatter?PRIVATE_QUERY=secret#PRIVATE_FRAGMENT`)
  const choices = page.getByRole('region', { name: 'Your privacy choices', exact: true })
  await expect(choices).toBeVisible()
  expect(requested).toEqual([])
  await choices.getByRole('button', { name: 'Allow analytics', exact: true }).click()
  await expect(page.locator('#konverter-ga')).toHaveCount(1)
  await expect.poll(() => requested.some(url => url.includes('googletagmanager.com/gtag/js'))).toBe(true)
  expect(requested.some(url => url.includes('googlesyndication'))).toBe(false)
  const queue = await gaQueue(page)
  const config = queue.find(entry => entry[0] === 'config')!
  expect(config[2]).toMatchObject({ send_page_view: false, page_location: `${PRODUCTION}/json-formatter` })
  expect(JSON.stringify(queue)).not.toContain('PRIVATE_QUERY')
  expect(JSON.stringify(queue)).not.toContain('PRIVATE_FRAGMENT')
  expect(queue.filter(entry => entry[0] === 'event' && entry[1] === 'page_view')).toHaveLength(1)
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  expect((await gaQueue(page)).filter(entry => entry[0] === 'event' && entry[1] === 'page_view')).toHaveLength(1)
  const vercelRedaction = await page.evaluate(() => {
    const state = window as unknown as { vaq?: unknown[][] }
    const entry = state.vaq?.findLast(value => value[0] === 'beforeSend')
    const redact = entry?.[1] as ((event: { type: 'pageview'; url: string }) => { url: string }) | undefined
    return redact?.({ type: 'pageview', url: window.location.href }).url
  })
  expect(vercelRedaction).toBe(`${PRODUCTION}/json-formatter`)
  await page.getByRole('button', { name: 'Privacy choices', exact: true }).click()
  await choices.getByRole('button', { name: 'Allow analytics & ads', exact: true }).click()
  await expect(page.locator('#konverter-ads')).toHaveCount(1)
  await expect.poll(() => requested.some(url => url.includes('googlesyndication'))).toBe(true)
  expect((await gaQueue(page)).filter(entry => entry[0] === 'event' && entry[1] === 'page_view')).toHaveLength(1)
  await page.getByRole('button', { name: 'Privacy choices', exact: true }).click()
  const checkpoint = requested.length
  const reloaded = page.waitForEvent('load')
  await choices.getByRole('button', { name: 'Essential only', exact: true }).click()
  await reloaded
  await expect(page.getByRole('button', { name: 'Format JSON', exact: true })).toBeVisible()
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), CONSENT)).toEqual({ analytics: false, ads: false })
  expect(await page.locator('#konverter-ga, #konverter-ads').count()).toBe(0)
  expect(requested.length).toBe(checkpoint)
  expect(unexpected).toEqual([])
})

test('isolated production branch keeps optional tracking off when storage cannot save consent', async ({ page, baseURL }) => {
  const { requested } = await isolatedProduction(page, baseURL!)
  await page.addInitScript(() => Object.defineProperty(Storage.prototype, 'setItem', { configurable: true, value() { throw new DOMException('Storage denied', 'SecurityError') } }))
  await page.goto(`${PRODUCTION}/json-formatter`)
  const choices = page.getByRole('region', { name: 'Your privacy choices', exact: true })
  await expect(choices).toBeVisible()
  await choices.getByRole('button', { name: 'Allow analytics & ads', exact: true }).click()
  await expect(choices.getByRole('alert')).toContainText('Optional tracking stays off')
  expect(requested).toEqual([])
  expect(await page.locator('#konverter-ga, #konverter-ads, script[src*="/_vercel/insights"]').count()).toBe(0)
})
