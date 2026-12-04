import Link from 'next/link'
import SvgConverter from '@/components/SvgConverter'
import ToolDirectory from '@/components/ToolDirectory'
import FAQSchema, { svgConverterFAQs } from '@/components/FAQSchema'
import StructuredData from '@/components/StructuredData'
import { getToolMetadata } from '@/lib/seo-config'
export const metadata = getToolMetadata('/')
export default function Home() {
  return <div className="space-y-12 md:space-y-16">
    <StructuredData path="/" /><FAQSchema faqs={svgConverterFAQs} />
    <section id="svg-workbench" aria-labelledby="svg-title" className="space-y-7">
      <div className="tool-heading"><div><h1 id="svg-title" className="page-title">SVG Converter</h1><p className="mt-3 text-base leading-7 text-muted-foreground md:text-lg">Convert SVG to CSS, Base64 or React. Paste your code to get started.</p></div><p className="shrink-0 text-sm text-muted-foreground">Free · No sign-up</p></div>
      <SvgConverter />
    </section>
    <section id="all-tools" aria-labelledby="tools-title" className="space-y-6"><h2 id="tools-title" className="section-title">More tools, fewer steps.</h2><ToolDirectory /></section>
    <section className="border-t border-border pt-10" aria-labelledby="svg-guide">
      <h2 id="svg-guide" className="section-title">How to convert an SVG</h2>
      <ol className="mt-7 grid gap-8 md:grid-cols-3">{[
        ['Paste or upload', 'Add SVG markup or choose an .svg file. Try the example to explore the converter first.'],
        ['Choose your format', 'Use CSS for a background image, Base64 for a data URI, or React for a JSX component. Enable optimization if you want to reduce the markup.'],
        ['Copy or download', 'Check the preview, copy the output, or open export options for an image. Conversion runs in your browser.'],
      ].map(([title, copy], index) => <li key={title}><span className="text-sm font-semibold text-primary">0{index + 1}</span><h3 className="mt-2 text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-7 text-muted-foreground">{copy}</p></li>)}</ol>
      <p className="mt-6 text-sm"><Link href="/blog/svg-to-react-converter-guide" className="text-primary underline underline-offset-4">Read the SVG to React guide</Link></p>
    </section>
    <section className="max-w-4xl" aria-labelledby="faq-title"><h2 id="faq-title" className="section-title">SVG converter questions</h2><div className="mt-6 divide-y divide-border border-y border-border">{svgConverterFAQs.map(faq => <details key={faq.question} className="py-5"><summary className="cursor-pointer font-semibold leading-6">{faq.question}</summary><p className="mt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</p></details>)}</div></section>
  </div>
}
