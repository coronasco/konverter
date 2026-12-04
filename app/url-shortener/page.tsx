import { getToolMetadata } from '@/lib/seo-config'
import UrlShortener from '@/components/UrlShortener'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/url-shortener')

const faqs = [
  {
    question: 'How does the shortener work?',
    answer: 'The tool sends the entered URL to TinyURL and returns the shortened result in the page once the request succeeds.',
  },
  {
    question: 'What happens after a link is shortened?',
    answer: 'You can copy it, open it, share it to common platforms, or send it straight into the QR code generator.',
  },
  {
    question: 'Can I track clicks or edit the destination later?',
    answer: 'This tool does not provide click analytics, destination editing or custom domains. The short link is created and operated by TinyURL.',
  },
]

export default function UrlShortenerPage() {
  const breadcrumbs = generateBreadcrumbs('/url-shortener')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/url-shortener"
        eyebrow="Frontend tools"
        title="Shorten a link and send it straight to share or QR"
        description="Make the short link, copy it, share it, or turn it into a QR code right away."
        highlights={['TinyURL-backed', 'Share actions', 'QR generator handoff']}
        toolNote="Best when you need a shorter link quickly and want the next step, like QR generation, close by."
        useCases={[
          {
            title: 'Preparing links for printed materials',
            description: 'Create a shorter URL before turning it into a QR code for a poster, presentation, slide, or handout.',
          },
          {
            title: 'Cleaning up shared references',
            description: 'Shorten a long project or documentation link when you need something easier to send in chat or show on screen.',
          },
          {
            title: 'Making a QR code from a short link',
            description: 'After shortening, choose Generate QR Code to open the QR tool with the short link already entered.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Enter a web address",
    "description": "Paste an http:// or https:// URL. Creating the short link sends that address to the external TinyURL service."
  },
  {
    "title": "2. Shorten and test",
    "description": "Open the returned link and check the destination. Availability depends on TinyURL and the original website."
  },
  {
    "title": "3. Copy or make a QR code",
    "description": "Copy the link or pass it to the QR generator. This tool does not include click analytics, custom domains or a link-management account."
  }
]}
        faqs={faqs}
      >
        <UrlShortener />
      </ToolPageLayout>
    </>
  )
}
