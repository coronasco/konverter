export async function GET() {
  return Response.json({ status: 'ok', service: 'Konverter', version: '1.0.0' }, { headers: { 'Cache-Control': 'no-store' } })
}
