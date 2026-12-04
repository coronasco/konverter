import Link from 'next/link'
import SvgConverter from '@/components/SvgConverter'
import ToolDirectory from '@/components/ToolDirectory'
import SupportCallout from '@/components/SupportCallout'
import FAQSchema, { svgConverterFAQs } from '@/components/FAQSchema'
import StructuredData from '@/components/StructuredData'
import { getToolMetadata } from '@/lib/seo-config'
export const metadata = getToolMetadata('/')
export default function Home() {
  return <div className="space-y-10 md:space-y-12">
    <StructuredData path="/" /><FAQSchema faqs={svgConverterFAQs} />
    <section id="svg-workbench" aria-labelledby="svg-title" className="space-y-6">
      <div className="tool-heading"><div><h1 id="svg-title" className="page-title">SVG <span className="text-primary">Converter</span></h1><p className="mt-2 text-base leading-7 text-muted-foreground md:text-lg">Convert SVG to CSS, Base64 or React. Paste your code to get started.</p></div><p className="shrink-0 text-sm text-muted-foreground">Free · No sign-up</p></div>
      <SvgConverter />
    </section>
    <section id="all-tools" aria-labelledby="tools-title" className="border-t border-border pt-8"><ToolDirectory heading="More tools, fewer steps." description="Find a converter, formatter, or generator for your next task." /></section>
    <SupportCallout />
    <section aria-labelledby="svg-guide">
      <h2 id="svg-guide" className="section-title">How to convert an SVG</h2>
      <ol className="mt-7 grid gap-4 md:grid-cols-3">{[
        ['Paste or upload', 'Add SVG markup or choose an .svg file. Try the example to explore the converter first.'],
        ['Choose your format', 'Use CSS for a background image, Base64 for a data URI, or React for a JSX component. Enable optimization if you want to reduce the markup.'],
        ['Copy or download', 'Check the preview, copy the output, or open export options for an image. Conversion runs in your browser.'],
      ].map(([title, copy], index) => <li key={title} className="flex items-start gap-5 rounded-2xl border border-border bg-card p-5"><span className="border-r border-border pr-5 text-3xl font-bold tracking-tight text-primary">0{index + 1}</span><div><h3 className="text-base font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{copy}</p></div></li>)}</ol>
      <p className="mt-6 text-sm"><Link href="/blog/svg-to-react-converter-guide" className="text-primary underline underline-offset-4">Read the SVG to React guide</Link></p>
    </section>
    <section className="grid gap-7 lg:grid-cols-[0.8fr_1.2fr]" aria-labelledby="faq-title"><div><h2 id="faq-title" className="section-title">SVG converter questions</h2><p className="mt-3 text-muted-foreground">A few answers before you start.</p></div><div className="faq-list space-y-3">{svgConverterFAQs.map(faq => <details key={faq.question}><summary>{faq.question}</summary><p className="mt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</p></details>)}</div></section>
  </div>
}
