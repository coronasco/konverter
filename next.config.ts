import type { NextConfig } from 'next'
const preview = process.env.VERCEL_ENV === 'preview' || process.env.DEPLOY_ENV === 'preview' || process.env.NEXT_PUBLIC_DEPLOY_ENV === 'preview'
const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source:'/blog/time-tracker-guide',has:[{type:'host',value:'konverter-online.com'}],destination:'https://www.konverter-online.com/blog/time-tracking-guide',permanent:true },
      { source:'/blog/time-tracker-guide',destination:'/blog/time-tracking-guide',permanent:true },
      { source:'/:path*',has:[{type:'host',value:'konverter-online.com'}],destination:'https://www.konverter-online.com/:path*',permanent:true },
    ]
  },
  async headers() {
    return [{ source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
      ...(preview ? [{key:'X-Robots-Tag',value:'noindex, nofollow'}] : []),
    ] }]
  },
}
export default nextConfig
