import { ImageResponse } from 'next/og'
export const alt = 'Konverter — frontend files, ready to ship.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default function OpenGraphImage() {
  return new ImageResponse(<div style={{ width:'100%',height:'100%',display:'flex',flexDirection:'column',padding:'64px',background:'#F6F8F7',color:'#17211C',fontFamily:'sans-serif' }}><div style={{display:'flex',fontSize:34,fontWeight:700}}>Konverter<span style={{color:'#087F5B'}}>.</span></div><div style={{display:'flex',flexDirection:'column',marginTop:75,fontSize:76,fontWeight:700,lineHeight:1.04,letterSpacing:-3}}><span>Frontend files,</span><span style={{color:'#087F5B'}}>ready to ship.</span></div><div style={{display:'flex',marginTop:42,fontSize:25,color:'#56645E'}}>SVG · Assets · Code · Everyday tools</div><div style={{display:'flex',marginTop:'auto',fontSize:20,color:'#087F5B'}}>konverter-online.com</div></div>, size)
}
