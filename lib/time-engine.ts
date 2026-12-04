export const TIME_KEY = 'konverter.time.v2'
export const LEGACY_TIME_KEY = 'timeTrackerSessions'
export const TIME_BACKUP_KEY = 'konverter.time.legacy-backup'
export const TIME_LOCK = 'konverter-time-write-v2'
const DAY_MS = 86400000
export const MAX_TIME_INTERVAL_MS = 3660 * DAY_MS
export const TIME_FUTURE_TOLERANCE_MS = 5 * 60000

export interface TimeInterval { start: number; end: number | null }
export interface TimeSession {
  id: string
  project: string
  task: string
  notes: string
  category: string
  rate: number
  currency: string
  createdAt: number
  status: 'running' | 'paused' | 'completed'
  intervals: TimeInterval[]
  legacy?: Record<string, unknown>
}
export interface TimeState { version: 2; revision: number; sessions: TimeSession[]; recoveryEntries: unknown[] }
export interface TimeStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export const emptyTimeState = (): TimeState => ({ version: 2, revision: 0, sessions: [], recoveryEntries: [] })
const timestamp = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 8640000000000000

export function validateSession(session: TimeSession, now = Date.now()): void {
  if (!session || typeof session !== 'object' || Array.isArray(session) || typeof session.id !== 'string' || !session.id.trim()) throw new Error('Every session needs a non-empty string identifier.')
  if (typeof session.project !== 'string' || !session.project.trim()) throw new Error('Every session needs a project name.')
  if (![session.task, session.notes, session.category].every(v => typeof v === 'string')) throw new Error('Session text fields are invalid.')
  if (!Number.isFinite(session.rate) || session.rate < 0 || session.rate > 1000000) throw new Error('Hourly rate must be between 0 and 1,000,000.')
  if (typeof session.currency !== 'string' || !/^[A-Z]{3}$/.test(session.currency)) throw new Error('Use a three-letter currency code.')
  if (!['running', 'paused', 'completed'].includes(session.status) || !timestamp(session.createdAt)) throw new Error('Session state is invalid.')
  if (!Array.isArray(session.intervals) || !session.intervals.length) throw new Error('A session needs at least one time interval.')
  const futureLimit = now + TIME_FUTURE_TOLERANCE_MS
  if (session.createdAt > futureLimit) throw new Error('Saved history contains a timestamp in the future. Check the system clock or correct the backup; the stored data has not been changed.')
  let open = 0
  session.intervals.forEach((interval, i) => {
    if (!interval || !timestamp(interval.start) || (interval.end !== null && (!timestamp(interval.end) || interval.end < interval.start))) throw new Error('Every interval needs a valid start and an end at or after its start.')
    if (interval.start > futureLimit || (interval.end !== null && interval.end > futureLimit)) throw new Error('Saved history contains a timestamp in the future. Check the system clock or correct the backup; the stored data has not been changed.')
    // A generous ceiling catches corrupted duration units while keeping old,
    // legitimate sessions. Record age is unrestricted; raw legacy data remains recoverable.
    if (interval.end !== null && interval.end - interval.start > MAX_TIME_INTERVAL_MS) throw new Error('A single time interval cannot exceed 3,660 days. Split genuine longer records into shorter intervals; the stored data has not been changed.')
    if (interval.end === null) { open++; if (i !== session.intervals.length - 1) throw new Error('Only the last interval can be running.') }
    if (i && session.intervals[i - 1].end! > interval.start) throw new Error('Time intervals cannot overlap.')
  })
  if ((session.status === 'running' && open !== 1) || (session.status !== 'running' && open !== 0)) throw new Error('The active interval does not match the session state.')
}

