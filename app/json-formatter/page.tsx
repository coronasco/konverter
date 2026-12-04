import { getToolMetadata } from '@/lib/seo-config'
import JsonFormatter from '@/components/JsonFormatter'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/json-formatter')

const faqs = [
  {
    question: 'What can I do with the formatter?',
    answer: 'You can beautify JSON, minify it, check whether it is valid, and convert the parsed structure into YAML.',
  },
  {
    question: 'Does it send my JSON anywhere?',
    answer: 'JSON processing runs locally in the browser and does not upload the input to a formatting server. The website uses analytics and advertising as described in the privacy policy.',
  },
  {
    question: 'Does validation detect duplicate keys or check a JSON Schema?',
    answer: 'No. Validation checks JSON syntax using the browser parser. Duplicate keys keep their last value, and large numbers may lose precision. Use a schema validator or lossless parser when those checks matter.',
  },
]

export default function JsonFormatterPage() {
  const breadcrumbs = generateBreadcrumbs('/json-formatter')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/json-formatter"
        eyebrow="Frontend tools"
        title="Format, validate, minify, or convert JSON in one place"
        description="Paste a payload, make it readable, check it, or turn it into YAML."
        highlights={['Beautify and minify', 'Validation feedback', 'YAML conversion']}
        toolNote="Paste a payload, clean it up, validate it, and copy the result without opening a heavier editor."
        useCases={[
          {
            title: 'Debugging API payloads',
            description: 'Paste in a response body, check whether the structure is valid, and make it readable before continuing with implementation or troubleshooting.',
          },
          {
            title: 'Preparing docs or configs',
            description: 'Format a payload cleanly, then convert it into YAML when you need a config-friendly version for a project or deployment file.',
          },
          {
            title: 'Reducing noise in production output',
            description: 'Switch to minified JSON when you need compact output for transport, test fixtures, or embedding in other files.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Paste valid JSON",
    "description": "Use double-quoted keys and strings. Remove comments and trailing commas before formatting."
  },
  {
    "title": "2. Choose the output",
    "description": "Beautify adds two-space indentation; Minify removes formatting; Convert to YAML keeps string values quoted."
  },
  {
    "title": "3. Review and copy",
    "description": "Check the output before copying it. Standard JavaScript parsing can round very large numbers and keeps the last value of a duplicate key."
  }
]}
        faqs={faqs}
      >
        <JsonFormatter />
      </ToolPageLayout>
    </>
  )
}
