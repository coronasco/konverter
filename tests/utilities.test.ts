import { describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import jsQR from 'jsqr'
import { contrastRatio, extractPalette, paletteCss } from '../lib/color-engine'
import { buildQrPayload, createQrMatrix, DEFAULT_QR_OPTIONS, escapeWifi, qrSvg, validateQrOptions } from '../lib/qr-engine'
import { normalizeHttpUrl, shortenUrl } from '../lib/shortener'
import { activeSession, changeTimer, csvCell, durationsByDay, emptyTimeState, LEGACY_TIME_KEY, migrateLegacySessions, moneyTotals, readTimeState, saveManualSession, sessionAmount, sessionDuration, sessionsCsv, startTimeSession, TIME_BACKUP_KEY, TIME_KEY, TimeSession, TimeStorage, transactTime, validateTimeState, writeTimeState } from '../lib/time-engine'

const details = { project: 'Konverter', task: 'Interface', notes: '', category: 'Development', rate: 30, currency: 'EUR' }
const createMemoryStorage = () => {
  const map = new Map<string, string>(), writes: string[] = []
  const storage: TimeStorage = { getItem: key => map.get(key) ?? null, setItem: (key, value) => { writes.push(key); map.set(key, value) }, removeItem: key => { map.delete(key) } }
  return { map, writes, storage }
}
const completed = (start: string, end: string, id = 'a'): TimeSession => ({ ...details, id, createdAt: Date.parse(start), status: 'completed', intervals: [{ start: Date.parse(start), end: Date.parse(end) }] })

async function decodeSvg(svg: string): Promise<string | undefined> {
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data
}

describe('image palette extraction', () => {
  it('extracts exact known colors with weighted proportions and no synthetic extras', () => {
    const pixels = new Uint8ClampedArray([255,0,0,255,255,0,0,255,0,0,255,255,0,255,0,0])
    const colors = extractPalette(pixels, 8)
    expect(colors.map(c => c.hex)).toEqual(['#ff0000', '#0000ff'])
    expect(colors.map(c => c.percentage)).toEqual([66.67, 33.33])
    expect(extractPalette(pixels, 8)).toEqual(colors)
    expect(paletteCss(colors)).toContain('--color-2: #0000ff;')
  })
  it('returns one color for a monochrome image and rejects transparent-only images', () => {
    expect(extractPalette(new Uint8Array([20,40,60,255,20,40,60,255]), 12)).toHaveLength(1)
    expect(() => extractPalette(new Uint8Array([20,40,60,0]), 3)).toThrow('transparent')
  })
  it('composites partial alpha against the declared matte', () => {
    expect(extractPalette(new Uint8Array([255,0,0,128]), 1, [255,255,255])[0].hex).toBe('#ff7f7f')
    expect(extractPalette(new Uint8Array([255,0,0,128]), 1, [0,0,0])[0].hex).toBe('#800000')
  })
  it('clusters a photographic-style gradient deterministically within the requested count', () => {
    const pixels = new Uint8Array(256 * 4)
    for (let i=0;i<256;i++) pixels.set([i, 255-i, (i*17)%256, 255], i*4)
    const colors = extractPalette(pixels, 6)
    expect(colors).toHaveLength(6)
    expect(new Set(colors.map(c => c.hex)).size).toBe(6)
    expect(extractPalette(pixels, 6)).toEqual(colors)
    expect(colors.reduce((sum,c) => sum+c.percentage,0)).toBeCloseTo(100, 1)
  })
  it('calculates WCAG contrast and validates inputs', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21)
    expect(contrastRatio('#087f5b', '#087f5b')).toBe(1)
    expect(() => contrastRatio('#oops', '#ffffff')).toThrow()
    expect(() => extractPalette(new Uint8Array(3), 2)).toThrow()
  })
})

