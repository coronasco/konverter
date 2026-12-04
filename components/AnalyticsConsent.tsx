'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Analytics } from '@vercel/analytics/react'
import { ANALYTICS_ID, ADSENSE_ID, CONSENT_KEY, isProductionHost, readConsent, safePageLocation, type Consent } from '@/lib/analytics'

export default function AnalyticsConsent() {
  const [consent, setConsent] = useState<Consent | null>(null)
  const [open, setOpen] = useState(false)
  const [storageError, setStorageError] = useState('')
  const pathname = usePathname()
  const lastView = useRef('')
  useEffect(() => {
    const stored = readConsent()
    setConsent(stored)
    setOpen(!stored && isProductionHost())
    const show = () => setOpen(true)
    window.addEventListener('konverter:privacy', show)
    return () => window.removeEventListener('konverter:privacy', show)
  }, [])
  useEffect(() => {
    if (!isProductionHost() || !consent) return
    if (consent.analytics) {
      if (!window.gtag) {
        window.dataLayer = window.dataLayer || []
        // Google tag's queue contract uses an Arguments object, not a custom event object.
        // eslint-disable-next-line prefer-rest-params
        window.gtag = function () { window.dataLayer!.push(arguments) }
        window.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
        window.gtag('js', new Date())
        let safeReferrer = ''
        try { safeReferrer = document.referrer ? new URL(document.referrer).origin : '' } catch { /* Invalid referrers are omitted. */ }
        window.gtag('config', ANALYTICS_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, page_location: safePageLocation(pathname), page_referrer: safeReferrer })
        const script = document.createElement('script'); script.src = `https://www.googletagmanager.com/gtag/js?id=${ANALYTICS_ID}`; script.async = true; script.id = 'konverter-ga'; document.head.appendChild(script)
      }
      window.gtag('consent', 'update', { analytics_storage: 'granted' })
      window.gtag('set', { page_location: safePageLocation(pathname) })
      if (lastView.current !== pathname) {
        window.gtag('event', 'page_view', { page_location: safePageLocation(pathname), page_title: document.title })
        lastView.current = pathname
      }
    } else {
      window.gtag?.('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
      lastView.current = ''
    }
    if (consent.ads && !document.getElementById('konverter-ads')) {
      const script = document.createElement('script'); script.id = 'konverter-ads'; script.async = true; script.crossOrigin = 'anonymous'; script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_ID}`; document.head.appendChild(script)
    }
  }, [consent, pathname])
  function choose(next: Consent) {
    const withdrawing = consent?.analytics && !next.analytics || consent?.ads && !next.ads
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify(next)) } catch {
      window.gtag?.('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
      setConsent({ analytics: false, ads: false }); setStorageError('Your browser could not save this choice. Optional tracking stays off. Enable browser storage to save a preference.'); setOpen(true)
      return
    }
    setStorageError('')
    setConsent(next); setOpen(false)
    if (withdrawing) window.location.reload()
  }
  return <>{isProductionHost() && consent?.analytics && <Analytics mode="production" beforeSend={event => { const url = new URL(event.url); url.search = ''; url.hash = ''; return { ...event, url: url.toString() } }}/>} {open && <section className="consent-panel" aria-labelledby="privacy-heading" role="region"><div><h2 id="privacy-heading">Your privacy choices</h2><p>Tools work without tracking. Allow usage measurement, or choose optional ads and analytics. Uploaded files and tool inputs are never included in events.</p>{storageError && <p role="alert">{storageError}</p>}<a href="/privacy">Read the privacy policy</a></div><div className="toolbar"><button className="button" onClick={() => choose({ analytics: false, ads: false })}>Essential only</button><button className="button" onClick={() => choose({ analytics: true, ads: false })}>Allow analytics</button><button className="button button-primary" onClick={() => choose({ analytics: true, ads: true })}>Allow analytics & ads</button></div></section>}</>
}
