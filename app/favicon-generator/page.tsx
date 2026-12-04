import { getToolMetadata } from '@/lib/seo-config'
import FaviconPwaGenerator from '@/components/FaviconPwaGenerator'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import ToolPageLayout from '@/components/ToolPageLayout'

export const metadata = getToolMetadata('/favicon-generator')

const faqs = [
  {
    question: 'What files does the generator create?',
    answer: 'It generates standard favicon PNGs, Apple touch icons, Android/PWA icons, maskable icons, a web manifest, an HTML tag snippet, and a bundled ZIP export.',
  },
  {
    question: 'Can I start from SVG?',
    answer: 'Yes. SVG is the best input for clean scaling, but PNG and other common image formats are also supported.',
  },
  {
    question: 'Why include maskable icons?',
    answer: 'Maskable icons are useful for Android and PWA installs because they preserve a safer content area inside adaptive icon shapes.',
  },
]

export default function FaviconGeneratorPage() {
  const breadcrumbs = generateBreadcrumbs('/favicon-generator')

  return (
    <>
      <BreadcrumbSchema items={breadcrumbs} />
      <FAQSchema faqs={faqs} />
      <ToolPageLayout
        toolPath="/favicon-generator"
        eyebrow="SVG tools"
        title="Turn one logo into the favicon and app icon files a site actually needs"
        description="Upload the logo, check the previews, and export the pack with the manifest and HTML tags."
        highlights={['ZIP export', 'Manifest + HTML snippet', 'Maskable icon support']}
        toolNote="Upload one logo, check the previews, and leave with the files most sites and PWAs actually need."
        useCases={[
          {
            title: 'Launching a new site or PWA',
            description: 'Create the basic favicon, Apple touch icon, Android icons, and manifest in one pass instead of stitching the pack together manually.',
          },
          {
            title: 'Refreshing an existing brand icon set',
            description: 'Swap in a new SVG or PNG logo, adjust padding and background, then export a fresh asset pack with matching implementation tags.',
          },
          {
            title: 'Handing assets to a frontend team',
            description: 'The ZIP package keeps file names, manifest output, and HTML tags together so the next step is clearer for implementation.',
          },
        ]}
        helpfulPoints={[
  {
    "title": "1. Upload a clear logo",
    "description": "Start with an SVG or high-resolution image. Keep the main mark recognizable at the smallest preview size."
  },
  {
    "title": "2. Adjust the safe area",
    "description": "Set background and padding. Check that the mark stays inside the maskable area and remains legible in a browser tab."
  },
  {
    "title": "3. Install the icon pack",
    "description": "Download the ZIP, put the files at the expected paths, and add the supplied HTML tags and manifest to your site."
  }
]}
        faqs={faqs}
      >
        <FaviconPwaGenerator />
      </ToolPageLayout>
    </>
  )
}
