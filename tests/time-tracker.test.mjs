import test from 'node:test'
import assert from 'node:assert/strict'
import { earningsByCurrency, isTimeSession } from '../lib/time-tracker-utils.ts'

const session = { id: 'existing', projectName: 'Saved work', category: 'Development', hourlyRate: 60, currency: 'EUR', startTime: 123456789, duration: 3600, earnings: 60, isActive: false }

test('existing stored sessions and active sessions remain readable', () => {
  assert.equal(isTimeSession(session), true)
  assert.equal(isTimeSession({ ...session, isActive: true, endTime: undefined }), true)
})

test('corrupt histories are rejected before writes can replace them', () => {
  for (const bad of [null, [], {}, { ...session, duration: '3600' }, { ...session, earnings: null }, { ...session, hourlyRate: -1 }, { ...session, startTime: NaN }]) {
    assert.equal(isTimeSession(bad), false)
  }
})

test('earnings are grouped by currency, never silently added across currencies', () => {
  const grouped = earningsByCurrency([session, { ...session, currency: 'USD', earnings: 20 }, { ...session, earnings: 5 }])
  assert.deepEqual({ ...grouped }, { EUR: 65, USD: 20 })
  assert.deepEqual({ ...earningsByCurrency([]) }, {})
})
