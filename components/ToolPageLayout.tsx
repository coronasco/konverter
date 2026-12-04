import Link from 'next/link'
import SupportCallout from '@/components/SupportCallout'
import ToolCard from '@/components/ToolCard'
import StructuredData from '@/components/StructuredData'
import { getRelatedTools, getToolByHref } from '@/lib/tool-catalog'
interface ContentBlock { title: string; description: string }
interface FaqItem { question: string; answer: string }
interface ToolPageLayoutProps {
  toolPath: string; eyebrow?: string; title: string; description: string
  highlights: string[]; useCases: ContentBlock[]; helpfulPoints: ContentBlock[]
  faqs?: FaqItem[]; toolNote?: string; children: React.ReactNode
}
export default function ToolPageLayout({ toolPath, title, description, highlights, useCases, helpfulPoints, faqs = [], toolNote, children }: ToolPageLayoutProps) {
  const tool = getToolByHref(toolPath)
  return <div className="space-y-12 md:space-y-16">
    <StructuredData path={toolPath} />
    <section aria-labelledby="tool-title" className="space-y-6">
      <div className="tool-heading"><div><h1 id="tool-title" className="page-title">{tool?.name ?? title}</h1><p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground md:text-lg">{description}</p></div><p className="shrink-0 text-sm text-muted-foreground">Free · No sign-up</p></div>
      <div id="tool-interface" className="scroll-mt-24 min-w-0">{children}</div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">{highlights.map(item => <span key={item}>{item}</span>)}</div>
      {toolNote && <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{toolNote}</p>}
    </section>
    <SupportCallout />
    <section className="border-t border-border pt-10" aria-labelledby="how-it-helps">
      <h2 id="how-it-helps" className="section-title">{title}</h2>
      <div className="mt-6 grid gap-8 md:grid-cols-3">{useCases.map(item => <div key={item.title}><h3 className="font-semibold">{item.title}</h3><p className="mt-2 text-sm leading-7 text-muted-foreground">{item.description}</p></div>)}</div>
      <div className="mt-8 grid gap-6 border-t border-border pt-8 md:grid-cols-3">{helpfulPoints.map(item => <div key={item.title}><h3 className="text-sm font-semibold">{item.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p></div>)}</div>
    </section>
    {faqs.length > 0 && <section id="faq" aria-labelledby="faq-title" className="max-w-5xl"><h2 id="faq-title" className="section-title">Frequently asked questions</h2><div className="faq-list mt-6 space-y-3">{faqs.map(faq => <details key={faq.question} className="group"><summary className="cursor-pointer text-base font-semibold leading-6">{faq.question}</summary><p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">{faq.answer}</p></details>)}</div></section>}
    <section aria-labelledby="related-tools"><div className="mb-6 flex items-end justify-between gap-4"><h2 id="related-tools" className="section-title">Useful next steps</h2><Link href="/tools" className="shrink-0 text-sm font-medium text-primary">All tools →</Link></div><div className="grid gap-3 md:grid-cols-2">{getRelatedTools(toolPath, 4).map(related => <ToolCard key={related.id} tool={related} />)}</div></section>
  </div>
}
