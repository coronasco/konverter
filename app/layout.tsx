import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import StudioShell from '@/components/StudioShell'
import AnalyticsConsent from '@/components/AnalyticsConsent'
import JsonLd from '@/components/JsonLd'
import { SITE_ORIGIN, IS_PREVIEW } from '@/lib/metadata'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: 'Konverter — frontend files, ready to ship',
  description: 'Twelve focused browser tools for SVG, assets, code and everyday work. Convert, inspect, copy and download real results.',
  robots: IS_PREVIEW ? { index: false, follow: false } : { index: true, follow: true },
  other: { 'google-adsense-account': 'ca-pub-7278381785440044' },
}
const themeScript = `(function(){try{var p=localStorage.getItem('konverter-theme')||localStorage.getItem('theme');var d=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.classList.toggle('dark',d)}catch(e){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.classList.toggle('dark',document.documentElement.dataset.theme==='dark')}})()`
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}><head><script dangerouslySetInnerHTML={{ __html: themeScript }} /><JsonLd value={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Konverter', url: `${SITE_ORIGIN}/`, description: 'Browser tools for SVG, frontend assets, code and everyday work.', sameAs: ['https://github.com/coronasco/konverter'] }} /></head><body><StudioShell>{children}</StudioShell><AnalyticsConsent /></body></html>
}
