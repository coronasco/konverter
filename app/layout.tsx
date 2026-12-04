import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/react'
import Script from 'next/script'
import Header from '@/components/Header'
import Breadcrumbs from '@/components/Breadcrumbs'
import Footer from '@/components/Footer'
import { ToastContainer } from '@/components/Toast'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL('https://www.konverter-online.com'),
  title: 'Konverter | Free Online Tools',
  description: 'Free online SVG, image and developer tools. Convert files, format code and copy the result. No account needed.',
  other: { 'google-adsense-account': 'ca-pub-7278381785440044' },
  openGraph: { type: 'website', siteName: 'Konverter Online', images: ['/opengraph-image'] },
  twitter: { card: 'summary_large_image', images: ['/opengraph-image'] },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* Google AdSense */}
        <meta name="google-adsense-account" content="ca-pub-7278381785440044" />
        <Script
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7278381785440044"
          strategy="lazyOnload"
          crossOrigin="anonymous"
        />
        <Script id="adsense-init" strategy="afterInteractive">
          {`
            if (typeof window !== 'undefined' && !window.adsbygoogle) {
              window.adsbygoogle = [];
            }
          `}
        </Script>
        
        {/* Google tag (gtag.js) */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-X53DYH5BFR"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-X53DYH5BFR');
          `}
        </Script>
        
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "Konverter Online",
              "url": "https://www.konverter-online.com/",
              "description": "Free online developer tools for SVG conversion, JSON formatting, CSS minification, and color palette generation.",
              "sameAs": [
                "https://github.com/coronasco/konverter"
              ]
            })
          }}
        />
      </head>
      <body>
        <a href="#main-content" className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only">Skip to content</a>
        <Header />
        <main id="main-content" className="min-h-screen pt-5 md:pt-6">
          <div className="space-y-5 pb-10">
            <Breadcrumbs />
            <div className="site-container">{children}</div>
          </div>
        </main>
        <Footer />
        <ToastContainer />
        <Analytics />
      </body>
    </html>
  )
}
