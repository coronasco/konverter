import { toolCatalog } from '@/lib/tool-catalog'
import { getAllPosts } from '@/lib/blog'
import { SITE_ORIGIN } from '@/lib/metadata'
export const dynamic = 'force-static'
export function GET() {
  return new Response(`# Konverter\n\n> Browser tools for SVG, assets, code and everyday work. No account is required.\n\n## Tools\n${toolCatalog.map(t => `- [${t.name}](${SITE_ORIGIN}${t.href}): ${t.description}`).join('\n')}\n\n## Guides\n${getAllPosts().map(p => `- [${p.title}](${SITE_ORIGIN}/blog/${p.id})`).join('\n')}\n\n## Data handling\nMost conversions run locally. URL shortening sends the destination to TinyURL through the Konverter server. Loading a public image URL contacts its host. Optional analytics and ads follow the visitor's privacy choice.\n\n- [Privacy](${SITE_ORIGIN}/privacy)\n- [Support](${SITE_ORIGIN}/support)\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
