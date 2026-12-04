import Link from 'next/link'
import { ArrowUpRight, Binary, Clock3, Code2, FileJson, ImageIcon, Link2, LockKeyhole, Palette, QrCode, Scissors, SwatchBook } from 'lucide-react'
import type { ToolDefinition } from '@/lib/tool-catalog'

const icons = { 'svg-converter': Code2, 'favicon-generator': ImageIcon, 'svg-icon-pack-generator': Code2, 'json-formatter': FileJson, 'css-minifier': Scissors, 'design-token-generator': SwatchBook, 'color-generator': Palette, 'base64-converter': Binary, 'password-generator': LockKeyhole, 'qr-generator': QrCode, 'url-shortener': Link2, 'time-tracker': Clock3, 'image-converter': ImageIcon, 'url-encoder-decoder': Link2, 'svg-to-png': ImageIcon }
export default function ToolCard({ tool }: { tool: ToolDefinition }) {
  const Icon = icons[tool.id as keyof typeof icons] ?? Code2
  return <Link href={tool.href} className="group flex h-full items-start gap-4 rounded-xl border border-border bg-white p-5 transition-colors hover:border-primary/60 hover:bg-accent/30">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
    <div className="min-w-0 flex-1"><h3 className="text-base font-semibold leading-6">{tool.shortName}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{tool.summary}</p></div>
    <ArrowUpRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
  </Link>
}
