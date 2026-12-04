'use client'

import { useState } from 'react'
import { ArrowRightLeft, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { transformUrl, type UrlEncodingAction, type UrlEncodingMode } from '@/lib/url-encoding'

export default function UrlEncoderDecoder() {
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [mode, setMode] = useState<UrlEncodingMode>('component')
  const [action, setAction] = useState<UrlEncodingAction>('encode')
  const [plusAsSpace, setPlusAsSpace] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const resetResult = () => { setOutput(''); setError(''); setStatus('') }

  const convert = () => {
    resetResult()
    if (!input) { setError('Enter some text or a URL first.'); return }
    try { setOutput(transformUrl(input, mode, action, plusAsSpace)); setStatus(action === 'encode' ? 'Encoded. Your result is ready to copy.' : 'Decoded. Your result is ready to copy.') }
    catch (err) { setError(err instanceof Error ? err.message : 'The conversion failed.') }
  }

  const loadExample = () => {
    const example = mode === 'component' ? 'café & tea / ☕' : 'https://example.com/search?q=café & tea#results'
    setInput(action === 'encode' ? example : transformUrl(example, mode, 'encode'))
    resetResult()
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-4 rounded-xl border border-border bg-card p-4 md:p-5">
      <div className="min-w-0 flex-1 sm:min-w-48">
        <label htmlFor="url-mode" className="mb-2 block text-sm font-medium">What are you encoding?</label>
        <select id="url-mode" value={mode} onChange={event => { setMode(event.target.value as UrlEncodingMode); resetResult() }} className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary">
          <option value="component">A value or URL component</option>
          <option value="uri">A complete URL</option>
        </select>
      </div>
      <div>
        <label htmlFor="url-action" className="mb-2 block text-sm font-medium">Action</label>
        <select id="url-action" value={action} onChange={event => { setAction(event.target.value as UrlEncodingAction); resetResult() }} className="h-11 rounded-lg border border-border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary">
          <option value="encode">Encode</option><option value="decode">Decode</option>
        </select>
      </div>
      <p className="basis-full text-sm leading-6 text-muted-foreground">{mode === 'component' ? 'Use for a query value, path segment or text. Encodes separators such as &, =, / and ?.' : 'Uses encodeURI / decodeURI. Keeps URL separators such as :, /, ?, & and # intact. Encode each query value separately when it contains these characters.'}</p>
      {action === 'decode' && mode === 'component' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={plusAsSpace} onChange={event => { setPlusAsSpace(event.target.checked); resetResult() }} className="size-4 accent-[var(--primary)]" />Treat + as a space (form-encoded values)</label>}
    </div>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-5" aria-labelledby="url-input-label">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <label id="url-input-label" htmlFor="url-input" className="text-lg font-semibold">Input</label>
          <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={loadExample}>Try an example</Button><Button variant="outline" size="sm" onClick={() => { setInput(''); resetResult() }}>Clear</Button></div>
        </div>
        <textarea id="url-input" value={input} onChange={event => { setInput(event.target.value); resetResult() }} placeholder={action === 'encode' ? 'Paste text or a URL…' : 'Paste a percent-encoded value…'} aria-invalid={Boolean(error)} aria-describedby={error ? 'url-error' : 'url-limit'} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="min-h-64 w-full resize-y rounded-lg border border-border bg-background p-4 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-primary" />
        <p id="url-limit" className="mt-2 text-xs text-muted-foreground">Up to 200,000 characters. Spaces encode as %20.</p>
        <Button className="mt-4 rounded-lg" onClick={convert}><ArrowRightLeft className="size-4" />{action === 'encode' ? 'Encode' : 'Decode'}</Button>
      </section>
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-5" aria-labelledby="url-output-label">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><label id="url-output-label" htmlFor="url-output" className="text-lg font-semibold">Result</label><Button size="sm" className="rounded-lg" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setStatus('Copied to clipboard.') } catch { setStatus('Clipboard unavailable. Select and copy the result manually.') } }}><Copy className="size-4" />Copy</Button></div>
        <textarea id="url-output" value={output} readOnly placeholder="Your result will appear here." spellCheck={false} className="min-h-64 w-full resize-y rounded-lg border border-border bg-background p-4 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-primary" />
        <Button className="mt-4" variant="outline" disabled={!output} onClick={() => { setInput(output); setAction(action === 'encode' ? 'decode' : 'encode'); resetResult() }}>Use result as input</Button>
      </section>
    </div>
    {error && <p id="url-error" role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <p role="status" aria-live="polite" className="min-h-5 text-sm text-primary">{status}</p>
  </div>
}
