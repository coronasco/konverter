import { getToolMetadata } from '@/lib/seo-config'
import QrCodeGenerator from '@/components/QrCodeGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/qr-generator')

const faqs = [
  {
    question: 'What kinds of QR codes can I create?',
    answer: 'The generator supports URLs, plain text, email, phone numbers, and WiFi credentials from a single interface.',
  },
  {
    question: 'Can I add a logo and colors?',
    answer: 'Yes. The tool includes foreground and background color controls, logo upload, logo sizing, and a few presentation options.',
  },
  {
    question: 'What do I get back?',
    answer: 'You can preview the generated QR code, copy the output image, or download it as a PNG.',
  },
]

export default function QrGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/qr-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/qr-generator"
        eyebrow="Frontend tools"
        title="Create a QR code for a link, message or WiFi network"
        description="Create a QR code for a URL, text, email, phone number or WiFi network. Customize it and download a PNG."
        highlights={['Multiple QR types', 'Logo support', 'Copy and download actions']}
        toolNote="Helpful when a QR code needs to look presentable enough for a client handoff, print piece, or product page."
        useCases={[
          {
            title: 'Sharing URLs or product pages',
            description: 'Encode the complete destination URL, then use the PNG on a poster, product page or presentation.',
          },
          {
            title: 'WiFi or event handoff',
            description: 'Make a QR code for a network or contact detail when you need something practical for printouts, slides, or quick setup.',
          },
          {
            title: 'Branded marketing assets',
            description: 'Add a centered logo, tune the color palette, and export a QR code that looks more deliberate than a default generator output.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Choose the content type",
    "description": "Select URL, text, email, phone or WiFi and enter the corresponding details."
  },
  {
    "title": "2. Set colors and size",
    "description": "Keep a dark code on a light background with a clear margin. If you add a logo, keep it small and test the result."
  },
  {
    "title": "3. Download and scan-test",
    "description": "Save the PNG or copy the image where supported. Test the actual printed size on a phone before distributing it."
  }
]}
        faqs={faqs}
      >
        <QrCodeGenerator />
      </ToolPageLayout>
    </>
  )
}
