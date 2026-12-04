import type { Metadata } from 'next'
import { getToolByHref } from '@/lib/tool-catalog'

export const SITE_URL = 'https://www.konverter-online.com'
export const SITE_NAME = 'Konverter Online'
export const SOCIAL_IMAGE = `${SITE_URL}/opengraph-image`

interface PageMeta {
  path: string
  title: string
  description: string
}

/** Use the same page identity in search results, link previews, and canonical URLs. */
export function createPageMetadata({ path, title, description }: PageMeta): Metadata {
  const canonical = `${SITE_URL}${path === '/' ? '/' : path}`
  return {
    title,
    description,
    alternates: { canonical },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: 'website',
      locale: 'en_US',
      images: [{ url: SOCIAL_IMAGE, width: 1200, height: 630, alt: 'Konverter Online — free browser tools' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [SOCIAL_IMAGE] },
  }
}

const toolMeta: Record<string, Omit<PageMeta, 'path'>> = {
  '/': {
    title: 'SVG Converter — SVG to JSX, CSS & Base64 | Konverter',
    description: 'Convert SVG to React JSX, CSS backgrounds or Base64 online. Preview, optimize and export your SVG in the browser. Free, with no sign-up.',
  },
  '/json-formatter': {
    title: 'JSON Formatter & Validator — Format JSON Online | Konverter',
    description: 'Format, validate and minify JSON online. Paste a JSON document, find syntax errors, convert to YAML and copy the result. Processing stays in your browser.',
  },
  '/css-minifier': {
    title: 'CSS Minifier — Compress CSS Online | Konverter',
    description: 'Minify CSS online, compare the input and output sizes, and copy or download your stylesheet. Free browser tool with no sign-up.',
  },
  '/base64-converter': {
    title: 'Base64 Encoder & Decoder — Text and Files | Konverter',
    description: 'Encode text or files to Base64 and decode Base64 to text online. Copy or download the result with processing in your browser. No sign-up needed.',
  },
  '/favicon-generator': {
    title: 'Favicon Generator — ICO, PNG & PWA Icons | Konverter',
    description: 'Turn an SVG or PNG logo into a favicon and PWA icon pack. Preview the icons and download the assets, web manifest and HTML tags in one ZIP.',
  },
  '/svg-icon-pack-generator': {
    title: 'SVG Icon Pack Generator — React, Vue & Sprites | Konverter',
    description: 'Batch convert SVG icons into React or Vue components and SVG sprites. Normalize file names and download an icon pack as a ZIP in your browser.',
  },
  '/design-token-generator': {
    title: 'Design Token Generator — CSS, JSON & Tailwind | Konverter',
    description: 'Create color, spacing, radius and typography tokens. Export CSS variables, JSON design tokens or Tailwind configuration from one browser tool.',
  },
  '/color-generator': {
    title: 'Color Palette from Image — Color Generator | Konverter',
    description: 'Extract a color palette from an image. Preview HEX and RGB values, and copy CSS color variables directly in your browser.',
  },
  '/password-generator': {
    title: 'Random Password Generator — Free Online Tool | Konverter',
    description: 'Generate random passwords in your browser. Choose the length and character types, exclude similar characters, and copy your password without an account.',
  },
  '/qr-generator': {
    title: 'QR Code Generator — URL, WiFi & Text | Konverter',
    description: 'Create QR codes for URLs, text, WiFi, email and phone numbers. Customize colors and download a PNG. Free online QR code maker with no sign-up.',
  },
  '/url-shortener': {
    title: 'URL Shortener — Create Short Links with TinyURL | Konverter',
    description: 'Shorten a link through TinyURL, copy it or make a QR code. This tool sends your URL to TinyURL; it does not offer click analytics or custom domains.',
  },
  '/time-tracker': {
    title: 'Online Time Tracker — Work Timer & Hourly Rates | Konverter',
    description: 'Track work sessions, projects and hourly rates with a free online time tracker. Session history is saved in this browser. No account required.',
  },
  '/image-converter': {
    title: 'Image Converter — PNG, JPG & WebP, Resize Online | Konverter',
    description: 'Convert PNG, JPG and WebP images in your browser. Resize the image, choose an output format and download the result. No file upload to a server.',
  },
  '/url-encoder-decoder': {
    title: 'URL Encoder & Decoder — Percent Encoding Online | Konverter',
    description: 'Encode or decode URLs and query values online. Choose full URL or component mode, handle Unicode text and copy the result. Runs in your browser.',
  },
}

export function getToolMetadata(path: string): Metadata {
  const tool = getToolByHref(path)
  const details = toolMeta[path] ?? (tool ? {
    title: `${tool.shortName} — Free Online Tool | Konverter`,
    description: tool.description,
  } : undefined)
  if (!details) throw new Error(`Missing metadata for tool: ${path}`)
  return createPageMetadata({ path, ...details })
}

export function getToolStructuredData(path: string): Record<string, unknown> | null {
  const tool = getToolByHref(path)
  if (!tool) return null
  const url = `${SITE_URL}${path}`
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${url}#application`,
    name: tool.shortName,
    url,
    description: toolMeta[path]?.description ?? tool.description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires a modern web browser with JavaScript enabled.',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
  }
}

/** JSON-LD belongs in a script element; escape markup even for local content. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

// Compatibility for the older SEOHead helper. Unknown tools must never claim the home canonical.
export function getSEOConfig(path: string) {
  const metadata = getToolMetadata(path)
  const title = String(metadata.title)
  const description = String(metadata.description)
  return {
    title, description, keywords: undefined,
    canonical: `${SITE_URL}${path}`,
    ogTitle: title, ogDescription: description,
    ogImage: SOCIAL_IMAGE, ogImageAlt: 'Konverter Online — free browser tools',
    twitterTitle: title, twitterDescription: description,
    structuredData: getToolStructuredData(path),
  }
}