export function validateTimeState(value: unknown): TimeState {
  if (!value || typeof value !== 'object') throw new Error('The time history is not a valid backup.')
  const state = value as TimeState
  if (state.version !== 2 || !Number.isInteger(state.revision) || state.revision < 0 || !Array.isArray(state.sessions)) throw new Error('Unsupported or damaged time history. Export a recovery copy before replacing it.')
  const ids = new Set<string>()
  for (const session of state.sessions) {
    validateSession(session)
    if (ids.has(session.id)) throw new Error('The backup contains duplicate session identifiers.')
    ids.add(session.id)
  }
  if (state.sessions.filter(s => s.status !== 'completed').length > 1) throw new Error('The backup contains more than one active or paused session.')
  if (state.recoveryEntries !== undefined && !Array.isArray(state.recoveryEntries)) throw new Error('The recovery records are invalid.')
  return { ...state, recoveryEntries: state.recoveryEntries || [] }
}

/** Old records remain intact under their original key and within each migrated record. */
export function migrateLegacySessions(value: unknown): TimeState {
  if (!Array.isArray(value)) throw new Error('Legacy time history is damaged. Download its recovery copy before replacing it.')
  const state = emptyTimeState(), ids = new Set<string>()
  value.forEach((record, index) => {
    if (!record || typeof record !== 'object') { state.recoveryEntries.push(record); return }
    const old = record as Record<string, unknown>
    const start = Number(old.startTime), duration = Number(old.duration)
    const rate = Number(old.hourlyRate ?? 0)
    if (!timestamp(start) || !Number.isFinite(duration) || duration < 0 || !Number.isFinite(rate) || rate < 0 || typeof old.projectName !== 'string' || !old.projectName.trim()) { state.recoveryEntries.push(record); return }
    let id = String(old.id ?? `legacy-${index}-${start}`)
    while (ids.has(id)) id += `-${index}`
    ids.add(id)
    const session: TimeSession = {
      id, project: old.projectName, task: typeof old.task === 'string' ? old.task : '', notes: typeof old.notes === 'string' ? old.notes : '',
      category: typeof old.category === 'string' ? old.category : 'Other', rate,
      currency: typeof old.currency === 'string' && /^[A-Z]{3}$/.test(old.currency) ? old.currency : 'USD',
      createdAt: start, status: 'completed', intervals: [{ start, end: start + duration * 1000 }], legacy: { ...old },
    }
    try { validateSession(session); state.sessions.push(session) } catch { state.recoveryEntries.push(record) }
  })
  return state
}

export function readTimeState(storage: TimeStorage): TimeState {
  const current = storage.getItem(TIME_KEY)
  if (current !== null) {
    try { return validateTimeState(JSON.parse(current)) } catch (error) { throw new Error(error instanceof SyntaxError ? 'Saved time history is damaged. Download its recovery copy; it has not been overwritten.' : (error as Error).message) }
  }
  const legacy = storage.getItem(LEGACY_TIME_KEY)
  if (legacy === null) return emptyTimeState()
  let parsed: unknown
  try { parsed = JSON.parse(legacy) } catch { throw new Error('Legacy time history is damaged. Download its recovery copy; it has not been overwritten.') }
  return migrateLegacySessions(parsed)
}

export function writeTimeState(storage: TimeStorage, state: TimeState): void {
  validateTimeState(state)
  const legacy = storage.getItem(LEGACY_TIME_KEY)
  if (legacy !== null && storage.getItem(TIME_BACKUP_KEY) === null) storage.setItem(TIME_BACKUP_KEY, legacy)
  storage.setItem(TIME_KEY, JSON.stringify(state))
}

