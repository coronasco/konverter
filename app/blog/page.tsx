import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getAllPosts } from '@/lib/blog'
import { pageMetadata } from '@/lib/metadata'
export const metadata = pageMetadata('/blog', 'Practical Developer Guides', 'Clear guides for SVG, React, CSS, frontend assets and browser utilities, with examples and real format limitations.')
export default function BlogPage() {
  const posts = getAllPosts()
  return <><header className="tool-heading"><h1>Practical guides. Less guesswork.</h1><p>Understand the formats, keep the important details and put the output to work.</p></header><div className="blog-grid">{posts.map(post => <Link className="blog-link" key={post.id} href={`/blog/${post.id}`}><span>{post.category}</span><h2>{post.title}</h2><p>{post.excerpt}</p><span className="toolbar">{post.readTime}<ArrowUpRight size={14}/></span></Link>)}</div></>
}