describe('QR payload and actual SVG output', () => {
  it('escapes Wi-Fi credentials including delimiters and quotes', () => {
    expect(escapeWifi('a;:"b\\,c')).toBe('a\\;\\:\\"b\\\\\\,c')
    const payload = buildQrPayload({ type:'wifi', content:'', ssid:'Café;net', password:'a:b\\c,d"e;', encryption:'WPA', hidden:true })
    expect(payload).toBe('WIFI:T:WPA;S:Café\\;net;P:a\\:b\\\\c\\,d\\"e\\;;H:true;;')
  })
  it('preserves URL queries and fragments and encodes structured email fields', () => {
    const url = 'https://example.com/?name=%C8%99&value=a%26b#chapter'
    expect(buildQrPayload({type:'url', content:url})).toBe(url)
    expect(buildQrPayload({type:'email',content:'',email:'hello@example.com',subject:'Salut & bună',body:'Line 1\nLine 2'})).toBe('mailto:hello@example.com?subject=Salut%20%26%20bun%C4%83&body=Line%201%0ALine%202')
    expect(buildQrPayload({type:'phone',content:'',phone:'+39 (011) 123-456'})).toBe('tel:+39011123456')
  })
  it('rejects invalid URLs, missing credentials, too much content and low contrast', () => {
    expect(() => buildQrPayload({type:'url',content:'javascript:alert(1)'})).toThrow()
    expect(() => buildQrPayload({type:'wifi',content:'',ssid:'Test',password:''})).toThrow('password')
    expect(() => buildQrPayload({type:'text',content:'😀'.repeat(800)})).toThrow('large')
    expect(() => validateQrOptions({...DEFAULT_QR_OPTIONS,foreground:'#aaaaaa'})).toThrow('contrast')
    expect(() => validateQrOptions({...DEFAULT_QR_OPTIONS,margin:0})).toThrow('quiet zone')
  })
  it.each([
    'Bună România! 👋 日本語',
    'https://example.com/?x=one%26two&y=3#part',
    buildQrPayload({type:'wifi',content:'',ssid:'Café;net',password:'x:y;z\\q',encryption:'WPA'}),
  ])('independently decodes rasterized exported SVG exactly: %s', async payload => {
    const matrix = await createQrMatrix(payload, DEFAULT_QR_OPTIONS)
    const svg = qrSvg(matrix, DEFAULT_QR_OPTIONS)
    expect(svg).toContain('width="512" height="512"')
    expect(await decodeSvg(svg)).toBe(payload)
  })
  it.each(['round','square','original'] as const)('exports a decodable SVG with an embedded %s logo', async shape => {
    const logoPng = await sharp({create:{width:80,height:40,channels:4,background:{r:8,g:127,b:91,alpha:1}}}).png().toBuffer()
    const options = {...DEFAULT_QR_OPTIONS, errorCorrection:'H' as const}
    const payload = 'https://www.konverter-online.com/'
    const matrix = await createQrMatrix(payload, options)
    const svg = qrSvg(matrix, options, {dataUrl:`data:image/png;base64,${logoPng.toString('base64')}`,width:80,height:40,size:12,shape})
    expect(await decodeSvg(svg)).toBe(payload)
  })
})

