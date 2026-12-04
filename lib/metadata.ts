import type { Metadata } from 'next'

export const SITE_ORIGIN = 'https://www.konverter-online.com'
export const IS_PREVIEW = process.env.VERCEL_ENV === 'preview' || process.env.DEPLOY_ENV === 'preview' || process.env.NEXT_PUBLIC_DEPLOY_ENV === 'preview'

export function pageMetadata(path: string, title: string, description: string, type: 'website' | 'article' = 'website'): Metadata {
  const url = `${SITE_ORIGIN}${path === '/' ? '/' : path}`
  return {
    title: `${title} | Konverter`, description,
    alternates: { canonical: url },
    openGraph: { type, title, description, url, siteName: 'Konverter', images: [{ url: `${SITE_ORIGIN}/opengraph-image`, width: 1200, height: 630, alt: 'Konverter — frontend files, ready to ship.' }] },
    twitter: { card: 'summary_large_image', title, description, images: [`${SITE_ORIGIN}/opengraph-image`] },
    robots: IS_PREVIEW ? { index: false, follow: false } : { index: true, follow: true },
  }
}

export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}
