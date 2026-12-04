'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { activeSession, changeTimer, dayKey, durationsByDay, emptyTimeState, formatDuration, LEGACY_TIME_KEY, moneyTotals, readTimeState, saveManualSession, sessionAmount, sessionDuration, sessionsCsv, startTimeSession, TIME_KEY, TIME_LOCK, TimeSession, TimeState, transactTime, validateTimeState, writeTimeState } from '@/lib/time-engine'
import { downloadBlob } from '@/lib/studio'
import { trackEvent } from '@/lib/analytics'

const CURRENCIES = ['USD', 'EUR', 'GBP', 'RON', 'CAD', 'AUD', 'CHF', 'JPY']
const CATEGORIES = ['Development', 'Design', 'Writing', 'Consulting', 'Marketing', 'Sales', 'Support', 'Other']
const amount = (value: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
const utcInput = (time: number | null) => time !== null && Number.isFinite(time) ? new Date(time).toISOString().slice(0, 19) : ''
const parseUtc = (value: string) => value ? new Date(`${value}Z`).getTime() : NaN

export default function TimeTracker() {
  const [state, setState] = useState<TimeState>(emptyTimeState)
  const [ready, setReady] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [now, setNow] = useState(0)
  const [timeZone, setTimeZone] = useState('UTC')
  const [project, setProject] = useState('')
  const [task, setTask] = useState('')
  const [notes, setNotes] = useState('')
  const [category, setCategory] = useState('Development')
  const [rate, setRate] = useState('0')
  const [currency, setCurrency] = useState('USD')
  const [editing, setEditing] = useState<TimeSession | null>(null)
  const [removed, setRemoved] = useState<TimeSession | null>(null)
  const [limit, setLimit] = useState(30)
  const [fallback, setFallback] = useState(false)
  const manualHeading = useRef<HTMLHeadingElement>(null)
  const editingOriginal = useRef<TimeSession | null>(null)
  const current = activeSession(state)

  useEffect(() => {
    setNow(Date.now()); setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); setFallback(!navigator.locks)
    const load = () => {
      try { setState(readTimeState(localStorage)); setBlocked(false); setReady(true) }
      catch (e) { setBlocked(true); setReady(true); setError(e instanceof Error ? e.message : 'Browser storage is unavailable. Tracking is disabled so that your work is not silently lost.') }
    }
    load()
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    const sync = (e: StorageEvent) => { if (!e.key || e.key === TIME_KEY || e.key === LEGACY_TIME_KEY) load() }
    const visibility = () => { if (document.visibilityState === 'visible') { setNow(Date.now()); load() } }
    addEventListener('storage', sync); document.addEventListener('visibilitychange', visibility)
    return () => { clearInterval(tick); removeEventListener('storage', sync); document.removeEventListener('visibilitychange', visibility) }
  }, [])
  const editingId = editing?.id
  useEffect(() => { if (editingId) manualHeading.current?.focus() }, [editingId])

  const mutate = async (change: (s: TimeState) => TimeState, success: string, action: string) => {
    setBusy(true); setError(''); setMessage('')
    try {
      const next = await transactTime(localStorage, change)
      setState(next); setBlocked(false); setNow(Date.now()); setMessage(success)
      if (action === 'start') trackEvent('tool_start', { tool_id: 'time-tracker', action: 'start', input_kind: 'configuration' })
      if (['stop', 'manual_save'].includes(action)) trackEvent('conversion_success', { tool_id: 'time-tracker', action: action === 'manual_save' ? 'edit' : action, output_format: 'json' })
      return true
    } catch (e) {
      const storageFailure = e instanceof DOMException && ['SecurityError', 'QuotaExceededError'].includes(e.name)
      setError(storageFailure ? 'This browser could not save your history. Keep this page open and export a backup; the last saved history has not been overwritten.' : e instanceof Error ? e.message : 'Could not save your history. Export a backup and try again.')
      if (storageFailure) setBlocked(true)
      trackEvent('tool_error', { tool_id: 'time-tracker', error_code: storageFailure ? 'storage_unavailable' : 'conflict' })
      return false
    } finally { setBusy(false) }
  }
  const start = () => mutate(s => startTimeSession(s, { project, task, notes, category, rate: rate.trim() === '' ? 0 : Number(rate), currency }, Date.now(), crypto.randomUUID()), 'Timer started and saved in this browser.', 'start')
  const timer = (action: 'pause' | 'resume' | 'stop') => mutate(s => changeTimer(s, action, Date.now()), action === 'stop' ? 'Session saved to history.' : action === 'pause' ? 'Timer paused. Paused time is excluded.' : 'Timer resumed.', action)
  const totals = useMemo(() => moneyTotals(state.sessions, now), [state.sessions, now])
  const totalTime = useMemo(() => state.sessions.reduce((sum, s) => sum + sessionDuration(s, now), 0), [state.sessions, now])
  const days = useMemo(() => durationsByDay(state.sessions, timeZone, now), [state.sessions, timeZone, now])
  const today = now ? dayKey(now, timeZone) : ''
  const completed = state.sessions.filter(s => s.status === 'completed')
  const exportBackup = () => downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'konverter-time-backup.json', 'time-tracker', 'json')
  const recovery = () => {
    try {
      const raw = { current: localStorage.getItem(TIME_KEY), legacy: localStorage.getItem(LEGACY_TIME_KEY), inMemory: state }
      downloadBlob(new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' }), 'konverter-time-recovery.json', 'time-tracker', 'json')
      setMessage('Recovery copy downloaded. No stored records were changed.')
    } catch { exportBackup(); setMessage('Storage is blocked. Downloaded the history currently visible in this page.') }
  }
  const importBackup = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a backup smaller than 5 MB.')
      const incoming = validateTimeState(JSON.parse(await file.text()))
      if (blocked) {
        setBusy(true)
        const restore = () => {
          const old = localStorage.getItem(TIME_KEY)
          if (old !== null) localStorage.setItem(`konverter.time.recovery.${Date.now()}`, old)
          writeTimeState(localStorage, { ...incoming, revision: incoming.revision + 1 })
        }
        if (navigator.locks) await navigator.locks.request(TIME_LOCK, restore)
        else throw new Error('Recovery requires Web Locks support to protect other tabs. Open this site in a current browser, then import the backup.')
        setState(readTimeState(localStorage)); setBlocked(false); setError(''); setMessage('Backup restored. The replaced raw data was saved separately for recovery.')
      } else {
        await mutate(existing => {
          const sessions = [...existing.sessions]
          for (const session of incoming.sessions) {
            const duplicate = sessions.find(s => s.id === session.id)
            if (duplicate && JSON.stringify(duplicate) !== JSON.stringify(session)) throw new Error('A session identifier conflicts with your existing history. No records were imported.')
            if (!duplicate) sessions.push(session)
          }
          return validateTimeState({ version: 2, revision: existing.revision + 1, sessions, recoveryEntries: [...existing.recoveryEntries, ...incoming.recoveryEntries] })
        }, 'Backup merged with existing history. Existing records were preserved.', 'import')
      }
    } catch (e) { setError(e instanceof SyntaxError ? 'The file is not valid JSON. Your history was not changed.' : e instanceof Error ? e.message : 'Could not import this backup.') }
    finally { setBusy(false) }
  }
  const addManual = () => {
    const end = Math.floor(Date.now() / 1000) * 1000
    editingOriginal.current = null
    setEditing({ id: crypto.randomUUID(), project: '', task: '', notes: '', category: 'Other', rate: 0, currency, createdAt: end, status: 'completed', intervals: [{ start: end - 600000, end }] })
  }
  const openEditor = (session: TimeSession) => {
    editingOriginal.current = JSON.parse(JSON.stringify(session))
    setEditing(JSON.parse(JSON.stringify(session)))
  }
  const saveManual = async () => {
    const original = editingOriginal.current
    if (editing && await mutate(s => saveManualSession(s, editing, Date.now(), original), 'Time entry saved.', 'manual_save')) { setEditing(null); editingOriginal.current = null }
  }
  const deleteSession = async (session: TimeSession) => {
    if (await mutate(s => ({ ...s, revision: s.revision + 1, sessions: s.sessions.filter(item => item.id !== session.id || item.status !== 'completed') }), 'Session removed. You can undo this deletion below.', 'delete')) setRemoved(session)
  }
  const undo = async () => {
    if (!removed) return
    if (await mutate(s => { if (s.sessions.some(item => item.id === removed.id)) throw new Error('This session has already been restored.'); return { ...s, revision: s.revision + 1, sessions: [...s.sessions, removed] } }, 'Session restored.', 'undo')) setRemoved(null)
  }

  return <div style={{ display: 'grid', gap: 20 }}>
    <div className="workbench">
      <section className="panel"><div className="panel-header"><h2>{current ? 'Current session' : 'What are you working on?'}</h2><span className="help-text">Stored on this browser</span></div><div className="panel-body">
        {current ? <><div><h3>{current.project}</h3>{current.task && <p>{current.task}</p>}{current.notes && <p className="help-text" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{current.notes}</p>}<p className="help-text">{current.category} · {amount(current.rate, current.currency)} / hour</p></div><p className="help-text">This timer is shared across tabs. Refreshing or closing a tab does not stop it. Pausing excludes the time between pause and resume.</p></> : <><label className="field">Project name<input value={project} onChange={e => setProject(e.target.value)} placeholder="Website redesign" maxLength={200}/></label><label className="field">Task<input value={task} onChange={e => setTask(e.target.value)} placeholder="Build the new navigation" maxLength={300}/></label><label className="field">Notes<textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} maxLength={5000} placeholder="Optional context for this session"/></label><div className="form-grid"><label className="field">Category<select value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label><label className="field">Hourly rate<input type="number" min="0" max="1000000" step="0.01" value={rate} onChange={e => setRate(e.target.value)}/></label><label className="field">Currency<select value={currency} onChange={e => setCurrency(e.target.value)}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label></div></>}
        <p className="help-text">Project names, tasks and notes stay on your device. Export a backup before clearing site data or changing browsers.</p>
        {fallback && <p className="help-text">This browser uses a storage lease for coordination. For the strongest simultaneous-tab protection, use a browser with Web Locks support.</p>}
      </div></section>
      <section className="panel"><div className="panel-header"><h2>Session timer</h2><span className="help-text">{current?.status === 'running' ? 'Running' : current?.status === 'paused' ? 'Paused' : 'Ready'}</span></div><div className="panel-body" style={{ minHeight: 280, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <output aria-label="Elapsed session time" aria-live="off" style={{ fontFamily: 'var(--font-mono,monospace)', fontSize: 'clamp(38px,6vw,68px)', letterSpacing: '-0.05em', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>{current ? formatDuration(sessionDuration(current, now)) : '00:00:00'}</output>
        <p className="help-text">{current ? `${amount(sessionAmount(current, now), current.currency)} earned in this session` : 'Track the time. Keep the details.'}</p>
        <div className="toolbar">{!current ? <button className="button button-primary" disabled={!ready || blocked || busy} onClick={start}>Start timer</button> : <><button className="button button-primary" disabled={blocked || busy} onClick={() => timer(current.status === 'running' ? 'pause' : 'resume')}>{current.status === 'running' ? 'Pause timer' : 'Resume timer'}</button><button className="button" disabled={blocked || busy} onClick={() => timer('stop')}>Stop &amp; save</button></>}</div>
        <p className="help-text">Elapsed time uses UTC timestamps, including after sleep and daylight-saving changes. Amounts are rounded per session in its own currency.</p>
      </div></section>
    </div>
    {error && <p className="status status-error" role="alert">{error}</p>}
    <p className="status" role="status">{message}</p>
    {blocked && <div className="panel"><div className="panel-body"><h3>Protect your saved history</h3><p className="help-text">Tracking is disabled until storage can be read and written safely. Download a recovery copy, or import a valid backup below. Damaged records are never silently replaced.</p><button className="button" onClick={recovery}>Download recovery copy</button></div></div>}
    {state.recoveryEntries.length > 0 && <p className="status">{state.recoveryEntries.length} legacy records could not be interpreted. They are preserved in your JSON backup under recoveryEntries; the original local history is also untouched.</p>}
    <section className="panel"><div className="panel-header"><h2>Time overview</h2><span className="help-text">Daily totals: {timeZone}</span></div><div className="panel-body"><div className="metrics-row"><div><span className="help-text">Today</span><strong style={{ display: 'block' }}>{formatDuration(days[today] || 0)}</strong></div><div><span className="help-text">All time</span><strong style={{ display: 'block' }}>{formatDuration(totalTime)}</strong></div>{Object.entries(totals).map(([code, value]) => <div key={code}><span className="help-text">Total · {code}</span><strong style={{ display: 'block' }}>{amount(value, code)}</strong></div>)}</div>{Object.keys(days).length > 0 && <details><summary>Recent days</summary><div className="metrics-row">{Object.entries(days).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7).map(([date, duration]) => <div key={date}><span className="help-text">{date}</span><strong style={{ display: 'block' }}>{formatDuration(duration)}</strong></div>)}</div><p className="help-text">Shows up to seven calendar days ending with your latest activity. Intervals crossing local midnight are split between days, including 23- or 25-hour daylight-saving days. All-time totals and exports retain the complete history.</p></details>}</div></section>
    <section className="panel"><div className="panel-header"><h2>Session history</h2><span className="help-text">{completed.length} saved {completed.length === 1 ? 'session' : 'sessions'}</span></div><div className="panel-body">
      <div className="toolbar"><button className="button" disabled={!ready || blocked || busy} onClick={addManual}>Add manual entry</button><button className="button" disabled={!state.sessions.length} onClick={() => downloadBlob(new Blob([sessionsCsv(state.sessions, Date.now())], { type: 'text/csv;charset=utf-8' }), 'konverter-time-history.csv', 'time-tracker', 'csv')}>Export CSV</button><button className="button" disabled={!ready} onClick={exportBackup}>Download backup</button>{removed && <button className="button" disabled={busy || blocked} onClick={undo}>Undo deletion</button>}</div>
      {completed.length ? <div style={{ overflowX: 'auto', maxWidth: '100%' }}><table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}><thead><tr>{['Project / task', 'Started', 'Duration', 'Amount', 'Actions'].map(label => <th key={label} style={{ padding: '12px 8px', borderBottom: '1px solid var(--border)' }}>{label}</th>)}</tr></thead><tbody>{completed.slice().sort((a, b) => b.intervals[0].start - a.intervals[0].start).slice(0, limit).map(s => <tr key={s.id}><td style={{ padding: '14px 8px', minWidth: 140, maxWidth: 260, overflowWrap: 'anywhere' }}><strong>{s.project}</strong>{s.task && <div>{s.task}</div>}{s.notes && <details><summary className="help-text">Notes</summary><p style={{ whiteSpace: 'pre-wrap' }}>{s.notes}</p></details>}</td><td style={{ padding: 8, minWidth: 125 }}>{new Date(s.intervals[0].start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td><td style={{ padding: 8, fontFamily: 'var(--font-mono,monospace)' }}>{formatDuration(sessionDuration(s))}</td><td style={{ padding: 8 }}>{amount(sessionAmount(s), s.currency)}<div className="help-text">{amount(s.rate, s.currency)}/h</div></td><td style={{ padding: 8 }}><div className="toolbar"><button className="button button-quiet" disabled={blocked || busy} onClick={() => openEditor(s)} aria-label={`Edit ${s.project}`}>Edit</button><button className="button button-quiet" disabled={blocked || busy} onClick={() => deleteSession(s)} aria-label={`Delete ${s.project}`}>Delete</button></div></td></tr>)}</tbody></table></div> : <div className="empty-state"><p>Your work starts here.</p><p className="help-text">Finish a timer or add a manual entry to build your history.</p></div>}
      {completed.length > limit && <button className="button" onClick={() => setLimit(prev => prev + 30)}>Show more sessions</button>}
      <details><summary>Restore or merge a JSON backup</summary><label className="field">Time Tracker backup<input type="file" accept="application/json,.json" disabled={busy} onChange={e => { importBackup(e.target.files?.[0]); e.target.value = '' }}/></label><p className="help-text">Valid backups are merged without overwriting existing sessions. Conflicting records are rejected. If current storage is damaged, importing first preserves a raw recovery copy.</p></details>
    </div></section>
    {editing && <section className="panel"><div className="panel-header"><h2 ref={manualHeading} tabIndex={-1}>Edit time entry</h2><button className="button button-quiet" onClick={() => setEditing(null)}>Cancel edit</button></div><div className="panel-body"><div className="form-grid"><label className="field">Entry project<input value={editing.project} onChange={e => setEditing({ ...editing, project: e.target.value })}/></label><label className="field">Entry task<input value={editing.task} onChange={e => setEditing({ ...editing, task: e.target.value })}/></label><label className="field">Entry hourly rate<input type="number" min="0" step="0.01" value={editing.rate} onChange={e => setEditing({ ...editing, rate: Number(e.target.value) })}/></label><label className="field">Entry currency<select value={editing.currency} onChange={e => setEditing({ ...editing, currency: e.target.value })}>{[...new Set([...CURRENCIES, editing.currency])].map(code => <option key={code}>{code}</option>)}</select></label></div><label className="field">Entry notes<textarea rows={2} value={editing.notes} onChange={e => setEditing({ ...editing, notes: e.target.value })}/></label><p className="help-text">Edit timestamps in UTC to avoid ambiguity during daylight-saving changes. Paused breaks remain separate intervals. Future or overlapping entries are rejected. If another tab changes this entry, saving stops and preserves your draft.</p>{editing.intervals.map((interval, i) => <div className="form-grid" key={i}><label className="field">Start UTC · interval {i + 1}<input type="datetime-local" step="1" value={utcInput(interval.start)} onChange={e => setEditing({ ...editing, intervals: editing.intervals.map((value, j) => j === i ? { ...value, start: parseUtc(e.target.value) } : value) })}/></label><label className="field">End UTC · interval {i + 1}<input type="datetime-local" step="1" value={utcInput(interval.end)} onChange={e => setEditing({ ...editing, intervals: editing.intervals.map((value, j) => j === i ? { ...value, end: parseUtc(e.target.value) } : value) })}/></label></div>)}<button className="button button-primary" disabled={busy || blocked} onClick={saveManual}>Save time entry</button></div></section>}
  </div>
}
