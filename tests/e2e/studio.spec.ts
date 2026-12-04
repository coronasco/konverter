import { test, expect, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const routes = ['/', '/svg-icon-pack-generator', '/favicon-generator', '/design-token-generator', '/json-formatter', '/css-minifier', '/base64-converter', '/color-generator', '/password-generator', '/qr-generator', '/url-shortener', '/time-tracker']
const captureDir = path.resolve('docs/qa/screenshots')
async function noOverflow(page: Page) {
  const layout = await page.evaluate(() => ({
    viewport: innerWidth, page: document.documentElement.scrollWidth,
    offenders: Array.from(document.querySelectorAll('main *')).filter(el => {
      const r=el.getBoundingClientRect();return r.width>0 && (r.right>innerWidth+2 || r.left < -2)
    }).slice(0,8).map(el=>({tag:el.tagName,class:el.className,text:el.textContent?.slice(0,60)})),
  }))
  expect(layout.page, JSON.stringify(layout)).toBeLessThanOrEqual(layout.viewport+1)
}
async function ready(page: Page, route: string) {
  await page.goto(route)
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('h1')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
async function capture(page: Page, name: string) {
  await mkdir(captureDir,{recursive:true})
  await page.screenshot({path:path.join(captureDir,`${name}.jpg`),type:'jpeg',quality:82,animations:'disabled'})
}
for (const width of [375,768,1440]) for (const theme of ['light','dark'] as const) {
  test(`all 12 workspaces at ${width}px in ${theme} theme`,async({page})=>{
    const errors:string[]=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    await page.setViewportSize({width,height:1000})
    await page.addInitScript(saved=>localStorage.setItem('konverter-theme',saved),theme)
    for (const route of routes) {
      await ready(page,route)
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme)
      await noOverflow(page)
      const focusable=page.locator('main button:visible,main input:visible,main select:visible,main textarea:visible').first()
      await focusable.focus()
      await expect(focusable).toBeFocused()
      if(route==='/') {
        await page.getByRole('button',{name:'Load example',exact:true}).click()
        if(width<768) await page.locator('.mobile-workspace-tabs').getByRole('button',{name:'Result',exact:true}).click()
        await expect(page.locator('.preview-canvas img')).toBeVisible()
        await page.evaluate(()=>scrollTo(0,0)); await capture(page,`home-${width}-${theme}`)
        if(width===1440) await page.screenshot({path:path.join(captureDir,`home-full-${width}-${theme}.jpg`),type:'jpeg',quality:80,fullPage:true,animations:'disabled'})
      }
      if(route==='/json-formatter') {
        await page.getByRole('button',{name:'Load example',exact:true}).click()
        await page.getByRole('button',{name:'Format JSON',exact:true}).click()
        await expect(page.getByLabel('Formatted output',{exact:true})).toHaveValue(/România/)
        await page.evaluate(()=>scrollTo(0,0)); await capture(page,`json-${width}-${theme}`)
        if(width<=640) await page.locator('.mobile-pane-tabs').getByRole('button',{name:'Input',exact:true}).click()
        await page.getByLabel('JSON source',{exact:true}).fill('{\n "invalid":\n}')
        await page.getByRole('button',{name:'Format JSON',exact:true}).click()
        await expect(page.locator('.tool-workspace [role="alert"]')).toContainText('line 3')
        await noOverflow(page);await page.evaluate(()=>scrollTo(0,0));await capture(page,`error-${width}-${theme}`)
      }
      if(route==='/color-generator') {
        await page.getByRole('button',{name:'Load sample',exact:true}).click()
        await page.getByRole('button',{name:'Extract palette',exact:true}).click()
        await expect(page.getByRole('button',{name:'Download CSS',exact:true})).toBeVisible()
        await noOverflow(page);await page.evaluate(()=>scrollTo(0,0));await capture(page,`palette-${width}-${theme}`)
      }
      if(route==='/time-tracker') {
        await page.getByLabel('Project name',{exact:true}).fill('Frontend studio review')
        await page.getByLabel('Task',{exact:true}).fill('Verify responsive layouts and exported files')
        await page.getByLabel('Notes',{exact:true}).fill('Local test context. No personal data.')
        await page.evaluate(()=>scrollTo(0,0));await capture(page,`time-${width}-${theme}`)
      }
      await noOverflow(page)
    }
    expect(errors).toEqual([])
  })
}
test('keyboard search, dialog focus, responsive drawer and theme preserve editor input',async({page})=>{
  await ready(page,'/json-formatter')
  const source=page.getByLabel('JSON source',{exact:true})
  const long=JSON.stringify({name:'Layout preservation',message:'a'.repeat(12000)})
  await source.fill(long)
  await page.getByRole('button',{name:/Switch to .* theme/}).click()
  await expect(source).toHaveValue(long)
  await page.setViewportSize({width:375,height:900})
  await noOverflow(page)
  await expect(source).toHaveValue(long)
  await page.getByRole('button',{name:'Open tools menu',exact:true}).click()
  const drawer=page.getByRole('dialog',{name:'Tools menu',exact:true})
  await expect(drawer).toBeVisible()
  await expect(drawer.locator('a')).toHaveCount(14)
  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible()
  await page.keyboard.press('Control+k')
  const dialog=page.getByRole('dialog',{name:'Find a tool',exact:true})
  await expect(dialog).toBeVisible()
  const search=page.getByRole('textbox',{name:'Search tools',exact:true})
  await expect(search).toBeFocused();await search.fill('QR')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/qr-generator$/)
  await expect(dialog).not.toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
})
test('system theme and reduced motion are respected before interaction',async({page})=>{
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'})
  await ready(page,'/')
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  const transition=await page.getByRole('button',{name:'Load example',exact:true}).evaluate(el=>getComputedStyle(el).transitionDuration)
  expect(transition.split(',').every(t=>parseFloat(t)<0.001)).toBe(true)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link',{name:'Skip to workspace',exact:true})).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})
