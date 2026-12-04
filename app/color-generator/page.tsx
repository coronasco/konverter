import { getToolMetadata } from '@/lib/seo-config'
import ColorGenerator from '@/components/ColorGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/color-generator')

const faqs = [
  {
    question: 'What kinds of images work best?',
    answer: 'Screenshots, mockups, illustrations, and product shots work well. The tool samples the image and groups similar colors into a more usable palette.',
  },
  {
    question: 'What do I get back?',
    answer: 'You get a palette preview and a copy-ready block of CSS variables that you can drop into a stylesheet or design system starting point.',
  },
  {
    question: 'Why can a remote image fail to load?',
    answer: 'The image host must allow cross-origin access. If a public image URL cannot be read, save the image to your device and upload the local file instead.',
  },
]

export default function ColorGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/color-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/color-generator"
        eyebrow="Frontend tools"
        title="Pull a color palette out of an image and get usable CSS"
        description="Drop in a screenshot, mockup, or piece of artwork and copy the palette as variables."
        highlights={['Upload or URL input', 'Palette preview', 'CSS variable export']}
        toolNote="A quick way to turn a reference image into a palette you can actually use in CSS or tokens."
        useCases={[
          {
            title: 'Building a quick style direction',
            description: 'Grab a palette from a product screenshot or mockup and turn it into a starting point for frontend variables.',
          },
          {
            title: 'Matching an existing asset',
            description: 'Extract the dominant colors from a logo or illustration before moving into SVG editing, token setup, or UI refinement.',
          },
          {
            title: 'Creating handoff snippets',
            description: 'Copy the generated CSS variables directly into a stylesheet, design token file, or notes for the next step of a project.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Choose your image",
    "description": "Upload an image or enter a public image URL. A remote host must allow cross-origin access for palette extraction to work."
  },
  {
    "title": "2. Review the palette",
    "description": "The tool groups similar pixel colors and shows the most frequent colors. It is an approximation, not a replacement for official brand values."
  },
  {
    "title": "3. Copy CSS variables",
    "description": "Copy the palette into your stylesheet. Check text contrast and your final design before choosing which colors to use."
  }
]}
        faqs={faqs}
      >
        <ColorGenerator />
      </ToolPageLayout>
    </>
  )
}
