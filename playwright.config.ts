import { defineConfig, devices } from '@playwright/test'
import chromium from '@sparticuz/chromium'
const systemChromium = process.env.CHROMIUM_PATH
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60000,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL: process.env.BASE_URL || 'http://127.0.0.1:3000', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: systemChromium, args: systemChromium ? chromium.args : [] } } }, { name: 'webkit', use: { ...devices['Desktop Safari'] } }],
})
