import ToolCard from '@/components/ToolCard'
import { getToolsByCategory } from '@/lib/tool-catalog'
import { createPageMetadata } from '@/lib/seo-config'

export const metadata = createPageMetadata({
  path: '/svg-tools',
  title: 'Free SVG Tools — Converter, Icons & Favicons | Konverter',
  description: 'Convert SVG to React JSX or CSS, generate favicon packs, and turn SVG icons into components or sprites. Free browser tools with no sign-up.',
})
export default function ToolsCategoryPage() {
  return <div className="space-y-8">
    <div><h1 className="page-title">SVG & image tools</h1><p className="mt-3 max-w-3xl text-lg leading-7 text-muted-foreground">Convert SVG to code, resize an image, or create a complete icon pack. Choose the output you need.</p></div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{getToolsByCategory('svg').map(tool => <ToolCard key={tool.id} tool={tool} />)}</div>
  </div>
}
