import { MetadataRoute } from 'next'
import { SITE_ORIGIN, IS_PREVIEW } from '@/lib/metadata'
export default function robots(): MetadataRoute.Robots {
  if (IS_PREVIEW) return { rules: [{ userAgent: '*', disallow: '/' }] }
  const disallow = ['/api/', '/admin/', '/private/', '/_vercel/']
  return { rules: [{ userAgent: '*', allow: '/', disallow }, { userAgent: 'OAI-SearchBot', allow: '/', disallow }], sitemap: `${SITE_ORIGIN}/sitemap.xml`, host: SITE_ORIGIN }
}
