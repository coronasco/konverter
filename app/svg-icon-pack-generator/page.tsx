import { getToolMetadata } from '@/lib/seo-config'
import SvgIconPackGenerator from '@/components/SvgIconPackGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/svg-icon-pack-generator')

const faqs = [
  {
    question: 'What output formats are available?',
    answer: 'You can export React components, Vue components, an SVG sprite sheet, and optional index files for cleaner imports.',
  },
  {
    question: 'How are duplicate names handled?',
    answer: 'The generator normalizes file names and adds numeric suffixes when uploaded icons would otherwise collide.',
  },
  {
    question: 'What does the currentColor option do?',
    answer: 'It rewrites fills and strokes to currentColor where possible so the resulting icon components are easier to theme in a UI.',
  },
]

export default function SvgIconPackGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/svg-icon-pack-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/svg-icon-pack-generator"
        eyebrow="SVG tools"
        title="Turn a folder of SVGs into React components, Vue components, or a sprite"
        description="Upload the set, clean up the names, keep the viewBox, and export something a frontend project can actually use."
        highlights={['Batch upload', 'React / Vue / sprite output', 'Normalized naming']}
        toolNote="Useful when a folder of raw icons needs to become something a frontend project can import without a cleanup sprint."
        useCases={[
          {
            title: 'Shipping a design-system icon set',
            description: 'Convert raw SVG files into component files and index exports that slot into a React or Vue codebase with less cleanup.',
          },
          {
            title: 'Preparing a lightweight sprite workflow',
            description: 'Generate a single sprite file when you want a simpler asset delivery path instead of many individual component files.',
          },
          {
            title: 'Normalizing inconsistent source files',
            description: 'The file-name normalization and currentColor option help tame icon sets that came from several designers or export tools.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Upload your SVG files",
    "description": "Choose the icons and review their previews. Each icon needs a viewBox or numeric width and height."
  },
  {
    "title": "2. Choose names and color behavior",
    "description": "Check the normalized names. Enable currentColor for single-color icons; leave it off when the original colors matter."
  },
  {
    "title": "3. Export and integrate",
    "description": "Choose React, Vue or a sprite, then download the ZIP. Review the generated files and test an icon in your application."
  }
]}
        faqs={faqs}
      >
        <SvgIconPackGenerator />
      </ToolPageLayout>
    </>
  )
}
