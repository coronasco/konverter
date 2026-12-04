import Link from 'next/link'
import { getToolsByCategory } from '@/lib/tool-catalog'

const svgTools = getToolsByCategory('svg')
const frontendTools = getToolsByCategory('frontend')

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-border bg-white">
      <div className="site-container py-12">
        <div className="grid gap-10 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_0.9fr]">
          <div className="max-w-md space-y-4">
            <p className="font-display text-2xl font-semibold tracking-tight text-foreground">Konverter</p>
            <p className="text-sm leading-7 text-muted-foreground">
              Simple tools for your next small task. Convert files, format code, and get back to work.
            </p>
            <a
              href="https://coff.ee/danielzahav"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-sm font-medium text-foreground underline decoration-[var(--brand-accent)]/60 underline-offset-4"
            >
              Support Konverter
            </a>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-semibold text-foreground">SVG & images</p>
            <div className="space-y-3 text-sm">
              {svgTools.map((tool) => (
                <Link key={tool.id} href={tool.href} className="block text-foreground/85 hover:text-foreground">
                  {tool.shortName}
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-semibold text-foreground">Code & utilities</p>
            <div className="space-y-3 text-sm">
              {frontendTools.map((tool) => (
                <Link key={tool.id} href={tool.href} className="block text-foreground/85 hover:text-foreground">
                  {tool.shortName}
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-semibold text-foreground">Konverter</p>
            <div className="space-y-3 text-sm">
              <Link href="/blog" className="block text-foreground/85 hover:text-foreground">
                Guides
              </Link>
              <Link href="/support" className="block text-foreground/85 hover:text-foreground">
                Support
              </Link>
              <Link href="/privacy" className="block text-foreground/85 hover:text-foreground">
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-border/70 pt-6 text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Konverter Online. Built by Daniel Zaharia.</p>
        </div>
      </div>
    </footer>
  )
}
