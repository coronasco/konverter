'use client'

import { useState } from 'react'
import { Copy, Eye, EyeOff, RefreshCw, ShieldCheck } from 'lucide-react'
import { copyText } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'
import { DEFAULT_PASSWORD_OPTIONS, generatePassword, passwordGroups, type PasswordOptions } from '@/lib/password-engine'

export default function PasswordGenerator() {
  const [options, setOptions] = useState<PasswordOptions>({ ...DEFAULT_PASSWORD_OPTIONS })
  const [result, setResult] = useState<ReturnType<typeof generatePassword> | null>(null)
  const [visible, setVisible] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  function change<K extends keyof PasswordOptions>(key: K, value: PasswordOptions[K]) { setOptions(previous => ({ ...previous, [key]: value })); setResult(null); setCopied(false); setError('') }
  function generate() {
    setError(''); setCopied(false)
    try {
      passwordGroups(options)
      trackEvent('tool_start', { tool_id: 'password-generator', action: 'generate' })
      setResult(generatePassword(options))
      trackEvent('conversion_success', { tool_id: 'password-generator', action: 'generate', output_format: 'password' })
    } catch (issue) { setResult(null); setError(issue instanceof Error ? issue.message : 'Password generation failed.'); trackEvent('tool_error', { tool_id: 'password-generator', error_code: 'invalid_input' }) }
  }
  return <div className="tool-workspace">
    <div className="workbench password-workbench">
      <section className="panel" aria-labelledby="password-options-title"><div className="panel-header"><h2 id="password-options-title">Generation rules</h2><ShieldCheck size={18} /></div><div className="panel-body">
        <label className="field" htmlFor="password-length">Password length<input id="password-length" type="number" min="4" max="128" step="1" value={options.length} onChange={event => change('length', Number(event.target.value))} /></label><input aria-label="Password length slider" type="range" min="4" max="128" value={options.length || 4} onChange={event => change('length', Number(event.target.value))} />
        <fieldset className="option-list"><legend>Character categories</legend>{([['uppercase', 'Uppercase', 'A–Z'], ['lowercase', 'Lowercase', 'a–z'], ['numbers', 'Numbers', '0–9'], ['symbols', 'Symbols', '!@#$%…']] as const).map(([key, title, detail]) => <label className="check-field" key={key}><input type="checkbox" checked={options[key]} onChange={event => change(key, event.target.checked)} /><span>{title}</span><code>{detail}</code></label>)}</fieldset>
        <details className="advanced-options" open><summary>Character rules</summary><label className="check-field"><input type="checkbox" checked={options.requireEach} onChange={event => change('requireEach', event.target.checked)} />Use every selected category at least once</label><label className="check-field"><input type="checkbox" checked={options.excludeSimilar} onChange={event => change('excludeSimilar', event.target.checked)} />Exclude similar characters (i, l, 1, L, o, 0, O)</label><label className="check-field"><input type="checkbox" checked={options.excludeAmbiguous} onChange={event => change('excludeAmbiguous', event.target.checked)} />Exclude ambiguous punctuation</label></details>
        <div className="toolbar"><button className="button button-primary" onClick={generate}><RefreshCw size={16} />Generate password</button><button className="button button-quiet" onClick={() => { setOptions({ ...DEFAULT_PASSWORD_OPTIONS }); setResult(null); setError(''); setCopied(false) }}>Reset</button></div>
      </div></section>
      <section className="panel" aria-labelledby="password-result-title"><div className="panel-header"><h2 id="password-result-title">Your password</h2><span className="help-text">Local generation</span></div><div className="panel-body">
        <label className="sr-only" htmlFor="password-result">Generated password</label><input id="password-result" className="password-result" type={visible ? 'text' : 'password'} readOnly autoComplete="off" value={result?.password || ''} placeholder="Generate a password to begin" />
        <div className="toolbar"><button className="button" disabled={!result} onClick={async () => { if (result) { const ok = await copyText(result.password, 'password-generator', 'password'); setCopied(ok); setError(ok ? '' : 'Clipboard access was denied. Show the password, select it and copy it manually.') } }}><Copy size={16} />{copied ? 'Copied' : 'Copy password'}</button><button className="button button-quiet" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}{visible ? 'Hide' : 'Show'}</button></div>
        {result ? <><div className="metrics-row"><span><strong>{result.password.length}</strong> characters</span><span><strong>{result.alphabetSize}</strong> available characters</span><span><strong>{result.entropy.toFixed(1)}</strong> bits of entropy</span></div><meter className="entropy-meter" aria-label="Generated password entropy in bits" min={0} max={128} value={Math.min(128, result.entropy)} /><p className="help-text">Entropy is log₂ of the possible passwords under these exact rules, assuming uniform cryptographic randomness. It is not a prediction of cracking time or account security.</p><p className="status" role="status">Generated locally using the browser’s cryptographic random source.</p></> : <div className="empty-state"><ShieldCheck size={32} /><p>A fresh password, generated on your device.</p><p className="help-text">Choose the rules and generate. Changing a rule clears the previous result.</p></div>}
        <p className="help-text">Passwords are never saved, logged, or included in analytics. Copying places the password on your system clipboard; clipboard managers may retain it. Use a unique password for each account.</p>
      </div></section>
    </div>{error && <p className="status status-error" role="alert">{error}</p>}
  </div>
}
