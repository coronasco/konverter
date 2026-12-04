import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ArrowUpRight, Binary, Clock3, Code2, FileJson, ImageIcon, Link2, LockKeyhole, Palette, QrCode, Scissors, SwatchBook } from 'lucide-react'
import type { ToolDefinition } from '@/lib/tool-catalog'

const icons = { 'svg-converter': Code2, 'favicon-generator': ImageIcon, 'svg-icon-pack-generator': Code2, 'json-formatter': FileJson, 'css-minifier': Scissors, 'design-token-generator': SwatchBook, 'color-generator': Palette, 'base64-converter': Binary, 'password-generator': LockKeyhole, 'qr-generator': QrCode, 'url-shortener': Link2, 'time-tracker': Clock3, 'image-converter': ImageIcon, 'url-encoder-decoder': Link2, 'svg-to-png': ImageIcon }
const accents: Record<string, string> = { 'image-converter': '#53d9f3', 'url-encoder-decoder': '#b29aff', 'json-formatter': '#ffc266', 'svg-converter': '#62edc1', 'css-minifier': '#ff978e', 'time-tracker': '#75baff', 'password-generator': '#a7dc81', 'color-generator': '#ef9bc8', 'design-token-generator': '#e9b484', 'favicon-generator': '#7dc9f4', 'svg-icon-pack-generator': '#a9a0ff', 'base64-converter': '#71dcd3', 'qr-generator': '#bad889', 'url-shortener': '#d7acf5' }
export default function ToolCard({ tool }: { tool: ToolDefinition }) {
  const Icon = icons[tool.id as keyof typeof icons] ?? Code2
  const accent = accents[tool.id] ?? '#62edc1'
  return <Link href={tool.href} style={{ '--tool-accent': accent } as CSSProperties} className="catalog-card group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
    <span style={{ backgroundColor: accent }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#101920]"><Icon className="h-[22px] w-[22px]" aria-hidden="true" /></span>
    <div className="min-w-0 flex-1"><h3 className="text-base font-bold leading-6 tracking-tight">{tool.shortName}</h3><p className="mt-1.5 text-sm leading-6 text-muted-foreground">{tool.summary}</p></div>
    <ArrowUpRight aria-hidden="true" className="mt-2 h-4 w-4 shrink-0 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
  </Link>
}
