'use client'
/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { buildIconZip, generateReactComponent, generateSprite, generateVueComponent, parseIconBatch, type IconPackOptions } from '@/lib/svg-icon-pack'
import { SVG_EXAMPLE, SVG_LIMIT, svgDataUri } from '@/lib/svg-engine'
import { copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
const TOOL = 'svg-icon-pack-generator'
type Source = { name: string; content: string; key: number }
export default function SvgIconPackGenerator() {
  const [sources, setSources] = useState<Source[]>([]); const [useCurrentColor, setUseCurrentColor] = useState(false)
  const [options, setOptions] = useState<IconPackOptions>({ react: true, vue: true, sprite: true, index: true })
  const [selected, setSelected] = useState(0); const [tab, setTab] = useState<'react' | 'vue' | 'sprite'>('react')
  const [status, setStatus] = useState(''); const [error, setError] = useState(''); const [reading, setReading] = useState(false); const [exporting, setExporting] = useState(false)
  const revision = useRef(0); const fileRef = useRef<HTMLInputElement>(null); const sequence = useRef(0)
  const batch = useMemo(() => parseIconBatch(sources, useCurrentColor), [sources, useCurrentColor])
  const active = batch.icons[Math.min(selected, Math.max(0, batch.icons.length - 1))]
  const output = useMemo(() => !active ? '' : tab === 'react' ? generateReactComponent(active) : tab === 'vue' ? generateVueComponent(active) : generateSprite(batch.icons), [active, tab, batch.icons])
  async function upload(list: FileList | File[]) {
    const id = ++revision.current; const files = Array.from(list); setError(''); setStatus('')
    if (sources.length + files.length > 100) { setError('A pack can contain up to 100 SVG files.'); return }
    if (files.some(file => file.size > SVG_LIMIT) || files.reduce((total, file) => total + file.size, sources.reduce((total, source) => total + new TextEncoder().encode(source.content).length, 0)) > 20 * 1024 * 1024) { setError('Use SVGs up to 5 MB each, with a combined limit of 20 MB.'); return }
    setReading(true)
    try {
      const additions = await Promise.all(files.map(async file => ({ name: file.name, content: await file.text(), key: sequence.current++ })))
      if (id !== revision.current) return; setSources(current => [...current, ...additions]); trackEvent('tool_start', { tool_id: TOOL, action: 'upload', input_kind: 'file' })
    } catch { setError('One of the selected files could not be read. Try a smaller batch.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'invalid_file' }) }
    finally { setReading(false) }
  }
  function example() { revision.current++; setSources([{ name: 'leaf.svg', content: SVG_EXAMPLE, key: sequence.current++ }, { name: 'leaf.svg', content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="paint"><stop stop-color="#087f5b"/><stop offset="1" stop-color="#6fe7b1"/></linearGradient></defs><rect x="4" y="4" width="24" height="24" rx="8" fill="url(#paint)"/></svg>', key: sequence.current++ }]); setStatus('Example loaded: duplicate filenames are resolved automatically.'); setError(''); setSelected(0) }
  async function zip() {
    if (batch.errors.length) { setError('Remove or fix the files with errors before exporting the complete pack.'); return }
    const id = revision.current; setExporting(true); setError(''); setStatus('')
    try {
      const blob = await buildIconZip(batch.icons, options)
      if (id !== revision.current) { setStatus('The pack changed during export. Download it again to use the current files and options.'); return }
      trackEvent('conversion_success', { tool_id: TOOL, action: 'generate', output_format: 'zip' }); downloadBlob(blob, 'svg-icon-pack.zip', TOOL, 'zip'); setStatus(`${batch.icons.length} icons exported with the selected formats and usage instructions.`)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The icon pack could not be created.'); trackEvent('tool_error', { tool_id: TOOL, error_code: 'export_failed' }) }
    finally { setExporting(false) }
  }
  const format = tab === 'react' ? 'tsx' : tab === 'vue' ? 'vue' : 'svg'
  return <section className="workspace" aria-label="SVG icon pack workspace"><div className="workbench">
    <div className="panel"><div className="panel-header"><h2>SVG files</h2></div><div className="panel-body">
      <div className="upload-zone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void upload(event.dataTransfer.files) }}><p>Drop your icons here, or choose SVG files.</p><div className="toolbar"><button className="button button-primary" disabled={reading} onClick={() => fileRef.current?.click()}><Upload size={16}/>{reading ? 'Reading files…' : 'Upload SVGs'}</button><button className="button" onClick={example}>Load example</button></div><p className="help-text">Up to 100 SVGs, 5 MB each and 20 MB total.</p><input ref={fileRef} className="visually-hidden" type="file" multiple accept=".svg,image/svg+xml" aria-label="Upload multiple SVG icons" onChange={event => { if (event.target.files) void upload(event.target.files); event.target.value = '' }}/></div>
      <label><input type="checkbox" checked={useCurrentColor} onChange={event => { revision.current++; setUseCurrentColor(event.target.checked); setStatus('') }}/> Use currentColor for solid fills and strokes</label><p className="help-text">Gradients, patterns, none and opacity are preserved. Original colors are kept by default.</p>
      {sources.length > 0 && <div className="toolbar"><span className="help-text">{batch.icons.length} valid / {sources.length} selected</span><button className="button button-quiet" onClick={() => { revision.current++; setSources([]); setStatus(''); setError('') }}>Clear all</button></div>}
      <div className="file-list">{sources.map((source, index) => {
        const failed = batch.errors.find(item => item.index === index); const iconIndex = index - batch.errors.filter(item => item.index < index).length; const icon = batch.icons[iconIndex]
        return <div key={source.key} className="panel-body" style={{ borderBottom: '1px solid var(--border)' }}><div className="toolbar"><button className="button button-quiet" disabled={Boolean(failed)} aria-pressed={!failed && selected === iconIndex} onClick={() => setSelected(iconIndex)} style={{ flex: 1, justifyContent: 'start', minWidth: 0, overflowWrap: 'anywhere' }}>{!failed && icon && <img src={svgDataUri(icon.svg)} width={36} height={36} alt=""/>}{source.name}</button><button className="button button-quiet" aria-label={`Remove ${source.name}`} onClick={() => { revision.current++; setSources(current => current.filter(item => item.key !== source.key)) }}><Trash2 size={16}/></button></div>{failed ? <p className="status status-error" role="alert">{failed.error}</p> : <p className="help-text">{icon?.componentName} · {icon?.fileName}.svg</p>}</div>
      })}</div>
      <h3>ZIP contents</h3><div className="toolbar">{(['react', 'vue', 'sprite', 'index'] as const).map(key => <label key={key}><input type="checkbox" checked={options[key]} onChange={event => { revision.current++; setOptions(current => ({ ...current, [key]: event.target.checked })); setStatus('') }}/>{({ react: 'React', vue: 'Vue', sprite: 'SVG sprite', index: 'Barrel exports' })[key]}</label>)}</div>
      <button className="button button-primary" disabled={!batch.icons.length || batch.errors.length > 0 || exporting || reading} onClick={() => void zip()}><Download size={16}/>{exporting ? 'Building ZIP…' : 'Download ZIP'}</button>
      {batch.errors.length > 0 && <p className="status status-error" role="alert">{batch.errors.length} file(s) need attention. The complete pack cannot be exported until these files are fixed or removed.</p>}{error && <p className="status status-error" role="alert">{error}</p>}{status && <p className="status" role="status">{status}</p>}
    </div></div>
    <div className="panel"><div className="panel-header"><h2>{active ? active.componentName : 'Component preview'}</h2></div><div className="panel-body">
      <div className="preview-canvas" style={{ minHeight: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        {active ? <><img src={svgDataUri(active.svg)} width={80} height={80} alt={`${active.componentName} at 80 pixels`}/><img src={svgDataUri(active.svg)} width={32} height={32} alt={`${active.componentName} at 32 pixels`}/></> : <p className="help-text">Add SVG files to preview your icon pack.</p>}
      </div>
      {active?.warnings.map(warning => <p className="help-text" key={warning}>{warning}</p>)}
      <div className="tabs" aria-label="Icon component format">{(['react', 'vue', 'sprite'] as const).map(value => <button key={value} className={`tab ${tab === value ? 'active' : ''}`} aria-pressed={tab === value} onClick={() => setTab(value)}>{value === 'react' ? 'React TSX' : value === 'vue' ? 'Vue' : 'SVG sprite'}</button>)}</div>
      <textarea className="code-editor" aria-label="Generated icon code" readOnly value={output} spellCheck={false} placeholder="Generated components appear here."/>
      <div className="toolbar"><button className="button" disabled={!output} onClick={async () => setStatus(await copyText(output, TOOL, format) ? 'Code copied.' : 'Clipboard access denied. Copy the code manually.')}>Copy {format.toUpperCase()}</button><button className="button" disabled={!output} onClick={() => { downloadBlob(new Blob([output], { type: format === 'svg' ? 'image/svg+xml' : 'text/plain' }), tab === 'sprite' ? 'sprite.svg' : `${active?.componentName}.${format}`, TOOL, format); setStatus('Download started.') }}>Download {format.toUpperCase()}</button></div>
      <p className="help-text">React 18+ and Vue 3.5+ components use useId() for independent instances, including repeated gradients and clipping. The ZIP includes a README, sanitized SVGs and the selected formats.</p><p className="help-text">Names beginning with digits, reserved names and duplicate filenames are normalized. Input files are processed locally.</p>
    </div></div>
  </div></section>
}
