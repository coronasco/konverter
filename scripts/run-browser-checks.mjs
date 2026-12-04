import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import process from 'node:process'
import chromium from '@sparticuz/chromium'
const port = process.env.PORT || '3000'
const url = `http://127.0.0.1:${port}`
const env = { ...process.env, BASE_URL: url, NEXT_TELEMETRY_DISABLED: '1' }
if (process.platform === 'linux' && process.env.USE_BUNDLED_CHROMIUM === '1') {
  env.CHROMIUM_PATH = await chromium.executablePath()
  Object.assign(env, { LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH, FONTCONFIG_PATH: process.env.FONTCONFIG_PATH })
}
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', port], { env, stdio: ['ignore', 'pipe', 'pipe'] })
let serverLog = ''
server.stdout.on('data', data => { serverLog += data.toString() })
server.stderr.on('data', data => { serverLog += data.toString() })
try {
  let ready = false
  for (let i=0; i<120; i++) {
    try { const response=await fetch(url); if(response.ok) { ready=true; break } } catch {}
    if (server.exitCode !== null) throw new Error(`Preview server exited: ${serverLog}`)
    await delay(500)
  }
  if (!ready) throw new Error(`Preview did not start: ${serverLog}`)
  const args=process.argv.slice(2)
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...args],{env,stdio:'inherit'})
  process.exitCode = await new Promise(resolve=>child.on('exit',code=>resolve(code ?? 1)))
} finally { server.kill('SIGTERM') }