export function sessionDuration(session: TimeSession, now = Date.now()): number {
  return session.intervals.reduce((sum, i) => sum + Math.max(0, (i.end ?? now) - i.start), 0)
}
export function sessionAmount(session: TimeSession, now = Date.now()): number {
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency: session.currency }).resolvedOptions().maximumFractionDigits ?? 2
  const factor = 10 ** digits
  return Math.round((sessionDuration(session, now) / 3600000 * session.rate + Number.EPSILON) * factor) / factor
}
export function moneyTotals(sessions: TimeSession[], now = Date.now()): Record<string, number> {
  return sessions.reduce<Record<string, number>>((totals, s) => {
    totals[s.currency] = Math.round(((totals[s.currency] || 0) + sessionAmount(s, now)) * 1000) / 1000
    return totals
  }, {})
}
export function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(sec / 3600).toString().padStart(2, '0')}:${Math.floor(sec / 60 % 60).toString().padStart(2, '0')}:${(sec % 60).toString().padStart(2, '0')}`
}
export function activeSession(state: TimeState): TimeSession | undefined { return state.sessions.find(s => s.status !== 'completed') }

export function startTimeSession(state: TimeState, details: Pick<TimeSession, 'project' | 'task' | 'notes' | 'category' | 'rate' | 'currency'>, now: number, id: string): TimeState {
  if (activeSession(state)) throw new Error('A timer already exists in this browser. Resume or finish it before starting another.')
  const session: TimeSession = { ...details, project: details.project.trim(), id, createdAt: now, status: 'running', intervals: [{ start: now, end: null }] }
  validateSession(session, now)
  return { ...state, revision: state.revision + 1, sessions: [session, ...state.sessions] }
}
export function changeTimer(state: TimeState, action: 'pause' | 'resume' | 'stop', now: number): TimeState {
  const active = activeSession(state)
  if (!active) throw new Error('There is no active timer. Another tab may have already finished it.')
  if (action === 'resume' && active.status !== 'paused') throw new Error('The timer is already running.')
  if (action === 'pause' && active.status !== 'running') throw new Error('The timer is already paused.')
  const intervals = active.intervals.map(i => ({ ...i }))
  if (action === 'resume') {
    if (now < intervals[intervals.length - 1].end!) throw new Error('The system clock moved backwards. Wait until it is corrected before resuming.')
    intervals.push({ start: now, end: null })
  } else if (active.status === 'running') {
    const last = intervals[intervals.length - 1]
    if (now < last.start) throw new Error('The system clock moved backwards. Correct it before stopping this timer.')
    last.end = now
  }
  const updated = { ...active, intervals, status: action === 'stop' ? 'completed' : action === 'pause' ? 'paused' : 'running' } as TimeSession
  return { ...state, revision: state.revision + 1, sessions: state.sessions.map(s => s.id === active.id ? updated : s) }
}

export function saveManualSession(state: TimeState, candidate: TimeSession, now = Date.now(), original?: TimeSession | null): TimeState {
  const existing = state.sessions.find(s => s.id === candidate.id)
  if (candidate.status !== 'completed' || (existing && existing.status !== 'completed')) throw new Error('Finish the timer before editing its intervals.')
  if (existing && (!original || JSON.stringify(existing) !== JSON.stringify(original))) throw new Error('This entry changed in another tab. Your draft was kept. Cancel this edit and reopen the saved entry to review the latest version before saving.')
  if (!existing && original) throw new Error('This entry was deleted in another tab. Your draft was kept, but the deleted record has not been recreated.')
  validateSession(candidate, now)
  for (const interval of candidate.intervals) {
    if (interval.end! > now || interval.start > now) throw new Error('Manual entries cannot be in the future.')
    if (interval.end === interval.start) throw new Error('The end must be after the start.')
    for (const other of state.sessions) {
      if (other.id === candidate.id) continue
      if (other.intervals.some(i => interval.start < (i.end ?? now) && interval.end! > i.start)) throw new Error('This interval overlaps another session. Adjust its start or end.')
    }
  }
  return { ...state, revision: state.revision + 1, sessions: state.sessions.some(s => s.id === candidate.id) ? state.sessions.map(s => s.id === candidate.id ? candidate : s) : [candidate, ...state.sessions] }
}

export function csvCell(value: unknown): string {
  let text = String(value ?? '')
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}
export function sessionsCsv(sessions: TimeSession[], now = Date.now()): string {
  const rows: unknown[][] = [['Project', 'Task', 'Notes', 'Category', 'Start UTC', 'End UTC', 'Duration seconds', 'Hourly rate', 'Currency', 'Amount', 'Status', 'Intervals UTC']]
  sessions.forEach(s => rows.push([s.project, s.task, s.notes, s.category, new Date(s.intervals[0].start).toISOString(), s.status === 'running' ? '' : new Date(s.intervals[s.intervals.length - 1].end!).toISOString(), sessionDuration(s, now) / 1000, s.rate, s.currency, sessionAmount(s, now), s.status, JSON.stringify(s.intervals.map(i => ({ start: new Date(i.start).toISOString(), end: i.end === null ? null : new Date(i.end).toISOString() })))]))
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

const formatters = new Map<string, Intl.DateTimeFormat>()
export function dayKey(timestampMs: number, timeZone: string): string {
  if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }))
  const parts = formatters.get(timeZone)!.formatToParts(timestampMs)
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)!.value).join('-')
}
/** Report at most the last seven calendar days of activity by default, without
 * iterating every day in stored history. History, totals and exports remain complete.
 * The bounded window still splits at actual local midnights, including DST. */
export function durationsByDay(sessions: TimeSession[], timeZone: string, now = Date.now(), reportDays = 7): Record<string, number> {
  if (!timestamp(now) || !Number.isInteger(reportDays) || reportDays < 1 || reportDays > 31) throw new Error('Choose a valid time and a daily report window from 1 to 31 days.')
  const result: Record<string, number> = {}
  let latest = 0
  for (const session of sessions) for (const interval of session.intervals) {
    const end = Math.min(interval.end ?? now, now)
    if (Number.isFinite(interval.start) && end > interval.start) latest = Math.max(latest, end)
  }
  if (!latest) return result
  const anchor = latest - 1
  const [year, month, day] = dayKey(anchor, timeZone).split('-').map(Number)
  const earliest = new Date(Date.UTC(year, month - 1, day - reportDays + 1)).toISOString().slice(0, 10)
  let low = Math.max(0, anchor - (reportDays + 2) * DAY_MS), high = anchor
  while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (dayKey(mid, timeZone) < earliest) low = mid; else high = mid }
  const reportStart = dayKey(low, timeZone) >= earliest ? low : high
  for (const session of sessions) for (const interval of session.intervals) {
    let cursor = Math.max(interval.start, reportStart)
    const end = Math.min(interval.end ?? now, now)
    while (cursor < end) {
      const key = dayKey(cursor, timeZone)
      let segmentEnd = end
      if (dayKey(end - 1, timeZone) !== key) {
        let low = cursor, high = Math.min(end, cursor + 27 * 3600000)
        while (high - low > 1) { const mid = Math.floor((low + high) / 2); if (dayKey(mid, timeZone) === key) low = mid; else high = mid }
        segmentEnd = high
      }
      result[key] = (result[key] || 0) + segmentEnd - cursor
      cursor = segmentEnd
    }
  }
  return result
}

/** Mutations always re-read persisted history under a short lock. The timer itself
 * is a single shared record; tabs do not create independent ticking sessions. */
export async function transactTime(storage: TimeStorage, mutate: (state: TimeState) => TimeState): Promise<TimeState> {
  const perform = () => { const next = mutate(readTimeState(storage)); writeTimeState(storage, next); return next }
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(TIME_LOCK, perform)
  // Conservative lease fallback for older browsers: settle ownership before a
  // synchronous read/modify/write and fail rather than overwrite a busy tab.
  const key = `${TIME_LOCK}.lease`, owner = crypto.randomUUID(), now = Date.now()
  let lease: { owner: string; until: number } | null = null
  try { lease = JSON.parse(storage.getItem(key) || 'null') } catch { /* Expired/malformed lease is not user history. */ }
  if (lease && lease.until > now) throw new Error('Another tab is saving the timer. Try again in a moment.')
  storage.setItem(key, JSON.stringify({ owner, until: now + 2000 }))
  await new Promise(resolve => setTimeout(resolve, 70))
  try {
    if (JSON.parse(storage.getItem(key) || 'null')?.owner !== owner) throw new Error('Another tab changed the timer. Try again.')
    return perform()
  } finally {
    try { if (JSON.parse(storage.getItem(key) || 'null')?.owner === owner) storage.removeItem(key) } catch { /* A storage error is handled by the next read. */ }
  }
}
