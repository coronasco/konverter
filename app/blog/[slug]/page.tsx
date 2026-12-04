import Link from 'next/link'
import { notFound } from 'next/navigation'
import { remark } from 'remark'
import html from 'remark-html'
import { getAllPosts, getPostById } from '@/lib/blog'
import { pageMetadata, SITE_ORIGIN } from '@/lib/metadata'
import JsonLd from '@/components/JsonLd'
import { toolContent } from '@/lib/tool-content'
import { getToolById } from '@/lib/tool-catalog'
interface Props { params: Promise<{ slug: string }> }
export async function generateStaticParams() { return getAllPosts().map(post => ({ slug: post.id })) }
export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const post = getPostById(slug)
  if (!post) return { title: 'Guide not found | Konverter', robots: { index: false } }
  return { ...pageMetadata(`/blog/${post.id}`, post.title, post.excerpt, 'article'), authors: [{ name: 'Daniel Zaharia' }] }
}
export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const post = getPostById(slug)
  if (!post) notFound()
  // The page supplies the sole H1. Preserve the article's other heading hierarchy.
  const body = post.content.replace(/^# (.+)$/gm, '## $1')
  const content = String(await remark().use(html).process(body))
  const matched = Object.entries(toolContent).find(([, doc]) => doc.guide === slug)
  const tool = getToolById(matched?.[0] || 'svg-converter')!
  const related = getAllPosts().filter(p => p.id !== slug && p.category === post.category).slice(0, 3)
  const date = (value: string) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return <><header className="article-header"><h1>{post.title}</h1><p>{post.excerpt}</p><div className="article-meta"><span>Daniel Zaharia</span><time dateTime={post.date}>Published {date(post.date)}</time>{post.modified && <time dateTime={post.modified}>Updated {date(post.modified)}</time>}<span>{post.readTime}</span></div></header><div className="toolbar" style={{marginBottom:28}}><Link className="button button-primary" href={tool.href}>Open {tool.shortName}</Link><Link className="button button-quiet" href="/blog">All guides</Link></div><article className="prose" dangerouslySetInnerHTML={{__html:content}}/>{related.length > 0 && <section className="content-section"><div className="section-heading"><h2>Keep going.</h2></div><div className="guide-list">{related.map(p => <Link className="guide-row" key={p.id} href={`/blog/${p.id}`}><strong>{p.title}</strong><span>{p.readTime}</span></Link>)}</div></section>}<JsonLd value={{'@context':'https://schema.org','@type':'Article',headline:post.title,description:post.excerpt,datePublished:post.date,...(post.modified ? {dateModified:post.modified}:{}),author:{'@type':'Person',name:'Daniel Zaharia'},mainEntityOfPage:`${SITE_ORIGIN}/blog/${post.id}`,image:`${SITE_ORIGIN}/opengraph-image`}}/><JsonLd value={{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Konverter',item:`${SITE_ORIGIN}/`},{'@type':'ListItem',position:2,name:'Guides',item:`${SITE_ORIGIN}/blog`},{'@type':'ListItem',position:3,name:post.title,item:`${SITE_ORIGIN}/blog/${post.id}`}]}}/></>
}
