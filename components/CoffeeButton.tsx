import { Coffee, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function CoffeeButton({ className }: { className?: string }) {
  return (
    <a
      href="https://coff.ee/danielzahav"
      target="_blank"
      rel="noopener noreferrer"
      className={cn('inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-[#ffdd57] px-4 py-2.5 text-sm md:px-5 md:text-[15px] font-bold text-[#30250c] shadow-[0_1px_0_#fff3_inset] transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-[#ffe576] hover:shadow-[0_4px_20px_#ffdd571c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-600 active:translate-y-0 active:shadow-none', className)}
    >
      <Coffee className="h-4 w-4" aria-hidden="true" />
      Buy me a coffee
      <ArrowUpRight className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
    </a>
  )
}
