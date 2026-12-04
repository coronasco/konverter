import ToolDirectory from '@/components/ToolDirectory'
import { createPageMetadata } from '@/lib/seo-config'
export const metadata = createPageMetadata({ path: '/tools', title: 'Free Online Tools for SVG, Images & Code | Konverter', description: 'Find free SVG converters, image tools, JSON formatting, Base64 encoding and practical browser utilities. Search by task. No account needed.' })
export default function ToolsPage() {
  return <div className="space-y-8"><div><h1 className="page-title">Find the tool for the job.</h1><p className="mt-3 text-lg leading-7 text-muted-foreground">Convert a file, clean up your code, or make something useful. Start here.</p></div><ToolDirectory /></div>
}
