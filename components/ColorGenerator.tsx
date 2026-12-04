'use client'
/* eslint-disable @next/next/no-img-element -- Local image previews must stay in the browser. */

import { useEffect, useRef, useState } from 'react'
import { contrastRatio, ExtractedColor, paletteCss } from '@/lib/color-engine'
import { copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'

const SAMPLE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="480"><rect width="720" height="480" fill="#e9f1e8"/><rect x="80" y="80" width="360" height="320" rx="160" fill="#087f5b"/><circle cx="510" cy="240" r="130" fill="#f2bd66"/></svg>')}`

export default function ColorGenerator() {
  const [source, setSource] = useState('')
  const [remoteUrl, setRemoteUrl] = useState('')
  const [count, setCount] = useState(6)
  const [matte, setMatte] = useState('#ffffff')
  const [colors, setColors] = useState<ExtractedColor[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [format, setFormat] = useState<'hex' | 'rgb' | 'hsl'>('hex')
  const [pair, setPair] = useState<[number, number]>([0, 1])
  const [dimensions, setDimensions] = useState('')
  const sequence = useRef(0), objectUrl = useRef(''), worker = useRef<Worker | null>(null)

  useEffect(() => () => { sequence.current++; worker.current?.terminate(); if (objectUrl.current) URL.revokeObjectURL(objectUrl.current) }, [])
  const invalidate = () => { sequence.current++; worker.current?.terminate(); worker.current = null; setBusy(false); setColors([]); setError(''); setMessage('') }
  const chooseSource = (src: string) => { invalidate(); if (objectUrl.current) { URL.revokeObjectURL(objectUrl.current); objectUrl.current = '' } setSource(src); setDimensions('') }
  const upload = (file?: File) => {
    if (!file) return
    invalidate()
    if (!/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(file.type)) { setError('Choose a PNG, JPEG, WebP, GIF, AVIF or BMP image.'); return }
    if (file.size > 20 * 1024 * 1024) { setError('Choose an image smaller than 20 MB.'); return }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = URL.createObjectURL(file)
    setSource(objectUrl.current); setDimensions('')
  }
  const extract = async () => {
    if (!source) { setError('Choose an image or load the sample first.'); return }
    invalidate()
    const operation = sequence.current
    setBusy(true)
    trackEvent('tool_start', { tool_id: 'color-generator', action: 'extract', input_kind: source === SAMPLE ? 'example' : 'image' })
    try {
      const img = new Image()
      if (/^https?:/.test(source)) img.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('Could not read the image. Remote images must allow cross-origin access; download the image and upload it instead.')); img.src = source })
      if (operation !== sequence.current) return
      if (img.naturalWidth * img.naturalHeight > 40000000) throw new Error('This image exceeds 40 megapixels. Resize it before extracting colors.')
      const scale = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error('Image processing is unavailable in this browser.')
      context.drawImage(img, 0, 0, canvas.width, canvas.height)
      let pixels: Uint8ClampedArray
      try { pixels = context.getImageData(0, 0, canvas.width, canvas.height).data } catch { throw new Error('This image blocks cross-origin pixel access. Download it and use the file picker.') }
      const matteRgb = [1, 3, 5].map(i => parseInt(matte.slice(i, i + 2), 16))
      const next = await new Promise<ExtractedColor[]>((resolve, reject) => {
        const job = new Worker(new URL('../lib/color.worker.ts', import.meta.url))
        worker.current = job
        job.onmessage = event => { job.terminate(); worker.current = null; if (event.data.error) reject(new Error(event.data.error)); else resolve(event.data.colors) }
        job.onerror = () => { job.terminate(); worker.current = null; reject(new Error('Color processing could not start. Reload the page and try again.')) }
        job.postMessage({ pixels, count, matte: matteRgb }, [pixels.buffer])
      })
      if (operation !== sequence.current) return
      setColors(next); setPair([0, Math.min(1, next.length - 1)]); setDimensions(`${img.naturalWidth} × ${img.naturalHeight} px · analyzed at ${canvas.width} × ${canvas.height}`)
      setMessage(`${next.length} distinct ${next.length === 1 ? 'color' : 'colors'} extracted.`)
      trackEvent('conversion_success', { tool_id: 'color-generator', action: 'extract', output_format: 'json' })
    } catch (e) {
      if (operation === sequence.current) { setError(e instanceof Error ? e.message : 'The image could not be processed.'); trackEvent('tool_error', { tool_id: 'color-generator', error_code: 'conversion_failed' }) }
    } finally { if (operation === sequence.current) setBusy(false) }
  }
  const copy = async (value: string, output: string) => { const ok = await copyText(value, 'color-generator', output); setMessage(ok ? 'Copied to clipboard.' : 'Clipboard unavailable. Select and copy the output manually.'); }
  const contrast = colors[pair[0]] && colors[pair[1]] ? contrastRatio(colors[pair[0]].hex, colors[pair[1]].hex) : 0
  return <div className="workbench">
    <section className="panel">
      <div className="panel-header"><h2>Source image</h2><button className="button button-quiet" onClick={() => chooseSource(SAMPLE)}>Load sample</button></div>
      <div className="panel-body">
        <label className="field" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files[0]) }}>Upload or drop an image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" onChange={e => upload(e.target.files?.[0])}/></label>
        <details><summary>Load an image from a URL</summary><div className="field"><label htmlFor="palette-url">Public image URL</label><input id="palette-url" type="url" value={remoteUrl} onChange={e => setRemoteUrl(e.target.value)} placeholder="https://example.com/image.png"/><button className="button" onClick={() => { try { const u = new URL(remoteUrl); if (!['http:', 'https:'].includes(u.protocol)) throw new Error(); chooseSource(u.href) } catch { setError('Enter an HTTP or HTTPS image URL.') } }}>Load image URL</button><p className="help-text">Your browser requests this image from its host. The host must allow cross-origin image access.</p></div></details>
        {source && <div style={{ minHeight: 180, display: 'grid', placeItems: 'center', background: matte, borderRadius: 12, overflow: 'hidden' }}><img src={source} alt="Image selected for palette extraction" style={{ maxWidth: '100%', maxHeight: 260, objectFit: 'contain' }}/></div>}
        <div className="form-grid"><label className="field">Colors<select value={count} onChange={e => { invalidate(); setCount(Number(e.target.value)) }}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select></label><label className="field">Transparency matte<input type="color" value={matte} onChange={e => { invalidate(); setMatte(e.target.value) }}/></label></div>
        <p className="help-text">Transparent pixels are ignored. Partial transparency is composited onto your matte. Images are sampled to a maximum of 256 px per side; GIFs use their first frame. Up to 20 MB / 40 megapixels.</p>
        <div className="toolbar"><button className="button button-primary" disabled={busy || !source} onClick={extract}>{busy ? 'Extracting colors…' : 'Extract palette'}</button>{busy ? <button className="button" onClick={invalidate}>Cancel</button> : <button className="button button-quiet" onClick={() => { chooseSource(''); setRemoteUrl('') }}>Reset</button>}</div>
        {error && <p className="status status-error" role="alert">{error}</p>}
      </div>
    </section>
    <section className="panel">
      <div className="panel-header"><h2>Extracted palette</h2><label className="field" style={{ margin: 0 }}><span className="sr-only">Color format</span><select aria-label="Color format" value={format} onChange={e => setFormat(e.target.value as typeof format)}><option value="hex">HEX</option><option value="rgb">RGB</option><option value="hsl">HSL</option></select></label></div>
      <div className="panel-body">
        {colors.length ? <><div className="swatches" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>{colors.map(color => <button key={color.hex} className="button" style={{ display: 'block', height: 'auto', padding: 8 }} onClick={() => copy(color[format], format)} aria-label={`Copy ${color[format]}`}><span style={{ display: 'block', background: color.hex, height: 80, borderRadius: 6, marginBottom: 8 }}/><code style={{ display: 'block', fontSize: 12, overflowWrap: 'anywhere' }}>{color[format]}</code><span className="help-text">{color.percentage}% of visible pixels</span></button>)}</div><p className="help-text">{dimensions}</p>
          <div className="toolbar"><button className="button" onClick={() => copy(paletteCss(colors), 'css')}>Copy CSS</button><button className="button" onClick={() => downloadBlob(new Blob([paletteCss(colors)], { type: 'text/css;charset=utf-8' }), 'palette.css', 'color-generator', 'css')}>Download CSS</button><button className="button" onClick={() => downloadBlob(new Blob([JSON.stringify({ version: 1, method: 'weighted-median-cut', matte, colors }, null, 2)], { type: 'application/json' }), 'palette.json', 'color-generator', 'json')}>Download JSON</button></div>
          <div className="form-grid"><label className="field">Text color<select value={pair[0]} onChange={e => setPair([Number(e.target.value), pair[1]])}>{colors.map((c, i) => <option key={c.hex} value={i}>{c.hex}</option>)}</select></label><label className="field">Background color<select value={pair[1]} onChange={e => setPair([pair[0], Number(e.target.value)])}>{colors.map((c, i) => <option key={c.hex} value={i}>{c.hex}</option>)}</select></label></div>
          <div style={{ color: colors[pair[0]].hex, background: colors[pair[1]].hex, padding: 24, borderRadius: 10 }}><strong>Readable by design?</strong><p>Aa · The quick brown fox.</p></div><p className="help-text">Contrast {contrast.toFixed(2)}:1 · {contrast >= 4.5 ? 'Meets WCAG AA for normal text.' : contrast >= 3 ? 'Meets AA only for large text.' : 'Does not meet AA text contrast.'} This checks this pair, not the entire palette.</p>
        </> : <div className="empty-state"><p>Find the colors in your image.</p><p className="help-text">Extract a palette to inspect, copy or export the result.</p></div>}
        <p className="status" role="status">{message}</p>
      </div>
    </section>
  </div>
}
