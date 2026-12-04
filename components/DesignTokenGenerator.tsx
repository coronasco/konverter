'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowDownToLine, Copy, FileUp, Palette, RefreshCw } from 'lucide-react'
import { copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { DEFAULT_TOKENS, generateTokenBundle, importTokenConfig, type TokenInput } from '@/lib/design-token-utils'

type Bundle = ReturnType<typeof generateTokenBundle>
type Format = 'css' | 'json' | 'tailwindV3' | 'tailwindV4'
const eventFormat = (format: Format) => format === 'tailwindV3' ? 'tailwind-v3' : format === 'tailwindV4' ? 'tailwind-v4' : format
const FORMATS: { id: Format; label: string; filename: string; mime: string }[] = [
  { id: 'css', label: 'CSS variables', filename: 'tokens.css', mime: 'text/css;charset=utf-8' },
  { id: 'json', label: 'JSON', filename: 'tokens.json', mime: 'application/json;charset=utf-8' },
  { id: 'tailwindV3', label: 'Tailwind v3', filename: 'tailwind.config.mjs', mime: 'text/javascript;charset=utf-8' },
  { id: 'tailwindV4', label: 'Tailwind v4', filename: 'theme.css', mime: 'text/css;charset=utf-8' },
]
function TokenPreview({ bundle, dark }: { bundle: Bundle; dark: boolean }) {
  const [clicked, setClicked] = useState(false)
  const variables = { ...bundle.variables, ...(dark ? bundle.darkVariables : {}) }
  return <div style={{ backgroundColor: dark ? '#101612' : '#ffffff', borderRadius: 12, overflow: 'hidden' }}><div className="token-preview" style={{ ...variables, backgroundColor: 'var(--kv-color-surface)', color: 'var(--kv-color-text)', padding: 'max(16px, var(--kv-space-md))', fontFamily: 'var(--kv-font-sans)', borderRadius: 'var(--kv-radius-md)', boxShadow: 'var(--kv-shadow-md)', border: '1px solid var(--kv-color-border)', fontSize: 'var(--kv-font-size-base)', lineHeight: 'var(--kv-line-height-base)' } as CSSProperties}>
    <span style={{ color: 'var(--kv-color-text-muted)', fontSize: 'var(--kv-font-size-sm)' }}>{dark ? 'Dark theme' : 'Light theme'}</span><h3 style={{ fontSize: 'var(--kv-font-size-xl)', margin: 'var(--kv-space-sm) 0', lineHeight: 'var(--kv-line-height-tight)' }}>A system that fits.</h3><p style={{ color: 'var(--kv-color-text-muted)', margin: 'var(--kv-space-sm) 0' }}>Your palette, spacing, typography and shape working together.</p><button type="button" className="button" onClick={() => setClicked(value => !value)} style={{ background: 'var(--kv-color-brand-500)', color: '#ffffff', borderColor: 'transparent', borderRadius: 'var(--kv-radius-sm)', fontFamily: 'inherit' }}>{clicked ? 'Style applied' : 'Try the button'}</button><p aria-live="polite" style={{ fontSize: 'var(--kv-font-size-sm)', margin: 'var(--kv-space-sm) 0 0' }}>{clicked ? 'Preview interaction complete.' : 'Interactive component preview.'}</p>
  </div></div>
}
export default function DesignTokenGenerator() {
  const [input, setInput] = useState<TokenInput>({ ...DEFAULT_TOKENS })
  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [format, setFormat] = useState<Format>('css')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const preview = useMemo(() => { try { return { bundle: generateTokenBundle(input), error: '' } } catch (issue) { return { bundle: null, error: issue instanceof Error ? issue.message : 'Invalid token settings.' } } }, [input])
  const selected = FORMATS.find(item => item.id === format)!
  function update<K extends keyof TokenInput>(key: K, value: TokenInput[K]) { setInput(previous => ({ ...previous, [key]: value })); setBundle(null); setCopied(false); setError(''); setStatus('') }
  function generate() {
    try { const next = generateTokenBundle(input); setBundle(next); setError(''); setCopied(false); setStatus('CSS, JSON and both Tailwind formats are ready.'); trackEvent('tool_start', { tool_id: 'design-token-generator', action: 'generate' }); trackEvent('conversion_success', { tool_id: 'design-token-generator', action: 'generate', output_format: eventFormat(format) }) }
    catch (issue) { setBundle(null); setError(issue instanceof Error ? issue.message : 'Invalid settings.'); trackEvent('tool_error', { tool_id: 'design-token-generator', error_code: 'invalid_input' }) }
  }
  async function importConfig(file?: File) {
    if (!file) return
    if (file.size > 20000) { setError('Token configurations are limited to 20 KB.'); return }
    try { const next = importTokenConfig(await file.text()); setInput(next); setBundle(null); setCopied(false); setError(''); setStatus('Configuration imported. Generate the export files when ready.') }
    catch (issue) { setError(issue instanceof Error ? issue.message : 'Configuration import failed.') }
  }
  const colors = [['brand', 'Brand'], ['accent', 'Accent'], ['surface', 'Light surface'], ['text', 'Light text'], ...(input.includeDarkMode ? [['darkSurface', 'Dark surface'], ['darkText', 'Dark text']] : [])] as [keyof Pick<TokenInput, 'brand' | 'accent' | 'surface' | 'text' | 'darkSurface' | 'darkText'>, string][]
  return <div className="tool-workspace">
    <div className="workbench token-workbench">
      <section className="panel" aria-labelledby="tokens-input-title"><div className="panel-header"><h2 id="tokens-input-title"><Palette size={17} />Foundation</h2><button className="button button-quiet" onClick={() => { setInput({ ...DEFAULT_TOKENS }); setBundle(null); setStatus(''); setError(''); setCopied(false) }}>Reset</button></div><div className="panel-body">
        <div className="form-grid">{colors.map(([key, title]) => <label className="field" key={key} htmlFor={`token-${key}`}>{title}<div className="color-input"><span className="color-chip" style={{ backgroundColor: input[key] }} aria-hidden="true" /><input id={`token-${key}`} type="text" spellCheck={false} value={input[key]} onChange={event => update(key, event.target.value)} /></div></label>)}</div><p className="help-text">HEX colors, including alpha: #RGB, #RGBA, #RRGGBB or #RRGGBBAA.</p>
        <label className="check-field"><input type="checkbox" checked={input.includeDarkMode} onChange={event => update('includeDarkMode', event.target.checked)} />Include dark theme</label>
        <div className="form-grid">{([{ key: 'spacingBase', label: 'Spacing base (rem)', min: 0, max: 10, step: 0.125 }, { key: 'radiusBase', label: 'Radius base (rem)', min: 0, max: 10, step: 0.125 }, { key: 'fontSizeBase', label: 'Base font size (rem)', min: 0.5, max: 4, step: 0.125 }, { key: 'lineHeightBase', label: 'Line height', min: 0.8, max: 3, step: 0.05 }] as const).map(field => <label className="field" htmlFor={`token-${field.key}`} key={field.key}>{field.label}<input id={`token-${field.key}`} type="number" min={field.min} max={field.max} step={field.step} value={input[field.key]} onChange={event => update(field.key, Number(event.target.value))} /></label>)}</div>
        <label className="field" htmlFor="token-font">CSS font stack<input id="token-font" value={input.fontFamily} onChange={event => update('fontFamily', event.target.value)} placeholder={'"Avenir Next", sans-serif'} /></label><label className="field" htmlFor="token-shadow">Shadow strength<input id="token-shadow" type="number" min="0" max="2" step="0.1" value={input.shadowStrength} onChange={event => update('shadowStrength', Number(event.target.value))} /></label>
        <div className="toolbar"><button className="button button-primary" onClick={generate}><RefreshCw size={16} />Generate tokens</button><label className="button button-quiet file-button"><FileUp size={16} />Import settings<input type="file" accept=".json,application/json" aria-label="Import token configuration" onChange={event => { void importConfig(event.target.files?.[0]); event.target.value = '' }} /></label><button className="button button-quiet" disabled={!preview.bundle} onClick={() => { if (preview.bundle) downloadBlob(new Blob([preview.bundle.config], { type: 'application/json' }), 'konverter-token-config.json', 'design-token-generator', 'json') }}>Export settings</button></div>
      </div></section>
      <section className="panel" aria-labelledby="tokens-preview-title"><div className="panel-header"><h2 id="tokens-preview-title">Live components</h2><span className="help-text">Uses your generated variables</span></div><div className="panel-body">
        {preview.bundle ? <><div className="swatches">{Object.entries(preview.bundle.tokens.color.brand).filter(([key]) => ['100', '300', '500', '700', '900'].includes(key)).map(([key, value]) => <div key={key}><span style={{ backgroundColor: value }} /><code>{key}</code></div>)}</div><TokenPreview bundle={preview.bundle} dark={false} />{input.includeDarkMode && <TokenPreview bundle={preview.bundle} dark />}
          <div className="contrast-list"><h3>Text contrast</h3><p>Light text / surface <strong>{preview.bundle.contrast.light.toFixed(2)}:1</strong></p>{preview.bundle.contrast.dark !== null && <p>Dark text / surface <strong>{preview.bundle.contrast.dark.toFixed(2)}:1</strong></p>}<p>White / brand button <strong>{preview.bundle.contrast.brand.toFixed(2)}:1</strong></p><p className="help-text">Aim for 4.5:1 for normal text or 3:1 for large text. Alpha colors are composited on white (light) or #101612 (dark). Other combinations need their own checks.</p></div>
        </> : <div className="status status-error" role="alert">{preview.error}</div>}
      </div></section>
    </div>
    <section className="panel" aria-labelledby="tokens-output-title"><div className="panel-header"><h2 id="tokens-output-title">Export files</h2><div className="toolbar" role="group" aria-label="Token output format">{FORMATS.map(item => <button className="button button-quiet" key={item.id} aria-pressed={format === item.id} onClick={() => { setFormat(item.id); setCopied(false) }}>{item.label}</button>)}</div></div><div className="panel-body">
      <label className="sr-only" htmlFor="token-output">{selected.label} output</label><textarea id="token-output" className="code-editor output-code" spellCheck={false} readOnly value={bundle?.[format] || ''} placeholder="Generate tokens to prepare your export files." />
      <div className="toolbar"><button className="button" disabled={!bundle} onClick={async () => { if (bundle) { const ok = await copyText(bundle[format], 'design-token-generator', eventFormat(format)); setCopied(ok); setError(ok ? '' : 'Clipboard access was denied. Select the result and copy it manually.') } }}><Copy size={16} />{copied ? 'Copied' : `Copy ${selected.label}`}</button><button className="button" disabled={!bundle} onClick={() => { if (bundle) downloadBlob(new Blob([bundle[format]], { type: selected.mime }), selected.filename, 'design-token-generator', eventFormat(format)) }}><ArrowDownToLine size={16} />Download {selected.filename}</button></div>
      <p className="help-text">{format === 'tailwindV3' ? 'For Tailwind CSS v3: merge this configuration into yours and import tokens.css. It does not configure your content paths.' : format === 'tailwindV4' ? 'For Tailwind CSS v4: use theme.css as your Tailwind stylesheet. It includes the Tailwind import, source variables and @theme mappings.' : format === 'css' ? 'Import tokens.css and use var(--kv-color-brand-500), var(--kv-space-md) and the other variables. Set data-theme="dark" on an ancestor for the dark palette.' : 'Versioned JSON token values. Use Export settings to create a configuration that can be imported here.'}</p>
    </div></section>
    {error && error !== preview.error && <p className="status status-error" role="alert">{error}</p>}{status && <p className="status" role="status">{status}</p>}
  </div>
}
