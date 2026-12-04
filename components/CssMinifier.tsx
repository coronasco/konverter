'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Copy, FileUp, Minimize2, RotateCcw } from 'lucide-react'
import { byteLength, copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { runCodeJob } from '@/lib/local-code-job'
import type { CssResult } from '@/lib/css-engine'

const EXAMPLE = `/*! Example stylesheet — keep this license notice */\n@layer components {\n  .card {\n    --gutter: 1rem;\n    display: block;\n    display: grid;\n    width: calc(100% - 1rem);\n    padding: var(--gutter);\n    user-select: none;\n    &::before { content: "Ready; to ship"; }\n  }\n}`
export default function CssMinifier() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<CssResult | null>(null)
  const [prefix, setPrefix] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState(false)
  const [pane, setPane] = useState('input')
  const active = useRef<AbortController | null>(null)
  const example = useRef(false)
  useEffect(() => () => active.current?.abort(), [])
  function invalidate() { active.current?.abort(); active.current = null; setBusy(false); setResult(null); setError(''); setStatus(''); setCopied(false) }
  function update(value: string) { invalidate(); setInput(value); example.current = false }
  async function minify() {
    active.current?.abort(); const controller = new AbortController(); active.current = controller
    setBusy(true); setError(''); setResult(null); setStatus(''); setCopied(false)
    try {
      const next = await runCodeJob<CssResult>({ kind: 'css', input, options: { prefix } }, controller.signal)
      if (active.current !== controller) return
      setResult(next); setPane('output'); setStatus('CSS parsed, minified and checked. Declaration order is preserved.')
      trackEvent('tool_start', { tool_id: 'css-minifier', action: 'minify', input_kind: example.current ? 'example' : 'text' })
      trackEvent('conversion_success', { tool_id: 'css-minifier', action: 'minify', output_format: 'css', input_kind: example.current ? 'example' : 'text' })
    } catch (issue) { if (!controller.signal.aborted) { setError(issue instanceof Error ? issue.message : 'CSS processing failed.'); trackEvent('tool_error', { tool_id: 'css-minifier', error_code: 'invalid_input' }) } }
    finally { if (active.current === controller) setBusy(false) }
  }
  async function upload(file?: File) {
    if (!file) return
    invalidate()
    if (file.size > 2 * 1024 * 1024) { setError('Choose a CSS file smaller than 2 MB.'); return }
    try { update(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())) } catch { setError('The file could not be read as UTF-8 CSS.') }
  }
  return <div className="tool-workspace">
    <div className="mobile-pane-tabs" role="group" aria-label="CSS workspace">{['input', 'output'].map(value => <button key={value} aria-pressed={pane === value} onClick={() => setPane(value)}>{value === 'input' ? 'Input' : 'Result'}</button>)}</div>
    <div className="workbench" data-mobile-pane={pane}>
      <section className="panel" data-pane="input" aria-labelledby="css-input-title"><div className="panel-header"><h2 id="css-input-title">Original stylesheet</h2><button className="button button-quiet" onClick={() => { update(EXAMPLE); example.current = true }}>Load example</button></div><div className="panel-body">
        <label className="sr-only" htmlFor="css-input">CSS source</label><textarea id="css-input" className="code-editor" spellCheck={false} value={input} onChange={event => update(event.target.value)} placeholder={'.card {\n  padding: 1rem;\n  color: #087f5b;\n}'} />
        <div className="toolbar"><label className="button button-quiet file-button"><FileUp size={16} />Upload CSS<input type="file" accept=".css,text/css" aria-label="Upload CSS file" onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label><span className="help-text">{byteLength(input).toLocaleString()} bytes · up to 2 MB</span></div>
        <details className="advanced-options"><summary>Compatibility options</summary><label className="check-field"><input type="checkbox" checked={prefix} onChange={event => { invalidate(); setPrefix(event.target.checked) }} />Add vendor prefixes with Autoprefixer</label><p className="help-text">Targets Chrome, Edge and Firefox 100+, Safari and iOS 14+. Grid prefixing is disabled. This does not transpile CSS nesting.</p></details>
        <div className="toolbar"><button className="button button-primary" disabled={busy} onClick={() => void minify()}><Minimize2 size={16} />Minify CSS</button><button className="button button-quiet" onClick={() => update('')}><RotateCcw size={15} />Reset</button></div>
      </div></section>
      <section className="panel" data-pane="output" aria-labelledby="css-output-title"><div className="panel-header"><h2 id="css-output-title">Minified CSS</h2>{result && <span className="help-text">{result.reduction >= 0 ? `${result.reduction.toFixed(1)}% smaller` : `${Math.abs(result.reduction).toFixed(1)}% larger`}</span>}</div><div className="panel-body">
        <label className="sr-only" htmlFor="css-output">Minified CSS result</label><textarea id="css-output" readOnly className="code-editor output-code" spellCheck={false} value={result?.output || ''} placeholder="Production-ready CSS will appear here." />
        {result && <div className="metrics-row"><span><strong>{result.inputBytes.toLocaleString()}</strong> input bytes</span><span><strong>{result.outputBytes.toLocaleString()}</strong> output bytes</span><span><strong>{result.licenses}</strong> license comments kept</span></div>}
        <div className="toolbar"><button className="button" disabled={!result} onClick={async () => { if (result) { const ok = await copyText(result.output, 'css-minifier', 'css'); setCopied(ok); setError(ok ? '' : 'Clipboard access was denied. Select the result and copy it manually.') } }}><Copy size={16} />{copied ? 'Copied' : 'Copy CSS'}</button><button className="button" disabled={!result} onClick={() => { if (result) downloadBlob(new Blob([result.output], { type: 'text/css;charset=utf-8' }), 'styles.min.css', 'css-minifier', 'css') }}><ArrowDownToLine size={16} />Download CSS</button></div>
      </div></section>
    </div>
    {busy && <div className="status" role="status">Minifying locally…<button className="button button-quiet" onClick={() => { invalidate(); setStatus('Operation cancelled. Your input is preserved.') }}>Cancel</button></div>}
    {error && <div role="alert" className="status status-error">{error}</div>}{status && <p className="status" role="status">{status}</p>}
    <p className="help-text">Parser-based minification preserves the cascade, fallback declarations, custom properties, strings and important comments. Exports use UTF-8. No styles are applied to this page.</p>
  </div>
}
