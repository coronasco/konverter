import { getToolMetadata } from '@/lib/seo-config'
import Base64Converter from '@/components/Base64Converter'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/base64-converter')

const faqs = [
  {
    question: 'Can I encode files as well as text?',
    answer: 'Yes. You can type plain text or upload a file and the converter will read it into a Base64 output that you can copy or download.',
  },
  {
    question: 'What is this useful for in frontend work?',
    answer: 'Base64 is handy for data URIs, debugging encoded values, quick payload checks, and inspecting how small assets or strings are represented.',
  },
  {
    question: 'Can I decode Base64 back into plain text?',
    answer: 'Yes, if the encoded bytes represent UTF-8 text. Binary images and documents cannot be restored by this text decoder.',
  },
]

export default function Base64ConverterPage() {
  const breadcrumbs = generateBreadcrumbs('/base64-converter')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/base64-converter"
        eyebrow="Frontend tools"
        title="Encode or decode Base64 and copy the result"
        description="Useful for text, files, data URIs, and quick inspection."
        highlights={['Text and file input', 'Download actions', 'Two-way conversion']}
        toolNote="Useful when you need a fast Base64 check, a data URI helper, or a simple way to inspect encoded text."
        useCases={[
          {
            title: 'Working with data URIs',
            description: 'Encode small assets or snippets quickly when you need a Base64 representation during prototyping or debugging.',
          },
          {
            title: 'Inspecting encoded content',
            description: 'Decode a Base64 string back into plain text when you need to see what an external tool, API, or config value actually contains.',
          },
          {
            title: 'Quick file conversion',
            description: 'Upload a file, generate the Base64 output, and copy or download the text for the next step in your workflow.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Choose text or a file",
    "description": "Paste text or select a local file in the encode tab. Text, including emoji, is encoded as UTF-8."
  },
  {
    "title": "2. Encode or decode",
    "description": "Encode creates Base64 text. Decode reads a Base64 string or data URL as UTF-8 text; it does not recreate a binary image or document."
  },
  {
    "title": "3. Copy or download",
    "description": "Save the output as text. Base64 is reversible encoding, not encryption, and usually makes data larger."
  }
]}
        faqs={faqs}
      >
        <Base64Converter />
      </ToolPageLayout>
    </>
  )
}
