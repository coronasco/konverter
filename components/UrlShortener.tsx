'use client'

import { useEffect, useRef, useState } from 'react'
import { normalizeHttpUrl, ShortenerError } from '@/lib/shortener'
import { copyText } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { useRouter } from 'next/navigation'

export default function UrlShortener() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null), sequence = useRef(0)
  const router = useRouter()
  useEffect(() => { const generation = sequence, request = controller; return () => { generation.current++; request.current?.abort() } }, [])
  const invalidate = () => { sequence.current++; controller.current?.abort(); setResult(''); setError(''); setMessage(''); setBusy(false) }
  const shorten = async () => {
    invalidate(); const job = sequence.current
    let code = 'provider_unavailable'
    try {
      const url = normalizeHttpUrl(input)
      setBusy(true)
      controller.current = new AbortController()
      const timer = setTimeout(() => controller.current?.abort(), 15000)
      trackEvent('tool_start', { tool_id: 'url-shortener', action: 'shorten', input_kind: 'url' })
      let response: Response
      try { response = await fetch('/api/shorten', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }), signal: controller.current.signal }) } finally { clearTimeout(timer) }
      const data = await response.json()
      if (!response.ok) { code = typeof data.code === 'string' ? data.code : code; throw new Error(data.error || 'The shortening provider is unavailable.') }
      const created = normalizeHttpUrl(data.url)
      if (!['tinyurl.com', 'www.tinyurl.com'].includes(new URL(created).hostname)) throw new Error('The provider returned an unexpected response.')
      if (job !== sequence.current) return
      setResult(created); setMessage('TinyURL created this link. It points to your original destination.')
      trackEvent('conversion_success', { tool_id: 'url-shortener', action: 'shorten', output_format: 'url' })
    } catch (e) {
      if (job !== sequence.current) return
      if (e instanceof ShortenerError) code = e.code
      const aborted = e instanceof Error && e.name === 'AbortError'
      setError(aborted ? 'The request timed out. Your URL has been kept; please try again.' : e instanceof Error ? e.message : 'The service could not be reached.')
      trackEvent('tool_error', { tool_id: 'url-shortener', error_code: aborted || code === 'timeout' ? 'provider_timeout' : code === 'rate_limit' ? 'rate_limited' : code === 'invalid_url' ? 'invalid_input' : 'provider_error' })
    } finally { if (job === sequence.current) setBusy(false) }
  }
  const copy = async () => { const ok = await copyText(result, 'url-shortener', 'url'); setMessage(ok ? 'Short link copied.' : 'Clipboard unavailable. Select and copy the link manually.') }
  const handoff = () => { try { sessionStorage.setItem('konverter.qr-handoff', result); router.push('/qr-generator') } catch { setError('This browser blocked the transfer. Copy the short link and paste it into the QR generator.') } }
  return <div className="workbench">
    <section className="panel"><div className="panel-header"><h2>Destination</h2><span className="help-text">Provided by TinyURL</span></div><div className="panel-body">
      <label className="field">Long URL<input type="url" value={input} onChange={e => { invalidate(); setInput(e.target.value) }} placeholder="https://example.com/a-long-url?source=share#section" autoComplete="off" spellCheck={false}/></label>
      <p className="help-text">Your destination is sent to TinyURL to create a public short link. Query parameters and fragments are preserved. Avoid destinations containing private tokens.</p>
      <div className="toolbar"><button className="button button-primary" disabled={busy} onClick={shorten}>{busy ? 'Creating short link…' : 'Shorten URL'}</button><button className="button button-quiet" onClick={() => { invalidate(); if (!busy) setInput('') }}>{busy ? 'Cancel' : 'Reset'}</button></div>
      {error && <p className="status status-error" role="alert">{error}</p>}
      <p className="help-text">HTTP and HTTPS only. Link availability and destination redirects are managed by TinyURL. No custom aliases, expiry settings or click statistics are implied.</p>
    </div></section>
    <section className="panel"><div className="panel-header"><h2>Short link</h2></div><div className="panel-body">
      {result ? <><a href={result} target="_blank" rel="noopener noreferrer" className="output-code" style={{ display: 'block', overflowWrap: 'anywhere' }}>{result}</a><div className="toolbar"><button className="button button-primary" onClick={copy}>Copy link</button><a className="button" href={result} target="_blank" rel="noopener noreferrer">Open link</a><button className="button" onClick={handoff}>Create QR code</button></div><details><summary>Share this link</summary><div className="toolbar">{[['X', `https://twitter.com/intent/tweet?url=${encodeURIComponent(result)}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(result)}`], ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(result)}`], ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(result)}`]].map(([label, url]) => <a key={label} className="button" href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}</div></details></> : <div className="empty-state"><p>One link, less clutter.</p><p className="help-text">A result appears only after TinyURL returns a real short URL.</p></div>}
      <p className="status" role="status">{message}</p>
    </div></section>
  </div>
}
