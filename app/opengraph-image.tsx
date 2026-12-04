import { ImageResponse } from 'next/og'

export const alt = 'Konverter Online — free browser tools for SVG, images and code'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 72, background: '#f5f8f7', color: '#14332f', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 32, fontWeight: 700 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: 16, background: '#087f6d', color: '#ffffff', fontSize: 44 }}>K</div>
        Konverter Online
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 78, lineHeight: 1.05, fontWeight: 700, letterSpacing: -3 }}>Small tasks. Simply done.</div>
        <div style={{ fontSize: 30, color: '#49665f' }}>Free browser tools for SVG, images and code.</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cddcd7', paddingTop: 26, fontSize: 24 }}>
        <span>Convert · Format · Create</span><span>konverter-online.com</span>
      </div>
    </div>,
    size,
  )
}
