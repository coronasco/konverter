'use client'
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { faviconZip, generateFaviconPack, guessAppName, type FaviconPack, type FaviconRenderOptions } from '@/lib/favicon-pack'
import { copyText, downloadBlob, formatBytes } from '@/lib/studio'
import { SVG_EXAMPLE } from '@/lib/svg-engine'
import { trackEvent } from '@/lib/analytics'

const TOOL = 'favicon-generator'
const defaults: FaviconRenderOptions = { appName: 'My app', shortName: 'My app', description: '', themeColor: '#087f5b', backgroundColor: '#ffffff', startUrl: '/', scope: '/', assetPath: '/', transparent: true, paddingPercent: 12, maskablePaddingPercent: 20 }
export default function FaviconPwaGenerator() {
  const [source, setSource] = useState<Blob | null>(null); const [sourceName, setSourceName] = useState(''); const [options, setOptions] = useState(defaults)
  const [pack, setPack] = useState<FaviconPack | null>(null); const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0)
  const [exporting, setExporting] = useState(false); const [error, setError] = useState(''); const [status, setStatus] = useState('')
  const [codeTab, setCodeTab] = useState<'html' | 'manifest'>('html'); const [safeArea, setSafeArea] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null); const task = useRef<AbortController | null>(null); const version = useRef(0); const isExample = useRef(false)
  useEffect(() => () => task.current?.abort(), [])
  function invalidate() { version.current++; task.current?.abort(); setPack(null); setBusy(false); setError(''); setStatus(''); setProgress(0) }
  function update<K extends keyof FaviconRenderOptions>(key: K, value: FaviconRenderOptions[K]) { invalidate(); setOptions(current => ({ ...current, [key]: value })) }
  async function file(file: File | undefined) {
    if (!file) return
    invalidate()
    if (file.size > 10 * 1024 * 1024) { setError('Source files are limited to 10 MB.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'too_large' }); return }
    if (!/\.(svg|png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) { setError('Choose an SVG, PNG, JPEG, WebP, GIF, BMP or AVIF image.'); return }
    let input: Blob = file
    if (/\.svg$/i.test(file.name)) input = new Blob([await file.text()], { type: 'image/svg+xml' })
    setSource(input); setSourceName(file.name); isExample.current = false
    setOptions(current => ({ ...current, appName: guessAppName(file.name) || 'My app', shortName: (guessAppName(file.name) || 'My app').slice(0, 24) }))
  }
  function example() { invalidate(); setSource(new Blob([SVG_EXAMPLE], { type: 'image/svg+xml' })); setSourceName('example.svg'); isExample.current = true }
  async function generate() {
    if (!source) return
    const id = ++version.current; const controller = new AbortController(); task.current = controller
    setBusy(true); setPack(null); setError(''); setStatus(''); setProgress(0)
    trackEvent('tool_start', { tool_id: TOOL, action: 'generate', input_kind: isExample.current ? 'example' : 'image' })
    try {
      const output = await generateFaviconPack(source, options, done => { if (id === version.current) setProgress(done) }, controller.signal)
      if (id !== version.current) return
      setPack(output); setStatus('All favicon and PWA assets generated. The ZIP is ready.')
      trackEvent('conversion_success', { tool_id: TOOL, action: 'generate', output_format: 'zip', input_kind: isExample.current ? 'example' : 'image' })
    } catch (failure) { if (id === version.current) { setError(failure instanceof Error ? failure.message : 'The icons could not be generated.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'conversion_failed' }) } }
    finally { if (id === version.current) setBusy(false) }
  }
  async function downloadZip() {
    if (!pack) return
    const id = version.current; setExporting(true); setError('')
    try { const blob = await faviconZip(pack); if (id !== version.current) { setStatus('Settings changed. Generate the current assets before downloading.'); return } downloadBlob(blob, 'favicon-pwa-pack.zip', TOOL, 'zip'); setStatus('ZIP generated. Download started.') }
    catch { setError('The ZIP could not be created. Please try again.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'export_failed' }) }
    finally { setExporting(false) }
  }
  async function copy() { if (pack) setStatus(await copyText(codeTab === 'html' ? pack.html : pack.manifest, TOOL, codeTab) ? `${codeTab === 'html' ? 'HTML' : 'Manifest'} copied.` : 'Clipboard access denied. Select and copy the code manually.') }
  const maskable = pack?.assets.find(asset => asset.fileName === 'maskable-icon-192x192.png')
  return <section className="workspace" aria-label="Favicon and PWA asset generator">
    <div className="workbench"><div className="panel"><div className="panel-header"><h2>Source and app settings</h2></div><div className="panel-body">
      <div className="upload-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void file(event.dataTransfer.files[0]) }}>
        <p>Start with your app icon or logo.</p><div className="toolbar"><button className="button button-primary" onClick={() => inputRef.current?.click()}><Upload size={16}/>Choose image</button><button className="button" onClick={example}>Load example</button></div>
        <input ref={inputRef} className="visually-hidden" type="file" accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif" aria-label="Upload favicon source image" onChange={event => { void file(event.target.files?.[0]); event.target.value = '' }}/>
        <p className="help-text">SVG, PNG, JPEG, WebP, GIF, BMP or AVIF. Up to 10 MB / 40 megapixels. Raster animations use their first decoded frame.</p>
        {source && <p className="help-text">{sourceName} · {formatBytes(source.size)}</p>}
      </div>
      <div className="form-grid"><label className="field">App name<input value={options.appName} maxLength={80} onChange={event => update('appName', event.target.value)}/></label><label className="field">Short name<input value={options.shortName} maxLength={24} onChange={event => update('shortName', event.target.value)}/></label></div>
      <label className="field">Description<textarea rows={2} value={options.description} onChange={event => update('description', event.target.value)}/></label>
      <div className="form-grid"><label className="field">Theme color<input type="color" value={options.themeColor} onChange={event => update('themeColor', event.target.value)}/></label><label className="field">Background color<input type="color" value={options.backgroundColor} onChange={event => update('backgroundColor', event.target.value)}/></label></div>
      <label><input type="checkbox" checked={options.transparent} onChange={event => update('transparent', event.target.checked)}/> Transparent regular icons</label><p className="help-text">Maskable icons always use an opaque background.</p>
      <div className="form-grid"><label className="field">Regular padding (%)<input type="number" min="0" max="40" value={options.paddingPercent} onChange={event => update('paddingPercent', Number(event.target.value))}/></label><label className="field">Maskable padding (%)<input type="number" min="0" max="40" value={options.maskablePaddingPercent} onChange={event => update('maskablePaddingPercent', Number(event.target.value))}/></label></div>
      <details><summary>App paths</summary><div className="form-grid"><label className="field">Start URL<input value={options.startUrl} onChange={event => update('startUrl', event.target.value)}/></label><label className="field">Scope<input value={options.scope} onChange={event => update('scope', event.target.value)}/></label><label className="field">Asset directory<input value={options.assetPath} onChange={event => update('assetPath', event.target.value)}/></label></div><p className="help-text">Use paths on your own website. Scope and asset directory end with /. Put the ZIP files in the chosen public asset directory.</p></details>
      <div className="toolbar"><button className="button button-primary" disabled={!source || busy} onClick={() => void generate()}>{busy ? `Generating ${progress}/7…` : 'Generate assets'}</button>{busy && <button className="button" onClick={() => { invalidate(); setStatus('Generation cancelled. Your source and settings are preserved.') }}>Cancel</button>}<button className="button" disabled={!pack || exporting} onClick={() => void downloadZip()}><Download size={16}/>{exporting ? 'Creating ZIP…' : 'Download ZIP'}</button></div>
      {busy && <progress max={7} value={progress} aria-label="Generated icons"/>}{error && <p className="status status-error" role="alert">{error}</p>}{status && <p className="status" role="status">{status}</p>}
    </div></div>
    <div className="panel"><div className="panel-header"><h2>Icons and installation</h2></div><div className="panel-body">
      {pack ? <>
        <div className="toolbar" style={{ alignItems: 'end', flexWrap: 'wrap' }}>{pack.assets.filter(asset => asset.size < 192).map(asset => <figure key={asset.fileName} style={{ margin: 0 }}><div className="preview-canvas" style={{ padding: 8 }}><img src={asset.dataUrl} alt={`${asset.size} pixel favicon preview`} width={asset.size} height={asset.size}/></div><figcaption className="help-text">{asset.size} × {asset.size}, actual size</figcaption></figure>)}</div>
        <h3>Maskable safe area</h3>{maskable && <div style={{ position: 'relative', width: 192, height: 192, margin: '16px auto' }}><img src={maskable.dataUrl} alt="Maskable icon with safe-area overlay" width={192} height={192}/>{safeArea && <span aria-hidden="true" style={{ position: 'absolute', width: '80%', height: '80%', inset: '10%', border: '2px dashed #e54747', borderRadius: '50%', boxSizing: 'border-box' }}/>}</div>}
        <label><input type="checkbox" checked={safeArea} onChange={event => setSafeArea(event.target.checked)}/> Show central 80% safe circle</label><p className="help-text">The complete logo is fitted inside the safe circle without stretching. The background fills the full icon.</p>
        <h3>Generated files</h3><div className="file-list">{pack.assets.map(asset => <div className="toolbar" key={asset.fileName}><span className="help-text" style={{ flex: 1 }}>{asset.fileName} · {asset.size} × {asset.size}</span><button className="button button-quiet" onClick={() => downloadBlob(asset.blob, asset.fileName, TOOL, 'png')} aria-label={`Download ${asset.fileName}`}><Download size={16}/></button></div>)}<p className="help-text">favicon.ico · real 16 × 16 and 32 × 32 entries{pack.svg ? ' · favicon.svg included' : ''}</p></div>
        <div className="tabs" aria-label="Integration output"><button className={`tab ${codeTab === 'html' ? 'active' : ''}`} aria-pressed={codeTab === 'html'} onClick={() => setCodeTab('html')}>HTML snippet</button><button className={`tab ${codeTab === 'manifest' ? 'active' : ''}`} aria-pressed={codeTab === 'manifest'} onClick={() => setCodeTab('manifest')}>Manifest</button></div>
        <textarea className="code-editor" aria-label={codeTab === 'html' ? 'Favicon HTML integration' : 'Web app manifest'} readOnly value={codeTab === 'html' ? pack.html : pack.manifest}/>
        <div className="toolbar"><button className="button" onClick={() => void copy()}>Copy {codeTab === 'html' ? 'HTML' : 'manifest'}</button><button className="button" onClick={() => downloadBlob(new Blob([codeTab === 'html' ? pack.html : pack.manifest], { type: codeTab === 'html' ? 'text/html' : 'application/manifest+json' }), codeTab === 'html' ? 'integration.html' : 'site.webmanifest', TOOL, codeTab)}>Download {codeTab === 'html' ? 'HTML' : 'manifest'}</button></div>
      </> : <div className="preview-canvas" style={{ minHeight: 320, display: 'grid', placeContent: 'center', padding: 24 }}><p>Your favicon pack will appear here.</p><p className="help-text">PNG 16 / 32 / 180 / 192 / 512, maskable icons, ICO and a web manifest.</p></div>}
      <p className="help-text">Generated in your browser. SVG is included only for a safe SVG source. App installation also depends on HTTPS and the browser’s installability requirements.</p>
    </div></div></div>
  </section>
}
