'use client'
/* eslint-disable @next/next/no-img-element -- Local QR previews must stay in the browser. */

import { useEffect, useRef, useState } from 'react'
import { buildQrPayload, createQrMatrix, DEFAULT_QR_OPTIONS, qrSvg, QrInput, QrKind, QrOptions } from '@/lib/qr-engine'
import { contrastRatio } from '@/lib/color-engine'
import { copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'

interface Logo { dataUrl: string; width: number; height: number }
interface Result { svg: string; png: Blob; preview: string; payload: string }
const imageFrom = (source: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('The image could not be decoded. Try a PNG or JPEG file.')); image.src = source })

export default function QrCodeGenerator() {
  const [input, setInput] = useState<QrInput>({ type: 'url', content: '' })
  const [options, setOptions] = useState<QrOptions>(DEFAULT_QR_OPTIONS)
  const [logo, setLogo] = useState<Logo | null>(null)
  const [logoSize, setLogoSize] = useState(14)
  const [shape, setShape] = useState<'round' | 'square' | 'original'>('round')
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const sequence = useRef(0), preview = useRef('')
  useEffect(() => {
    const generation = sequence, previewUrl = preview
    try {
      const query = new URLSearchParams(location.search).get('url')
      const handoff = sessionStorage.getItem('konverter.qr-handoff') || query
      if (handoff) {
        buildQrPayload({ type: 'url', content: handoff })
        setInput({ type: 'url', content: handoff })
        sessionStorage.removeItem('konverter.qr-handoff')
        if (query) history.replaceState(history.state, '', location.pathname + location.hash)
      }
    } catch { /* Invalid or unavailable handoffs never replace the local input. */ }
    return () => { generation.current++; if (previewUrl.current) URL.revokeObjectURL(previewUrl.current) }
  }, [])
  const invalidate = () => { sequence.current++; setResult(null); setBusy(false); setError(''); setMessage(''); if (preview.current) { URL.revokeObjectURL(preview.current); preview.current = '' } }
  const update = (patch: Partial<QrInput>) => { invalidate(); setInput(prev => ({ ...prev, ...patch })) }
  const customize = (patch: Partial<QrOptions>) => { invalidate(); setOptions(prev => ({ ...prev, ...patch })) }
  const loadLogo = async (file?: File) => {
    if (!file) return
    invalidate(); const job = sequence.current
    let url = ''
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP logo up to 4 MB.')
      url = URL.createObjectURL(file)
      const image = await imageFrom(url)
      if (image.width * image.height > 8000000) throw new Error('Use a logo smaller than 8 megapixels.')
      const factor = Math.min(1, 512 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.width * factor)); canvas.height = Math.max(1, Math.round(image.height * factor))
      const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas is not available in this browser.')
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      if (job === sequence.current) { setLogo({ dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }); setOptions(prev => ({ ...prev, errorCorrection: 'H' })) }
    } catch (e) { if (job === sequence.current) setError(e instanceof Error ? e.message : 'The logo could not be loaded.') }
    finally { if (url) URL.revokeObjectURL(url) }
  }
  const generate = async () => {
    invalidate(); const job = sequence.current
    setBusy(true)
    let svgUrl = ''
    try {
      const payload = buildQrPayload(input)
      if (logo && (!Number.isFinite(logoSize) || logoSize < 8 || logoSize > 18)) throw new Error('Keep the logo between 8% and 18% of the QR width.')
      const settings = { ...options, errorCorrection: logo ? 'H' as const : options.errorCorrection }
      trackEvent('tool_start', { tool_id: 'qr-generator', action: 'generate', input_kind: input.content === 'https://www.konverter-online.com/?source=qr#tools' ? 'example' : input.type === 'url' ? 'url' : input.type === 'text' ? 'text' : 'configuration' })
      const matrix = await createQrMatrix(payload, settings)
      const svg = qrSvg(matrix, settings, logo ? { ...logo, size: logoSize, shape } : undefined)
      svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      const image = await imageFrom(svgUrl)
      const canvas = document.createElement('canvas'); canvas.width = settings.size; canvas.height = settings.size
      const context = canvas.getContext('2d', { willReadFrequently: true }); if (!context) throw new Error('Canvas is not available in this browser.')
      context.drawImage(image, 0, 0, settings.size, settings.size)
      const pixels = context.getImageData(0, 0, settings.size, settings.size)
      const jsQR = (await import('jsqr')).default
      const decoded = jsQR(pixels.data, settings.size, settings.size, { inversionAttempts: 'dontInvert' })
      if (!decoded || decoded.data !== payload) throw new Error(logo ? 'The logo prevents reliable decoding. Reduce its size or remove it, then generate again.' : 'The exported image did not pass the decoding check. Increase its size or use black on white.')
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed.')), 'image/png'))
      if (job !== sequence.current) return
      preview.current = URL.createObjectURL(png)
      setResult({ svg, png, preview: preview.current, payload }); setMessage('QR generated. Its image was independently decoded and the payload matches.')
      trackEvent('conversion_success', { tool_id: 'qr-generator', action: 'generate', output_format: 'svg' })
    } catch (e) {
      if (job === sequence.current) { setError(e instanceof Error ? e.message : 'The QR code could not be generated.'); trackEvent('tool_error', { tool_id: 'qr-generator', error_code: 'conversion_failed' }) }
    } finally { if (svgUrl) URL.revokeObjectURL(svgUrl); if (job === sequence.current) setBusy(false) }
  }
  const copy = async (value: string, format: string) => { const copied = await copyText(value, 'qr-generator', format); setMessage(copied ? 'Copied to clipboard.' : 'Clipboard unavailable. Select and copy the output manually.') }
  let contrast = 0
  try { contrast = contrastRatio(options.foreground, options.background) } catch { /* Validation happens before generation. */ }
  return <div className="workbench">
    <section className="panel">
      <div className="panel-header"><h2>QR content</h2><button className="button button-quiet" onClick={() => update({ type: 'url', content: 'https://www.konverter-online.com/?source=qr#tools' })}>Load example</button></div>
      <div className="panel-body">
        <label className="field">Content type<select value={input.type} onChange={e => update({ type: e.target.value as QrKind })}><option value="url">Website URL</option><option value="text">Plain text</option><option value="email">Email</option><option value="phone">Phone</option><option value="wifi">Wi-Fi network</option></select></label>
        {(input.type === 'text' || input.type === 'url') && <label className="field">{input.type === 'url' ? 'Website URL' : 'Text'}<textarea rows={4} value={input.content} onChange={e => update({ content: e.target.value })} placeholder={input.type === 'url' ? 'https://example.com' : 'Your text, including Unicode and emoji'} spellCheck={false}/></label>}
        {input.type === 'email' && <><label className="field">Email address<input type="email" value={input.email || ''} onChange={e => update({ email: e.target.value })} placeholder="hello@example.com"/></label><label className="field">Subject<input value={input.subject || ''} onChange={e => update({ subject: e.target.value })}/></label><label className="field">Message<textarea rows={3} value={input.body || ''} onChange={e => update({ body: e.target.value })}/></label></>}
        {input.type === 'phone' && <label className="field">Phone number<input type="tel" value={input.phone || ''} onChange={e => update({ phone: e.target.value })} placeholder="+39 123 456 7890"/></label>}
        {input.type === 'wifi' && <><label className="field">Network name (SSID)<input autoComplete="off" value={input.ssid || ''} onChange={e => update({ ssid: e.target.value })}/></label><label className="field">Security<select value={input.encryption || 'WPA'} onChange={e => update({ encryption: e.target.value as QrInput['encryption'] })}><option value="WPA">WPA / WPA2 / WPA3 Personal</option><option value="WEP">WEP</option><option value="nopass">Open network</option></select></label>{input.encryption !== 'nopass' && <label className="field">Wi-Fi password<input type="password" autoComplete="new-password" value={input.password || ''} onChange={e => update({ password: e.target.value })}/></label>}<label className="check-label"><input type="checkbox" checked={!!input.hidden} onChange={e => update({ hidden: e.target.checked })}/>Hidden network</label><p className="help-text">The password is inside the QR code. Anyone who scans it can read it.</p></>}
        <details><summary>Appearance and logo</summary><div className="form-grid"><label className="field">Foreground<input type="color" value={options.foreground} onChange={e => customize({ foreground: e.target.value })}/></label><label className="field">Background<input type="color" value={options.background} onChange={e => customize({ background: e.target.value })}/></label><label className="field">Size (pixels)<input type="number" min={128} max={2048} step={1} value={options.size} onChange={e => customize({ size: Number(e.target.value) })}/></label><label className="field">Quiet zone (modules)<input type="number" min={4} max={16} value={options.margin} onChange={e => customize({ margin: Number(e.target.value) })}/></label><label className="field">Error correction<select value={logo ? 'H' : options.errorCorrection} disabled={!!logo} onChange={e => customize({ errorCorrection: e.target.value as QrOptions['errorCorrection'] })}><option value="L">L · about 7%</option><option value="M">M · about 15%</option><option value="Q">Q · about 25%</option><option value="H">H · about 30%</option></select></label></div><p className="help-text">Contrast {contrast.toFixed(2)}:1. Keep a quiet zone of at least four modules. Test the final printed or displayed code with your target devices.</p><label className="field">Center logo (PNG, JPEG or WebP, up to 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => loadLogo(e.target.files?.[0])}/></label>{logo && <><div className="form-grid"><label className="field">Logo width (%)<input type="number" min={8} max={18} value={logoSize} onChange={e => { invalidate(); setLogoSize(Number(e.target.value)) }}/></label><label className="field">Logo shape<select value={shape} onChange={e => { invalidate(); setShape(e.target.value as typeof shape) }}><option value="round">Round</option><option value="square">Square</option><option value="original">Original aspect ratio</option></select></label></div><button className="button button-quiet" onClick={() => { invalidate(); setLogo(null) }}>Remove logo</button><p className="help-text">Logos use level H and occupy at most 3.24% of the image area. Generation succeeds only after an independent decode check.</p></>}</details>
        <div className="toolbar"><button className="button button-primary" disabled={busy} onClick={generate}>{busy ? 'Generating and checking…' : 'Generate QR'}</button><button className="button button-quiet" onClick={() => { invalidate(); setInput({ type: 'url', content: '' }); setLogo(null); setOptions(DEFAULT_QR_OPTIONS) }}>{busy ? 'Cancel' : 'Reset'}</button></div>
        {error && <p className="status status-error" role="alert">{error}</p>}
      </div>
    </section>
    <section className="panel">
      <div className="panel-header"><h2>QR preview</h2><span className="help-text">Static · no tracking redirect</span></div>
      <div className="panel-body">
        {result ? <><div style={{ background: options.background, borderRadius: 12, padding: 12, display: 'grid', placeItems: 'center' }}><img src={result.preview} width={options.size} height={options.size} alt="Generated QR code with independently verified payload" style={{ width: '100%', maxWidth: 340, height: 'auto', imageRendering: 'pixelated' }}/></div><div className="toolbar"><button className="button button-primary" onClick={() => downloadBlob(result.png, 'qr-code.png', 'qr-generator', 'png')}>Download PNG</button><button className="button" onClick={() => downloadBlob(new Blob([result.svg], { type: 'image/svg+xml' }), 'qr-code.svg', 'qr-generator', 'svg')}>Download SVG</button><button className="button" onClick={() => copy(result.svg, 'svg')}>Copy SVG</button></div><details><summary>Encoded payload</summary><pre className="output-code" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{result.payload}</pre><button className="button" onClick={() => copy(result.payload, 'text')}>Copy payload</button></details><p className="help-text">{options.size} × {options.size} pixels · payload stays in this browser. The PNG and SVG encode the same content.</p></> : <div className="empty-state"><p>Ready to make a connection.</p><p className="help-text">Choose your content and generate a QR code to preview and download.</p></div>}
        <p className="status" role="status">{message}</p>
      </div>
    </section>
  </div>
}