describe('TinyURL integration contracts', () => {
  it('validates schemes without changing encoded query strings or fragments', () => {
    const input = 'https://example.com/path?x=a%26b#frag'
    expect(normalizeHttpUrl(input)).toBe(input)
    for (const invalid of ['ftp://example.com','javascript:alert(1)','example.com','https://user:pass@example.com','https://example.com/a b']) expect(() => normalizeHttpUrl(invalid)).toThrow()
  })
  it('sends the entire URL to TinyURL and accepts only its real response shape', async () => {
    let requested = ''
    const input = 'https://example.com/?x=a%26b#fragment'
    const fetcher = (async (url: string | URL | Request) => { requested = String(url); return new Response('https://tinyurl.com/abc123') }) as typeof fetch
    expect(await shortenUrl(input, fetcher)).toBe('https://tinyurl.com/abc123')
    expect(new URL(requested).searchParams.get('url')).toBe(input)
    await expect(shortenUrl(input, (async () => new Response('Error')) as typeof fetch)).rejects.toMatchObject({code:'invalid_response'})
    await expect(shortenUrl(input, (async () => new Response('https://evil.example/abc')) as typeof fetch)).rejects.toMatchObject({code:'invalid_response'})
  })
  it('classifies rate limits, provider failure and timeout without simulated success', async () => {
    await expect(shortenUrl('https://example.com', (async () => new Response('',{status:429})) as typeof fetch)).rejects.toMatchObject({code:'rate_limit',status:429})
    await expect(shortenUrl('https://example.com', (async () => new Response('',{status:503})) as typeof fetch)).rejects.toMatchObject({code:'provider_unavailable'})
    const fetcher = ((_url: unknown, init?: RequestInit) => new Promise((_resolve,reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted','AbortError'))))) as typeof fetch
    await expect(shortenUrl('https://example.com',fetcher,2)).rejects.toMatchObject({code:'timeout',status:504})
  })
})

describe('durable time history', () => {
  it('migrates completed legacy records without touching their original data', () => {
    const old = [{id:'1',projectName:'Client',category:'Design',hourlyRate:40,currency:'EUR',startTime:1000,endTime:3601999,duration:3600,earnings:40,isActive:false}]
    const {storage,map,writes} = createMemoryStorage()
    map.set(LEGACY_TIME_KEY, JSON.stringify(old))
    const state = readTimeState(storage)
    expect(writes).toEqual([])
    expect(state.sessions[0].legacy).toEqual(old[0])
    expect(sessionDuration(state.sessions[0])).toBe(3600000)
    expect(sessionAmount(state.sessions[0])).toBe(40)
    writeTimeState(storage,state)
    expect(map.get(LEGACY_TIME_KEY)).toBe(JSON.stringify(old))
    expect(map.get(TIME_BACKUP_KEY)).toBe(JSON.stringify(old))
    expect(readTimeState(storage)).toEqual(state)
  })
  it('preserves unrecognized records for recovery rather than silently dropping them', () => {
    const state = migrateLegacySessions([{projectName:'Bad',duration:'oops'},null])
    expect(state.sessions).toHaveLength(0)
    expect(state.recoveryEntries).toHaveLength(2)
  })
  it('refuses corrupt and unsupported history without writing anything', () => {
    const {storage,map,writes} = createMemoryStorage()
    map.set(TIME_KEY,'{broken')
    expect(() => readTimeState(storage)).toThrow('damaged')
    expect(writes).toEqual([])
    expect(map.get(TIME_KEY)).toBe('{broken')
    expect(() => validateTimeState({version:900,sessions:[]})).toThrow('Unsupported')
  })
  it.each([1, {}, ['identifier'], '', '  ', null])('rejects a non-string or blank session identifier: %j', id => {
    const session = { ...completed('2025-01-02T10:00:00Z', '2025-01-02T11:00:00Z'), id }
    expect(() => validateTimeState({ ...emptyTimeState(), sessions: [session] })).toThrow('identifier')
  })
  it('rejects impossible dates and excessive intervals without overwriting raw history', () => {
    const { storage, map, writes } = createMemoryStorage()
    const extreme = { ...completed('2025-01-02T10:00:00Z', '2025-01-02T11:00:00Z'), intervals: [{ start: 0, end: 8640000000000000 }] }
    const raw = JSON.stringify({ ...emptyTimeState(), sessions: [extreme] })
    map.set(TIME_KEY, raw)
    expect(() => readTimeState(storage)).toThrow('future')
    expect(map.get(TIME_KEY)).toBe(raw)
    expect(writes).toEqual([])
    expect(() => validateTimeState({ ...emptyTimeState(), sessions: [completed('2000-01-01T00:00:00Z', '2020-01-01T00:00:00Z')] })).toThrow('3,660 days')
    expect(validateTimeState({ ...emptyTimeState(), sessions: [completed('1970-01-02T10:00:00Z', '1970-01-02T11:00:00Z')] }).sessions).toHaveLength(1)
  })
  it('retains invalid long legacy records as recovery data and keeps old legitimate records', () => {
    const valid = { id: 17, projectName: 'Old client', startTime: Date.parse('1990-01-01T10:00:00Z'), duration: 3600, hourlyRate: 20 }
    const oversized = { id: 18, projectName: 'Bad duration units', startTime: Date.parse('2000-01-01T00:00:00Z'), duration: 20 * 366 * 86400 }
    const raw = JSON.stringify([valid, oversized])
    const { storage, map } = createMemoryStorage()
    map.set(LEGACY_TIME_KEY, raw)
    const state = readTimeState(storage)
    expect(state.sessions).toHaveLength(1)
    expect(state.sessions[0].id).toBe('17')
    expect(state.sessions[0].legacy).toEqual(valid)
    expect(state.recoveryEntries).toEqual([oversized])
    writeTimeState(storage, state)
    expect(map.get(LEGACY_TIME_KEY)).toBe(raw)
    expect(map.get(TIME_BACKUP_KEY)).toBe(raw)
  })
  it('calculates pause/resume, refresh and sleeping from timestamps', () => {
    let state = startTimeSession(emptyTimeState(),details,1000,'a')
    state = changeTimer(state,'pause',61000)
    expect(sessionDuration(state.sessions[0],900000)).toBe(60000)
    state = changeTimer(state,'resume',121000)
    const {storage} = createMemoryStorage(); writeTimeState(storage,state)
    const refreshed = readTimeState(storage)
    expect(sessionDuration(refreshed.sessions[0],3721000)).toBe(3660000)
    state = changeTimer(refreshed,'stop',3721000)
    expect(activeSession(state)).toBeUndefined()
    expect(sessionAmount(state.sessions[0])).toBe(30.5)
  })
  it('rejects duplicate active timers and backwards clock changes', () => {
    const state = startTimeSession(emptyTimeState(),details,1000,'a')
    expect(() => startTimeSession(state,details,2000,'b')).toThrow('already exists')
    expect(() => changeTimer(state,'stop',500)).toThrow('backwards')
  })
  it('coordinates competing mutations across two tabs in the lease fallback', async () => {
    const {storage} = createMemoryStorage()
    const result = await Promise.allSettled([
      transactTime(storage, s => startTimeSession(s,details,1000,'tab-a')),
      transactTime(storage, s => startTimeSession(s,details,1000,'tab-b')),
    ])
    expect(result.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(readTimeState(storage).sessions).toHaveLength(1)
  })
  it('reports blocked storage instead of silently running an unsaved timer', async () => {
    const storage: TimeStorage = {getItem:()=>null,setItem:()=>{throw new DOMException('Full','QuotaExceededError')},removeItem:()=>{}}
    await expect(transactTime(storage,s=>startTimeSession(s,details,1000,'a'))).rejects.toMatchObject({name:'QuotaExceededError'})
  })
  it('counts an actual hour correctly across forward and backward DST changes', () => {
    const now = Date.parse('2026-12-06T00:00:00Z')
    const spring = completed('2026-03-29T00:30:00Z','2026-03-29T01:30:00Z')
    const autumn = completed('2026-10-25T00:30:00Z','2026-10-25T01:30:00Z')
    expect(sessionDuration(spring)).toBe(3600000)
    expect(sessionDuration(autumn)).toBe(3600000)
    expect(durationsByDay([spring],'Europe/Rome',now)).toEqual({'2026-03-29':3600000})
    expect(durationsByDay([autumn],'Europe/Rome',now)).toEqual({'2026-10-25':3600000})
  })
  it('splits midnight and handles 23-hour and 25-hour local days', () => {
    const now = Date.parse('2026-12-06T00:00:00Z')
    expect(durationsByDay([completed('2026-12-04T22:30:00Z','2026-12-04T23:30:00Z')],'Europe/Rome',now)).toEqual({'2026-12-04':1800000,'2026-12-05':1800000})
    expect(durationsByDay([completed('2026-03-28T23:00:00Z','2026-03-29T22:00:00Z')],'Europe/Rome',now)).toEqual({'2026-03-29':23*3600000})
    expect(durationsByDay([completed('2026-10-24T22:00:00Z','2026-10-25T23:00:00Z')],'Europe/Rome',now)).toEqual({'2026-10-25':25*3600000})
  })
  it('bounds daily reporting even for an unvalidated extreme interval, without changing history totals', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    const extreme = { ...completed('1970-01-01T00:00:00Z', '2026-12-04T12:00:00Z'), intervals: [{ start: 0, end: 8640000000000000 }] }
    const calls = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
    try {
      const report = durationsByDay([extreme], 'UTC', now)
      expect(Object.keys(report)).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
      expect(Object.values(report).reduce((a, b) => a + b, 0)).toBe(156 * 3600000)
      expect(calls.mock.calls.length).toBeLessThan(600)
      expect(sessionDuration(extreme)).toBe(8640000000000000)
      expect(extreme.intervals[0].end).toBe(8640000000000000)
      expect(() => durationsByDay([extreme], 'UTC', now, 100000000)).toThrow('1 to 31')
    } finally { calls.mockRestore() }
  })
  it('keeps currency totals separate and rounds by currency', () => {
    const a=completed('2026-01-01T10:00:00Z','2026-01-01T11:00:00Z')
    const b={...completed('2026-01-01T12:00:00Z','2026-01-01T12:30:00Z','b'),currency:'USD',rate:25}
    expect(moneyTotals([a,b])).toEqual({EUR:30,USD:12.5})
    expect(sessionAmount({...b,currency:'JPY'})).toBe(13)
  })
  it('rejects overlapping and future manual entries while permitting adjacent intervals', () => {
    const a=completed('2026-01-01T10:00:00Z','2026-01-01T11:00:00Z')
    const state={...emptyTimeState(),sessions:[a]}, now=Date.parse('2026-01-02T00:00:00Z')
    expect(() => saveManualSession(state,completed('2026-01-01T10:30:00Z','2026-01-01T11:30:00Z','b'),now)).toThrow('overlaps')
    expect(() => saveManualSession(state,completed('2026-01-03T10:30:00Z','2026-01-03T11:30:00Z','b'),now)).toThrow('future')
    expect(saveManualSession(state,completed('2026-01-01T11:00:00Z','2026-01-01T12:00:00Z','b'),now).sessions).toHaveLength(2)
  })
  it('refuses stale manual edits and deleted records while permitting a current original snapshot', () => {
    const original = { ...completed('2025-01-01T10:00:00Z', '2025-01-01T11:00:00Z'), notes: 'Original note' }
    const draft = { ...original, project: 'Edited project' }
    const latest = { ...emptyTimeState(), sessions: [{ ...original, notes: 'New note saved by another tab' }] }
    const now = Date.parse('2026-12-04T12:00:00Z')
    expect(() => saveManualSession(latest, draft, now, original)).toThrow('changed in another tab')
    expect(() => saveManualSession(latest, draft, now)).toThrow('changed in another tab')
    expect(latest.sessions[0].notes).toBe('New note saved by another tab')
    expect(draft.notes).toBe('Original note')
    expect(() => saveManualSession(emptyTimeState(), draft, now, original)).toThrow('deleted in another tab')
    const saved = saveManualSession({ ...emptyTimeState(), sessions: [original] }, draft, now, original)
    expect(saved.sessions[0].project).toBe('Edited project')
    expect(saved.sessions[0].notes).toBe('Original note')
  })
  it('escapes CSV quotes/newlines and neutralizes spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('normal, "quoted"\nline')).toBe('"normal, ""quoted""\nline"')
    expect(csvCell(' +1')).toBe('"\' +1"')
    const session={...completed('2026-01-01T10:00:00Z','2026-01-01T11:00:00Z'),project:'=1+1',notes:'line\n"quoted"'}
    const csv=sessionsCsv([session])
    expect(csv).toContain('"\'=1+1"')
    expect(csv).toContain('2026-01-01T10:00:00.000Z')
    expect(csv).toContain('"3600","30","EUR","30"')
  })
})
