import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import JsonLd from './JsonLd'
import { getToolById, getRelatedTools } from '@/lib/tool-catalog'
import { toolContent } from '@/lib/tool-content'
import { SITE_ORIGIN } from '@/lib/metadata'

export function ToolDocumentation({ toolId }: { toolId: string }) {
  const doc = toolContent[toolId]
  const tool = getToolById(toolId)!
  return <section className="tool-docs" aria-labelledby="how-it-works"><div className="section-heading"><h2 id="how-it-works">From input to useful output.</h2><Link className="button button-quiet" href={`/blog/${doc.guide}`}>Read the guide<ArrowUpRight size={15}/></Link></div><div className="docs-grid"><div><h3>How to use it</h3><ol>{doc.steps.map(step => <li key={step}>{step}</li>)}</ol><h3>Formats, privacy and limits</h3><ul>{doc.limits.map(limit => <li key={limit}>{limit}</li>)}</ul></div><div className="example-block"><p>{doc.exampleLabel}</p><pre>{doc.example}</pre></div></div><div className="faq-list">{doc.questions.map(item => <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div><div className="related-links">{getRelatedTools(tool.href, 3).map(related => <Link key={related.id} href={related.href}>{related.shortName}<ArrowUpRight size={14}/></Link>)}</div></section>
}

export default function ToolPage({ toolId, children }: { toolId: string; children: React.ReactNode }) {
  const tool = getToolById(toolId)!
  const doc = toolContent[toolId]
  return <><JsonLd value={{ '@context': 'https://schema.org', '@type': 'WebApplication', name: doc.title, url: `${SITE_ORIGIN}${tool.href}`, description: doc.intro, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any modern browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, browserRequirements: 'Requires JavaScript for interactive tools' }}/><JsonLd value={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Konverter', item: `${SITE_ORIGIN}/` }, { '@type': 'ListItem', position: 2, name: doc.title, item: `${SITE_ORIGIN}${tool.href}` }] }}/><header className="tool-heading"><h1>{doc.title}</h1><p>{doc.intro}</p></header><section aria-label={`${doc.title} workspace`} id="tool-interface">{children}</section><ToolDocumentation toolId={toolId}/></>
}
