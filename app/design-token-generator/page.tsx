import { getToolMetadata } from '@/lib/seo-config'
import DesignTokenGenerator from '@/components/DesignTokenGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/design-token-generator')

const faqs = [
  {
    question: 'What token outputs are included?',
    answer: 'The generator produces CSS variables, a Tailwind theme extension snippet, and a JSON token object from the same input set.',
  },
  {
    question: 'Can it generate dark mode tokens?',
    answer: 'Yes. There is an option to add a second semantic color layer for dark mode so you can preview and export both themes.',
  },
  {
    question: 'What inputs does it use?',
    answer: 'You set the base brand, accent, surface, and text colors, then tune spacing, radius, typography, and shadow strength.',
  },
]

export default function DesignTokenGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/design-token-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/design-token-generator"
        eyebrow="Frontend tools"
        title="Build a token file from a few base style choices"
        description="Set your colors, spacing, radius, and type scale, then export CSS variables, JSON, and Tailwind-ready output."
        highlights={['CSS variables', 'Tailwind config', 'JSON tokens + dark mode']}
        toolNote="Start with a few solid styling decisions and get token files you can wire into a real frontend codebase."
        useCases={[
          {
            title: 'Starting a design system',
            description: 'Create a semantic token layer from a few core decisions before the codebase grows and naming becomes harder to untangle.',
          },
          {
            title: 'Converting a style direction into code',
            description: 'Take a palette and a spacing rhythm, then export files a frontend project can consume immediately.',
          },
          {
            title: 'Testing light and dark semantics',
            description: 'Use the built-in dark-mode option to preview how a single token structure can support both themes.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Set the base styles",
    "description": "Choose brand, accent, surface and text colors, then adjust spacing, radius, typography and shadows."
  },
  {
    "title": "2. Review both themes",
    "description": "Enable dark mode if needed and check the preview. Generated color combinations still need a contrast review in your actual interface."
  },
  {
    "title": "3. Export for your project",
    "description": "Copy CSS variables, JSON or the Tailwind theme snippet. Adapt names and configuration to your project and Tailwind version."
  }
]}
        faqs={faqs}
      >
        <DesignTokenGenerator />
      </ToolPageLayout>
    </>
  )
}
