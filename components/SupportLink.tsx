'use client'
import { ArrowUpRight } from 'lucide-react'
import { trackEvent } from '@/lib/analytics'
export default function SupportLink() {
  return <a className="button" href="https://coff.ee/danielzahav" target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('support_click', { action: 'support' })}>Support Konverter<ArrowUpRight size={16}/></a>
}
