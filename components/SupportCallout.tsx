import { Coffee } from 'lucide-react'
import CoffeeButton from '@/components/CoffeeButton'

interface SupportCalloutProps { title?: string; description?: string }
export default function SupportCallout({ title = 'Useful tools. Kept free with your support.', description = 'If Konverter saved you time, a coffee helps me keep it running.' }: SupportCalloutProps) {
  return <section aria-label="Support Konverter" className="flex flex-col gap-6 rounded-2xl border border-amber-300/30 bg-[#211f17] p-6 sm:flex-row sm:items-center md:p-7">
    <Coffee aria-hidden="true" className="hidden h-10 w-10 shrink-0 text-[#ffdd57] sm:block" />
    <div className="min-w-0 flex-1 sm:border-l sm:border-amber-300/25 sm:pl-6"><h2 className="text-xl font-bold tracking-tight text-[#fff5db] md:text-2xl">{title}</h2><p className="mt-2 text-sm leading-6 text-[#c8c0ab]">{description}</p></div>
    <CoffeeButton className="self-start sm:self-center" />
  </section>
}
