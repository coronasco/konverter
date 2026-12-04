'use client'
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Download, Minus, Plus, RotateCcw, Upload } from 'lucide-react'
import { animatedSvg, animationOutputs, type AnimationFrame, processSvg, reactComponent, replaceSvgColor, SVG_EXAMPLE, SVG_LIMIT, svgCss, svgDataUri } from '@/lib/svg-engine'
import { byteLength, copyText, downloadBlob, formatBytes } from '@/lib/studio'
import { sizeBucket, trackEvent } from '@/lib/analytics'

const TOOL = 'svg-converter'
type Result = Awaited<ReturnType<typeof processSvg>>
type Tab = 'preview' | 'svg' | 'css' | 'base64' | 'react'
const defaultFrames: AnimationFrame[] = [{ time: 0, opacity: 1, scale: 1, rotate: 0, x: 0, y: 0 }, { time: 50, opacity: .7, scale: .85, rotate: 15, x: 0, y: 0 }, { time: 100, opacity: 1, scale: 1, rotate: 0, x: 0, y: 0 }]

export default function SvgConverter() {
  const [input, setInput] = useState(SVG_EXAMPLE); const [result, setResult] = useState<Result | null>(null)
  const [optimize, setOptimize] = useState(true); const [responsive, setResponsive] = useState(false); const [round, setRound] = useState(false); const [precision, setPrecision] = useState(3)
  const [tab, setTab] = useState<Tab>('preview'); const [mobileTab, setMobileTab] = useState<'input' | 'result'>('input')
  const [zoom, setZoom] = useState(100); const [background, setBackground] = useState('transparent'); const [compare, setCompare] = useState(false)
  const [name, setName] = useState('SvgIcon'); const [typescript, setTypescript] = useState(true)
  const [animation, setAnimation] = useState(false); const [frames, setFrames] = useState(defaultFrames); const [duration, setDuration] = useState(3)
  const [format, setFormat] = useState('png'); const [width, setWidth] = useState(512); const [height, setHeight] = useState(512); const [exportBackground, setExportBackground] = useState('#ffffff'); const [transparent, setTransparent] = useState(true); const [quality, setQuality] = useState(90)
  const [busy, setBusy] = useState(false); const [exporting, setExporting] = useState(false); const [error, setError] = useState(''); const [status, setStatus] = useState('')
  const exportRevision = useRef(0); const revision = useRef(0); const fileRef = useRef<HTMLInputElement>(null); const inputKind = useRef<'example' | 'svg'>('example')
  const conversion = useRef<AbortController | null>(null)
  useEffect(() => {
    const version = revision.current; let cancelled = false; const controller = new AbortController(); conversion.current = controller
    void processSvg(SVG_EXAMPLE, { optimize: true, signal: controller.signal }).then(value => { if (!cancelled && version === revision.current) setResult(value) }).catch(() => {})
    return () => { cancelled = true; controller.abort(); conversion.current?.abort() }
  }, [])
  function invalidate() { conversion.current?.abort(); revision.current++; setBusy(false); setResult(null); setError(''); setStatus('') }
  function changeInput(value: string) { invalidate(); inputKind.current = 'svg'; setInput(value) }
  async function convert(source = input, measure = true) {
    conversion.current?.abort(); const controller = new AbortController(); conversion.current = controller
    const version = ++revision.current; setBusy(true); setError(''); setStatus(''); setResult(null)
    try {
      if (measure) trackEvent('tool_start', { tool_id: TOOL, action: 'convert', input_kind: inputKind.current, size_bucket: sizeBucket(byteLength(source)) })
      await new Promise(resolve => setTimeout(resolve, 0))
      const value = await processSvg(source, { optimize, responsive, signal: controller.signal, ...(round ? { precision } : {}) })
      if (animation) { value.svg = animatedSvg(value.svg, frames, duration); value.resultBytes = byteLength(value.svg) }
      if (version !== revision.current) return
      setResult(value); setStatus('SVG converted. The preview and exports match your current settings.'); setMobileTab('result')
      if (measure) trackEvent('conversion_success', { tool_id: TOOL, action: 'convert', output_format: 'svg', input_kind: inputKind.current })
    } catch (failure) {
      if (version !== revision.current) return
      setError(failure instanceof Error ? failure.message : 'The SVG could not be converted.')
      if (measure) trackEvent('tool_error', { tool_id: TOOL, error_code: 'invalid_input' })
    } finally { if (version === revision.current) setBusy(false) }
  }
  async function chooseFile(file: File | undefined) {
    if (!file) return
    if (file.size > SVG_LIMIT) { setError('SVG files are limited to 5 MB.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'too_large' }); return }
    try { const text = await file.text(); changeInput(text); await convert(text) } catch { setError('The file could not be read. Choose a valid SVG file.') }
  }
  const output = useMemo(() => {
    if (!result) return ''
    if (tab === 'css') return `.svg-background {\n  ${svgCss(result.svg)}\n  background-repeat: no-repeat;\n  background-position: center;\n  background-size: contain;\n}\n`
    if (tab === 'base64') return svgDataUri(result.svg)
    if (tab === 'react') return reactComponent(result.svg, name, typescript)
    return result.svg
  }, [result, tab, name, typescript])
  const colors = result?.colors || []
  const previewSource = useMemo(() => result ? svgDataUri(compare ? result.originalSvg : result.svg) : '', [result, compare])
  const animationCode = useMemo(() => { try { return animationOutputs(frames, duration) } catch { return null } }, [frames, duration])
  const responsiveCss = '.responsive-svg { display: block; width: 100%; height: auto; max-width: 100%; }\n@media (min-width: 768px) { .responsive-svg { max-width: 640px; } }\n@media (min-width: 1024px) { .responsive-svg { max-width: 960px; } }\n.responsive-svg.small { max-width: 200px; }\n.responsive-svg.medium { max-width: 400px; }\n.responsive-svg.large { max-width: 600px; }'
  const outputFormat = tab === 'preview' ? 'svg' : tab === 'react' ? (typescript ? 'tsx' : 'jsx') : tab
  async function copy(value = output, outputType = outputFormat) {
    setStatus(await copyText(value, TOOL, outputType) ? `${outputType.toUpperCase()} copied.` : 'Clipboard access was denied. Select and copy the output manually.')
  }
  function downloadOutput() {
    if (!result) return
    const mime = outputFormat === 'svg' ? 'image/svg+xml' : outputFormat === 'css' ? 'text/css' : 'text/plain'
    downloadBlob(new Blob([output], { type: `${mime};charset=utf-8` }), `konverter.${outputFormat === 'base64' ? 'txt' : outputFormat}`, TOOL, outputFormat)
    setStatus('Download started.')
  }
  async function rasterExport(iconSet = false) {
    if (!result) return
    const sourceVersion = revision.current; const fileVersion = exportRevision.current
    setExporting(true); setError('')
    try {
      const exports = await import('@/lib/export-utils')
      const options = { format, width, height, backgroundColor: transparent ? 'transparent' : exportBackground, quality }
      const blob = iconSet ? await exports.iconSizeZipBlob(result.svg, [16, 24, 32, 48, 64, 128, 256, 512], options) : format === 'pdf' ? await exports.svgPdfBlob(result.svg, options) : await exports.svgImageBlob(result.svg, options)
      if (sourceVersion !== revision.current || fileVersion !== exportRevision.current) { setStatus('Settings changed during export. Generate the file again using the current settings.'); return }
      downloadBlob(blob, iconSet ? 'svg-icon-sizes.zip' : `svg-export-${width}x${height}.${format === 'jpeg' ? 'jpg' : format}`, TOOL, iconSet ? 'zip' : format)
      setStatus(iconSet ? 'Icon size ZIP generated. Download started.' : `${format.toUpperCase()} generated. Download started.`)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Export failed.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'export_failed' }) }
    finally { setExporting(false) }
  }
  async function recolor(old: string, value: string) {
    if (!result) return
    const updated = replaceSvgColor(result.svg, old, value); changeInput(updated); await convert(updated, false)
  }
  function updateFrame(index: number, field: keyof AnimationFrame, value: number) { setFrames(current => current.map((frame, position) => position === index ? { ...frame, [field]: value } : frame)); if (animation) invalidate() }
  const previewStyle = { background: background === 'light' ? '#fff' : background === 'dark' ? '#17211c' : undefined }
  return <section className="workspace" aria-label="SVG conversion workspace">
    <div className="workspace-heading"><h2>SVG Converter</h2><div className="toolbar">
      <button className="button" onClick={() => { invalidate(); setInput(SVG_EXAMPLE); inputKind.current = 'example'; void convert(SVG_EXAMPLE) }}>Load example</button>
      <button className="button button-primary" onClick={() => fileRef.current?.click()}><Upload size={16}/>Upload SVG</button>
      <input ref={fileRef} type="file" accept=".svg,image/svg+xml" aria-label="Upload SVG file" className="visually-hidden" onChange={event => { void chooseFile(event.target.files?.[0]); event.target.value = '' }}/>
    </div></div>
    <div className="mobile-workspace-tabs tabs" aria-label="Workspace panel">
      <button className={`tab ${mobileTab === 'input' ? 'active' : ''}`} aria-pressed={mobileTab === 'input'} onClick={() => setMobileTab('input')}>Input</button>
      <button className={`tab ${mobileTab === 'result' ? 'active' : ''}`} aria-pressed={mobileTab === 'result'} onClick={() => setMobileTab('result')}>Result</button>
    </div>
    <div className="workbench">
      <div className={`panel mobile-panel-${mobileTab === 'input' ? 'visible' : 'hidden'}`} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void chooseFile(event.dataTransfer.files[0]) }}>
        <div className="panel-header"><label htmlFor="svg-source">Source SVG</label><button className="button button-quiet" onClick={() => { changeInput(''); setMobileTab('input') }} aria-label="Clear SVG source"><RotateCcw size={16}/></button></div>
        <textarea id="svg-source" className="code-editor" value={input} spellCheck={false} onChange={event => changeInput(event.target.value)} placeholder="Paste SVG code here, or drop an SVG file." aria-describedby="svg-source-help" />
        <div className="panel-body"><span id="svg-source-help" className="help-text">Paste, upload or drop SVG. Up to 5 MB. {formatBytes(byteLength(input))}.</span></div>
      </div>
      <div className={`panel mobile-panel-${mobileTab === 'result' ? 'visible' : 'hidden'}`}>
        <div className="tabs" aria-label="Output format">{(['preview', 'svg', 'css', 'base64', 'react'] as const).map(value => <button key={value} className={`tab ${tab === value ? 'active' : ''}`} aria-pressed={tab === value} onClick={() => setTab(value)}>{value === 'preview' ? 'Preview' : value === 'react' ? 'React' : value === 'base64' ? 'Base64' : value.toUpperCase()}</button>)}</div>
        {tab === 'preview' ? <>
          <div className="toolbar panel-body svg-preview-controls"><label className="field">Background<select aria-label="Preview background" value={background} onChange={event => setBackground(event.target.value)}><option value="transparent">Transparent</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <div className="svg-preview-zoom"><button className="button" onClick={() => setZoom(100)}>Fit</button><button className="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(25, value - 25))}><Minus size={16}/></button><span className="help-text">{zoom}%</span><button className="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(300, value + 25))}><Plus size={16}/></button></div>
          </div>
          <div className="preview-canvas" style={{ ...previewStyle, minHeight: 270, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {result ? <img src={previewSource} alt={compare ? 'Original sanitized SVG preview' : 'Converted SVG preview'} style={{ width: `${zoom * .6}%`, minWidth: `${zoom * .6}%`, maxWidth: 'none', height: 'auto', maxHeight: zoom <= 100 ? 240 : undefined }}/> : <p className="help-text">{busy ? 'Converting SVG…' : 'Convert your SVG to see the result.'}</p>}
          </div>
          <div className="panel-body"><label><input type="checkbox" checked={compare} disabled={!result} onChange={event => setCompare(event.target.checked)}/> Compare original (sanitized)</label></div>
        </> : <>
          {tab === 'react' && <div className="panel-body form-grid"><label className="field">Component name<input value={name} onChange={event => setName(event.target.value)} /></label><label className="field">Language<select value={typescript ? 'tsx' : 'jsx'} onChange={event => setTypescript(event.target.value === 'tsx')}><option value="tsx">TypeScript (TSX)</option><option value="jsx">JavaScript (JSX)</option></select></label></div>}
          <textarea className="code-editor" aria-label={`${outputFormat.toUpperCase()} output`} value={output} readOnly spellCheck={false} placeholder="Your converted output will appear here."/>
        </>}
        <div className="toolbar panel-body"><button className="button" disabled={!result} onClick={() => void copy()}><Copy size={16}/>Copy {outputFormat.toUpperCase()}</button><button className="button" disabled={!result} onClick={downloadOutput}><Download size={16}/>Download {outputFormat.toUpperCase()}</button></div>
      </div>
    </div>
    <div className="toolbar svg-action-bar">
      <div className="toolbar"><label><input type="checkbox" checked={optimize} onChange={event => { setOptimize(event.target.checked); invalidate() }}/> Optimize</label>
      <label><input type="checkbox" checked={responsive} onChange={event => { setResponsive(event.target.checked); invalidate() }}/> Responsive</label></div>
      {busy && <button className="button" onClick={() => { invalidate(); setStatus('Conversion cancelled.') }}>Cancel conversion</button>}
      <button className="button button-primary" onClick={() => void convert()} disabled={busy || !input.trim()}>{busy ? 'Converting…' : 'Convert SVG'}</button>
    </div>
    {result && <div className="metrics-row"><span>Source: {formatBytes(result.originalBytes)}</span><span>Result: {formatBytes(result.resultBytes)}</span><span>{result.resultBytes <= result.originalBytes ? `${((1 - result.resultBytes / result.originalBytes) * 100).toFixed(1)}% smaller` : `${((result.resultBytes / result.originalBytes - 1) * 100).toFixed(1)}% larger`}</span></div>}
    {error && <p className="status status-error" role="alert">{error}</p>}{status && <p className="status" role="status">{status}</p>}
    {result?.warnings.map(warning => <p key={warning} className="help-text">{warning}</p>)}
    <p className="help-text">SVG, CSS background, Base64, JSX and TSX. Processed locally. Scripts, active content and external references are removed from previews and exports.</p>
    <details className="panel"><summary className="panel-header">Advanced options, color and image exports</summary><div className="panel-body">
      <div className="form-grid"><label><input type="checkbox" checked={round} onChange={event => { setRound(event.target.checked); invalidate() }}/> Round coordinates (may change fine detail)</label><label className="field">Decimal places<input type="number" min="1" max="8" disabled={!round} value={precision} onChange={event => { setPrecision(Number(event.target.value)); invalidate() }}/></label></div>
      <p className="help-text">Default optimization preserves coordinates, viewBox, gradients, clipping and transforms. Coordinate rounding is optional and may affect precision.</p>
      <h3>Edit colors</h3><div className="toolbar">{colors.length ? colors.map(color => <label className="field" key={color}><span>{color}</span><input type="color" aria-label={`Replace ${color}`} value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#087f5b'} onChange={event => void recolor(color, event.target.value)}/></label>) : <p className="help-text">Convert an SVG with solid colors to edit them. Gradient references and “none” are preserved.</p>}</div>
      <h3>Image and PDF export</h3><div className="form-grid">
        <label className="field">Format<select value={format} onChange={event => { exportRevision.current++; setFormat(event.target.value) }}><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option><option value="pdf">PDF (raster)</option></select></label>
        <label className="field">Width (px)<input type="number" min="1" max="4096" value={width} onChange={event => { exportRevision.current++; setWidth(Number(event.target.value)) }}/></label><label className="field">Height (px)<input type="number" min="1" max="4096" value={height} onChange={event => { exportRevision.current++; setHeight(Number(event.target.value)) }}/></label>
        <label className="field">Background<input type="color" value={exportBackground} onChange={event => { exportRevision.current++; setExportBackground(event.target.value) }}/></label><label><input type="checkbox" checked={transparent} onChange={event => { exportRevision.current++; setTransparent(event.target.checked) }}/> Transparent background</label><label className="field">JPEG / WebP quality<input type="number" min="1" max="100" value={quality} onChange={event => { exportRevision.current++; setQuality(Number(event.target.value)) }}/></label>
      </div><p className="help-text">The SVG is fitted without stretching. Maximum 4096 × 4096 pixels. JPEG uses a white background when transparency is selected. PDF contains a raster image at the chosen dimensions. Unsupported browser formats produce an explicit error.</p>
      <div className="toolbar"><button className="button button-primary" disabled={!result || exporting} onClick={() => void rasterExport()}>{exporting ? 'Generating file…' : `Download ${format.toUpperCase()}`}</button><button className="button" disabled={!result || exporting} onClick={() => void rasterExport(true)}>Download icon sizes ZIP</button></div>
      <h3>Responsive SVG</h3><p className="help-text">Enable Responsive, convert, then add <code>className / class: responsive-svg</code> to the result. The viewBox controls the aspect ratio; no invented dimensions are added.</p><pre className="output-code">{responsiveCss}</pre><button className="button" onClick={() => void copy(responsiveCss, 'css')}>Copy responsive CSS</button>
    </div></details>
    <details className="panel"><summary className="panel-header">Animation editor</summary><div className="panel-body">
      <div className="toolbar"><label><input type="checkbox" checked={animation} onChange={event => { setAnimation(event.target.checked); invalidate() }}/> Include animation in SVG</label><label className="field">Duration (seconds)<input type="number" min="0.1" max="60" step="0.1" value={duration} onChange={event => { setDuration(Number(event.target.value)); if (animation) invalidate() }}/></label></div>
      <p className="help-text">Edit keyframes, then Convert SVG. Animation respects reduced-motion preferences. Export CSS or Web Animations code independently; input is never evaluated.</p>
      {frames.map((frame, index) => <fieldset key={index} className="panel-body"><legend>Keyframe {index + 1}</legend><div className="form-grid">{(['time', 'opacity', 'scale', 'rotate', 'x', 'y'] as const).map(field => <label className="field" key={field}>{({ time: 'Time (%)', opacity: 'Opacity', scale: 'Scale', rotate: 'Rotation (deg)', x: 'X (px)', y: 'Y (px)' })[field]}<input type="number" step={field === 'opacity' || field === 'scale' ? '.1' : '1'} value={frame[field]} onChange={event => updateFrame(index, field, Number(event.target.value))}/></label>)}</div><button className="button button-quiet" disabled={frames.length <= 2} onClick={() => { setFrames(current => current.filter((_, position) => index !== position)); if (animation) invalidate() }}>Remove keyframe</button></fieldset>)}
      <div className="toolbar"><button className="button" disabled={frames.length >= 20} onClick={() => { const time = Array.from({ length: 101 }, (_, index) => index).find(value => !frames.some(frame => frame.time === value)) || 1; setFrames(current => [...current, { time, opacity: 1, scale: 1, rotate: 0, x: 0, y: 0 }]); if (animation) invalidate() }}>Add keyframe</button><button className="button" disabled={!animationCode} onClick={() => animationCode && void copy(animationCode.css, 'css')}>Copy animation CSS</button><button className="button" disabled={!animationCode} onClick={() => animationCode && void copy(animationCode.js, 'text')}>Copy animation JavaScript</button></div>
      {!animationCode && <p className="status status-error" role="alert">Check keyframe ranges and duplicate times before exporting animation.</p>}
      {animationCode && <pre className="output-code">{animationCode.css}</pre>}
    </div></details>
  </section>
}
