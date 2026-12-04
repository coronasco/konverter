'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, Braces, Copy, FileUp, Play, RotateCcw, Search } from 'lucide-react'
import { copyText, downloadBlob, byteLength } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { runCodeJob } from '@/lib/local-code-job'
import type { JsonAction, JsonResult } from '@/lib/json-engine'

const EXAMPLE = '{"project":"Konverter","ready":true,"versions":[1,2,3],"message":"Salut, România 👋","settings":{"theme":"emerald","spacing":8}}'
export default function JsonFormatter() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<JsonResult | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [indent, setIndent] = useState(2)
  const [sortKeys, setSortKeys] = useState(false)
  const [view, setView] = useState<'code' | 'structure'>('code')
  const [pane, setPane] = useState('input')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const active = useRef<AbortController | null>(null)
  const outputRef = useRef<HTMLTextAreaElement>(null)
  const example = useRef(false)
  useEffect(() => () => active.current?.abort(), [])
  function invalidate() { active.current?.abort(); active.current = null; setBusy(false); setResult(null); setError(''); setStatus(''); setCopied(false) }
  function update(value: string) { invalidate(); setInput(value); example.current = false }
  async function run(action: JsonAction) {
    active.current?.abort()
    const controller = new AbortController(); active.current = controller
    setBusy(true); setError(''); setResult(null); setStatus(''); setCopied(false)
    try {
      const next = await runCodeJob<JsonResult>({ kind: 'json', input, action, options: { indent, sortKeys } }, controller.signal)
      if (active.current !== controller) return
      setResult(next); setPane('output')
      setStatus(action === 'validate' ? 'Valid JSON. Original values preserved.' : `${next.format.toUpperCase()} is ready. Original numeric values preserved.`)
      trackEvent('tool_start', { tool_id: 'json-formatter', action, input_kind: example.current ? 'example' : 'text' })
      trackEvent('conversion_success', { tool_id: 'json-formatter', action, output_format: next.format, input_kind: example.current ? 'example' : 'text' })
    } catch (issue) {
      if (controller.signal.aborted) return
      setError(issue instanceof Error ? issue.message : 'JSON processing failed.')
      trackEvent('tool_error', { tool_id: 'json-formatter', error_code: 'invalid_input' })
    } finally { if (active.current === controller) setBusy(false) }
  }
  async function upload(file?: File) {
    if (!file) return
    invalidate()
    if (file.size > 2 * 1024 * 1024) { setError('Choose a JSON file smaller than 2 MB.'); return }
    try { update(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())) }
    catch { setError('The file could not be read as UTF-8 text.'); }
  }
  const matches = query && result ? result.output.split(query).length - 1 : 0
  function findNext() {
    const textarea = outputRef.current
    if (!textarea || !result || !query) return
    const start = result.output.indexOf(query, textarea.selectionEnd)
    const index = start >= 0 ? start : result.output.indexOf(query)
    if (index >= 0) { textarea.focus(); textarea.setSelectionRange(index, index + query.length) }
  }
  return <div className="tool-workspace">
    <div className="mobile-pane-tabs" role="group" aria-label="JSON workspace">
      {['input', 'output'].map(value => <button key={value} type="button" aria-pressed={pane === value} onClick={() => setPane(value)}>{value === 'input' ? 'Input' : 'Result'}</button>)}
    </div>
    <div className="workbench" data-mobile-pane={pane}>
      <section className="panel" data-pane="input" aria-labelledby="json-input-title">
        <div className="panel-header"><h2 id="json-input-title"><Braces size={17} /> JSON input</h2><button className="button button-quiet" type="button" onClick={() => { update(EXAMPLE); example.current = true }}>Load example</button></div>
        <div className="panel-body">
          <label className="sr-only" htmlFor="json-input">JSON source</label>
          <textarea id="json-input" className="code-editor" spellCheck={false} autoComplete="off" value={input} onChange={event => update(event.target.value)} placeholder={'{\n  "your": "data"\n}'} />
          <div className="toolbar"><label className="button button-quiet file-button"><FileUp size={16} /> Upload JSON<input type="file" accept=".json,application/json,text/plain" aria-label="Upload JSON file" onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label><span className="help-text">{byteLength(input).toLocaleString()} bytes · up to 2 MB</span></div>
          <div className="form-grid"><label className="field" htmlFor="json-indent">Indentation<select id="json-indent" value={indent} onChange={event => { invalidate(); setIndent(Number(event.target.value)) }}><option value={2}>2 spaces</option><option value={4}>4 spaces</option></select></label><label className="check-field"><input type="checkbox" checked={sortKeys} onChange={event => { invalidate(); setSortKeys(event.target.checked) }} /> Sort object keys</label></div>
          <div className="toolbar"><button className="button button-primary" disabled={busy} onClick={() => void run('format')}><Play size={16} /> Format JSON</button><button className="button" disabled={busy} onClick={() => void run('minify')}>Minify</button><button className="button" disabled={busy} onClick={() => void run('validate')}>Validate</button><button className="button" disabled={busy} onClick={() => void run('yaml')}>JSON → YAML</button><button className="button button-quiet" onClick={() => update('')}><RotateCcw size={15} /> Reset</button></div>
        </div>
      </section>
      <section className="panel" data-pane="output" aria-labelledby="json-output-title">
        <div className="panel-header"><h2 id="json-output-title">{result?.format === 'yaml' ? 'YAML result' : 'JSON result'}</h2><div className="toolbar"><button className="button button-quiet" aria-pressed={view === 'code'} onClick={() => setView('code')}>Code</button><button className="button button-quiet" aria-pressed={view === 'structure'} onClick={() => setView('structure')}>Structure</button></div></div>
        <div className="panel-body">
          {view === 'code' ? <><label className="sr-only" htmlFor="json-output">Formatted output</label><textarea ref={outputRef} id="json-output" className="code-editor output-code" spellCheck={false} readOnly value={result?.output || ''} placeholder="Your verified result will appear here." /><div className="toolbar"><label className="search-field"><Search size={16} /><input aria-label="Find in JSON result" value={query} onChange={event => setQuery(event.target.value)} placeholder="Find in result" /></label><button className="button button-quiet" disabled={!matches} onClick={findNext}>Find next</button>{query && <span className="help-text">{matches} matches</span>}</div></> : <div className="structure-view">{result ? <><p className="help-text">{result.nodeCount} values. Showing the first {result.structure.length}; values are truncated in this outline.</p><ol>{result.structure.map((row, i) => <li key={i}><code title={row.path}>{row.path}</code><span>{row.type}</span><code>{row.value}</code></li>)}</ol></> : <p className="empty-state">Process a JSON document to inspect its structure.</p>}</div>}
          <div className="toolbar"><button className="button" disabled={!result} onClick={async () => { if (result) { const ok = await copyText(result.output, 'json-formatter', result.format); setCopied(ok); setError(ok ? '' : 'Clipboard access was denied. Select the result and copy it manually.') } }}><Copy size={16} />{copied ? 'Copied' : `Copy ${result?.format.toUpperCase() || 'JSON'}`}</button><button className="button" disabled={!result} onClick={() => { if (result) downloadBlob(new Blob([result.output], { type: result.format === 'yaml' ? 'application/yaml;charset=utf-8' : 'application/json;charset=utf-8' }), `formatted.${result.format === 'yaml' ? 'yaml' : 'json'}`, 'json-formatter', result.format) }}><ArrowDownToLine size={16} /> Download</button>{result && <span className="help-text">{byteLength(result.output).toLocaleString()} bytes</span>}</div>
        </div>
      </section>
    </div>
    {busy && <div className="status" role="status">Processing locally… <button className="button button-quiet" onClick={() => { invalidate(); setStatus('Operation cancelled. Your input is preserved.') }}>Cancel</button></div>}
    {error && <div className="status status-error" role="alert">{error}</div>}
    {status && <div className="status" role="status">{status}</div>}
    {result?.warnings.map(warning => <p className="status status-warning" key={warning}>{warning}</p>)}
    <p className="help-text">Strict JSON · 128 nesting levels · formatting preserves large numbers and duplicate keys. YAML conversion stops if it would lose values. Everything stays in this browser.</p>
  </div>
}
