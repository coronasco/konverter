import type { MetadataRoute } from 'next'
import { getAllPosts } from '@/lib/blog'
import { toolCatalog } from '@/lib/tool-catalog'
import { SITE_URL } from '@/lib/seo-config'

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = new Set([
    '/', '/tools', '/svg-tools', '/frontend-tools', '/blog', '/support', '/privacy',
    ...toolCatalog.filter((tool) => tool.status !== 'coming-soon').map((tool) => tool.href),
  ])

  // Omit lastModified when the content's actual edit date is not recorded.
  // A deployment or sitemap request is not evidence that every page changed.
  return [
    ...Array.from(paths, (path) => ({ url: `${SITE_URL}${path}` })),
    ...getAllPosts().map((post) => ({
      url: `${SITE_URL}/blog/${post.id}`,
      lastModified: post.updated ?? post.date,
    })),
  ]
}
