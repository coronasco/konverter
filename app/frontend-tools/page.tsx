import ToolCard from '@/components/ToolCard'
import { getToolsByCategory } from '@/lib/tool-catalog'
import { createPageMetadata } from '@/lib/seo-config'

export const metadata = createPageMetadata({
  path: '/frontend-tools',
  title: 'Free Online Developer Tools — JSON, CSS & More | Konverter',
  description: 'Format JSON, minify CSS, encode Base64, generate QR codes and create design tokens. Find a simple online tool for your next task.',
})
export default function ToolsCategoryPage() {
  return <div className="space-y-8">
    <div><h1 className="page-title">Code & utility tools</h1><p className="mt-3 max-w-3xl text-lg leading-7 text-muted-foreground">Format JSON, minify CSS, encode data and handle everyday tasks in your browser.</p></div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{getToolsByCategory('frontend').map(tool => <ToolCard key={tool.id} tool={tool} />)}</div>
  </div>
}
