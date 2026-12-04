import { MetadataRoute } from 'next'
import { toolCatalog } from '@/lib/tool-catalog'
import { getAllPosts } from '@/lib/blog'
import { SITE_ORIGIN } from '@/lib/metadata'
export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [...toolCatalog.map(t => t.href), '/svg-tools', '/frontend-tools', '/blog', '/support', '/privacy']
  return [...routes.map(path => ({ url: `${SITE_ORIGIN}${path}` })), ...getAllPosts().map(post => ({ url: `${SITE_ORIGIN}/blog/${post.id}`, lastModified: post.modified || post.date }))]
}
