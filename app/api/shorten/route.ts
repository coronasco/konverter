import { NextResponse } from 'next/server'
import { shortenUrl, ShortenerError } from '@/lib/shortener'

export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!request.headers.get('content-type')?.includes('application/json')) return NextResponse.json({ error: 'Send a JSON request.', code: 'invalid_request' }, { status: 415, headers })
  if (Number(request.headers.get('content-length') || 0) > 20000) return NextResponse.json({ error: 'The URL is too long.', code: 'invalid_url' }, { status: 413, headers })
  try {
    const raw = await request.text()
    if (raw.length > 20000) return NextResponse.json({ error: 'The URL is too long.', code: 'invalid_url' }, { status: 413, headers })
    const body = JSON.parse(raw)
    const url = await shortenUrl(body.url)
    return NextResponse.json({ url, provider: 'TinyURL' }, { headers })
  } catch (error) {
    if (error instanceof ShortenerError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status, headers })
    return NextResponse.json({ error: 'Invalid request. Enter a complete HTTP or HTTPS URL.', code: 'invalid_request' }, { status: 400, headers })
  }
}
