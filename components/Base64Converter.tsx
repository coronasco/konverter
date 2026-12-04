'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowLeftRight, Copy, FileUp, RotateCcw } from 'lucide-react'
import { byteLength, copyText, downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { runCodeJob } from '@/lib/local-code-job'
import { sniffBinary, type Base64Variant } from '@/lib/base64-engine'

type Result = { text: string; bytes: Uint8Array | null; mime: string; extension: string }
export default function Base64Converter() {
  const [action, setAction] = useState<'encode' | 'decode'>('encode')
  const [binary, setBinary] = useState(false)
  const [variant, setVariant] = useState<Base64Variant>('standard')
  const [dataUri, setDataUri] = useState(false)
  const [text, setText] = useState('')
  const [encoded, setEncoded] = useState('')
  const [file, setFile] = useState<{ bytes: Uint8Array; name: string; mime: string } | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState(false)
  const [pane, setPane] = useState('input')
  const active = useRef<AbortController | null>(null)
  const fileVersion = useRef(0)
  const example = useRef(false)
  useEffect(() => () => { active.current?.abort(); fileVersion.current++ }, [])
  function invalidate() { active.current?.abort(); active.current = null; setBusy(false); setResult(null); setError(''); setStatus(''); setCopied(false) }
  async function upload(value?: File) {
    if (!value) return
    invalidate(); const revision = ++fileVersion.current
    if (value.size > 8 * 1024 * 1024) { setFile(null); setError('Choose a file smaller than 8 MB.'); return }
    try {
      const bytes = new Uint8Array(await value.arrayBuffer())
      if (revision !== fileVersion.current) return
      setFile({ bytes, name: value.name, mime: sniffBinary(bytes).mime }); example.current = false
    } catch { setError('The selected file could not be read.') }
  }
  async function convert() {
    if (action === 'encode' && binary && !file) { setError('Choose a file to encode.'); return }
    active.current?.abort(); const controller = new AbortController(); active.current = controller
    setBusy(true); setError(''); setResult(null); setStatus(''); setCopied(false)
    try {
      const next = await runCodeJob<Result>({ kind: 'base64', input: action === 'encode' ? binary ? file!.bytes : text : encoded, action, options: { variant, binary, dataUri: action === 'encode' && dataUri, mime: binary ? file?.mime || 'application/octet-stream' : 'text/plain;charset=utf-8' } }, controller.signal)
      if (active.current !== controller) return
      setResult(next); setPane('output'); setStatus(action === 'encode' ? 'Base64 generated from the original bytes.' : binary ? 'Decoded bytes are ready to download unchanged.' : 'Decoded as valid UTF-8 text.')
      trackEvent('tool_start', { tool_id: 'base64-converter', action, input_kind: example.current ? 'example' : binary ? 'file' : 'text' })
      trackEvent('conversion_success', { tool_id: 'base64-converter', action, output_format: action === 'encode' ? 'base64' : binary ? 'binary' : 'text', input_kind: example.current ? 'example' : binary ? 'file' : 'text' })
    } catch (issue) { if (!controller.signal.aborted) { setError(issue instanceof Error ? issue.message : 'Conversion failed.'); trackEvent('tool_error', { tool_id: 'base64-converter', error_code: 'invalid_input' }) } }
    finally { if (active.current === controller) setBusy(false) }
  }
  function reset() { invalidate(); setText(''); setEncoded(''); setFile(null); fileVersion.current++; example.current = false }
  const shownInput = action === 'encode' ? text : encoded
  const format = action === 'encode' ? 'base64' : binary ? 'binary' : 'text'
  return <div className="tool-workspace">
    <div className="toolbar tool-options"><div className="segmented-control" role="group" aria-label="Base64 operation">{(['encode', 'decode'] as const).map(value => <button className="button" key={value} aria-pressed={action === value} onClick={() => { invalidate(); setAction(value) }}>{value === 'encode' ? 'Encode' : 'Decode'}</button>)}</div><label className="field" htmlFor="base64-mode">Data type<select id="base64-mode" value={binary ? 'binary' : 'text'} onChange={event => { invalidate(); setBinary(event.target.value === 'binary') }}><option value="text">Text · UTF-8</option><option value="binary">File / binary</option></select></label><label className="field" htmlFor="base64-variant">Alphabet<select id="base64-variant" value={variant} onChange={event => { invalidate(); setVariant(event.target.value as Base64Variant); if (event.target.value === 'url') setDataUri(false) }}><option value="standard">Standard Base64</option><option value="url">URL-safe · unpadded</option></select></label>{action === 'encode' && variant === 'standard' && <label className="check-field"><input type="checkbox" checked={dataUri} onChange={event => { invalidate(); setDataUri(event.target.checked) }} />Include data URI</label>}</div>
    <div className="mobile-pane-tabs" role="group" aria-label="Base64 workspace">{['input', 'output'].map(value => <button key={value} aria-pressed={pane === value} onClick={() => setPane(value)}>{value === 'input' ? 'Input' : 'Result'}</button>)}</div>
    <div className="workbench" data-mobile-pane={pane}>
      <section className="panel" data-pane="input" aria-labelledby="base64-input-title"><div className="panel-header"><h2 id="base64-input-title">{action === 'decode' ? 'Base64 input' : binary ? 'Source file' : 'UTF-8 text'}</h2><button className="button button-quiet" onClick={() => { invalidate(); setBinary(false); if (action === 'encode') setText('Salut, România! 👋'); else setEncoded('U2FsdXQsIFJvbcOibmlhISDwn5GL'); example.current = true }}>Load example</button></div><div className="panel-body">
        {action === 'encode' && binary ? <div className="file-drop"><FileUp size={28} /><label className="field">Choose a file<input type="file" aria-label="Choose a binary file to encode" onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} /></label><p className="help-text">{file ? `${file.name} · ${file.bytes.length.toLocaleString()} bytes` : 'Any file, up to 8 MB. Files stay in your browser.'}</p></div> : <><label className="sr-only" htmlFor="base64-input">{action === 'encode' ? 'Text to encode' : 'Base64 to decode'}</label><textarea id="base64-input" className="code-editor" spellCheck={false} value={shownInput} onChange={event => { invalidate(); example.current = false; if (action === 'encode') setText(event.target.value); else setEncoded(event.target.value) }} placeholder={action === 'encode' ? 'Text, accents and emoji are welcome.' : variant === 'standard' ? 'Paste Base64 or a base64 data URI…' : 'Paste URL-safe Base64…'} /><p className="help-text">{byteLength(shownInput).toLocaleString()} input bytes · empty text is valid</p></>}
        <div className="toolbar"><button className="button button-primary" disabled={busy} onClick={() => void convert()}><ArrowLeftRight size={16} />{action === 'encode' ? 'Encode Base64' : 'Decode Base64'}</button><button className="button button-quiet" onClick={reset}><RotateCcw size={15} />Reset</button></div>
      </div></section>
      <section className="panel" data-pane="output" aria-labelledby="base64-output-title"><div className="panel-header"><h2 id="base64-output-title">{action === 'encode' ? 'Base64 result' : binary ? 'Decoded file' : 'Decoded text'}</h2></div><div className="panel-body">
        {result?.bytes ? <div className="binary-preview"><strong>{result.bytes.length.toLocaleString()} bytes</strong><p>{result.mime}</p><p className="help-text">First 64 bytes, hexadecimal. The download contains every original byte.</p><pre className="output-code">{[...result.bytes.slice(0, 64)].map(v => v.toString(16).padStart(2, '0')).join(' ') || '(empty file)'}</pre></div> : <><label className="sr-only" htmlFor="base64-output">Base64 conversion result</label><textarea id="base64-output" className="code-editor output-code" spellCheck={false} readOnly value={result?.text || ''} placeholder={result ? 'Valid empty result (0 bytes)' : 'Your result will appear here.'} /></>}
        <div className="toolbar">{!result?.bytes && <button className="button" disabled={!result} onClick={async () => { if (result) { const ok = await copyText(result.text, 'base64-converter', format); setCopied(ok); setError(ok ? '' : 'Clipboard access was denied. Select the result and copy it manually.') } }}><Copy size={16} />{copied ? 'Copied' : action === 'encode' ? 'Copy Base64' : 'Copy text'}</button>}<button className="button" disabled={!result} onClick={() => { if (result) downloadBlob(new Blob([result.bytes ? new Uint8Array(result.bytes).buffer : result.text], { type: result.mime }), action === 'encode' ? 'encoded.b64' : `decoded.${result.extension}`, 'base64-converter', format) }}><ArrowDownToLine size={16} />{action === 'decode' && binary ? 'Download file' : 'Download result'}</button></div>
      </div></section>
    </div>
    {busy && <div className="status" role="status">Converting locally…<button className="button button-quiet" onClick={() => { invalidate(); setStatus('Operation cancelled. Your input is preserved.') }}>Cancel</button></div>}{error && <p className="status status-error" role="alert">{error}</p>}{status && <p className="status" role="status">{status}</p>}
    <p className="help-text">Base64 is encoding, not encryption. Standard mode validates padding; URL-safe mode accepts padded or unpadded input. Binary downloads use detected PNG/JPEG/GIF/WebP/PDF/ZIP signatures, or a .bin fallback.</p>
  </div>
}
