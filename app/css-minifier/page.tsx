import { getToolMetadata } from '@/lib/seo-config'
import CssMinifier from '@/components/CssMinifier'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/css-minifier')

const faqs = [
  {
    question: 'What does this minifier remove?',
    answer: 'It reduces safe whitespace and removes eligible comments. It preserves license comments, quoted values, CSS math and token boundaries where removing characters could change behavior.',
  },
  {
    question: 'Does it add vendor prefixes or remove unused CSS?',
    answer: 'No. This tool performs conservative minification. Use your project build tools for prefixing, unused-selector removal, bundling or stylesheet validation.',
  },
  {
    question: 'Can I keep the minified file?',
    answer: 'Yes. The tool keeps copy and download actions in place so you can grab the result as text or as a ready-to-save CSS file.',
  },
]

export default function CssMinifierPage() {
  const breadcrumbs = generateBreadcrumbs('/css-minifier')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/css-minifier"
        eyebrow="Frontend tools"
        title="Trim CSS output before it goes into production"
        description="Use the minifier when you need lighter stylesheets, quick size checks, and a straightforward way to copy or download the result."
        highlights={['Copy and download', 'Before and after preview', 'Conservative minification']}
        toolNote="Good for the last quick pass before a stylesheet goes into production, a snippet gets shared, or a file gets handed off."
        useCases={[
          {
            title: 'Prepping a stylesheet for deployment',
            description: 'Paste a block of CSS, compress it, and download a smaller version without opening another local tool or build step.',
          },
          {
            title: 'Comparing output quickly',
            description: 'The side-by-side preview makes it easier to inspect how much noise was removed before you move the code back into a project.',
          },
          {
            title: 'Reducing a standalone CSS snippet',
            description: 'Minify a small stylesheet or embedded CSS block outside a project build, then test the output where it will be used.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Paste your stylesheet",
    "description": "Use plain CSS, not a Sass or Less source file. Keep the original file for future editing."
  },
  {
    "title": "2. Minify and compare",
    "description": "The tool reduces safe whitespace and comments, preserving license comments and syntax-sensitive token boundaries."
  },
  {
    "title": "3. Test the result",
    "description": "Copy or download the CSS and check it in your page. This is not a full CSS validator, autoprefixer or build pipeline."
  }
]}
        faqs={faqs}
      >
        <CssMinifier />
      </ToolPageLayout>
    </>
  )
}
