export interface TimeSession {
  id: string
  projectName: string
  category: string
  hourlyRate: number
  currency: string
  startTime: number
  endTime?: number
  duration: number
  earnings: number
  isActive: boolean
}

export function isTimeSession(value: unknown): value is TimeSession {
  if (!value || typeof value !== 'object') return false
  const session = value as Record<string, unknown>
  return ['id', 'projectName', 'category', 'currency'].every(key => typeof session[key] === 'string') &&
    ['hourlyRate', 'startTime', 'duration', 'earnings'].every(key => typeof session[key] === 'number' && Number.isFinite(session[key]) && Number(session[key]) >= 0) &&
    (session.endTime === undefined || (typeof session.endTime === 'number' && Number.isFinite(session.endTime))) &&
    typeof session.isActive === 'boolean'
}

/** Different currencies are separate totals, never added or implicitly converted. */
export function earningsByCurrency(sessions: TimeSession[]): Record<string, number> {
  return sessions.reduce<Record<string, number>>((totals, session) => {
    totals[session.currency] = (totals[session.currency] || 0) + session.earnings
    return totals
  }, Object.create(null))
}
