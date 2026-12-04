import ImageConverter from '@/components/ImageConverter'
import ToolPageLayout from '@/components/ToolPageLayout'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import { getToolMetadata } from '@/lib/seo-config'

export const metadata = getToolMetadata('/image-converter')
const faqs = [
  { question: 'How do I convert WebP to JPG or PNG?', answer: 'Choose your WebP image, select JPG or PNG as the output format, and click Convert. Check the preview and download the result. PNG preserves transparency, while JPG replaces transparent areas with white.' },
  { question: 'Can I convert PNG or JPG to WebP?', answer: 'Yes. Choose a PNG or JPG file, select WebP and adjust the quality. You can also resize the image. WebP export requires browser support; the tool reports an error if your browser cannot produce that format.' },
  { question: 'Are my images uploaded?', answer: 'This image converter reads and converts your file locally in the browser. It does not send the image to a conversion server. The website uses analytics and advertising services described in the privacy policy.' },
  { question: 'What are the file and image limits?', answer: 'Each image can be up to 20 MB and 24 megapixels, with no side larger than 8,192 pixels. The same pixel limits apply to the output. Smaller images work better on phones and devices with limited memory.' },
  { question: 'Does conversion preserve animation and metadata?', answer: 'No. The output is a static image rendered by your browser, without the original EXIF metadata. Animation, camera settings and other original metadata are not preserved. Converting to PNG does not restore detail already lost in a JPG.' },
]

export default function ImageConverterPage() {
  return <><BreadcrumbSchema items={generateBreadcrumbs('/image-converter')} /><FAQSchema faqs={faqs} /><ToolPageLayout toolPath="/image-converter" title="Convert PNG, JPG and WebP images in your browser" description="Choose an image, select PNG, JPG or WebP, and download the result. Resize it and adjust quality in the same step." highlights={['PNG, JPG and WebP', 'Resize with original proportions', 'Local image processing']} toolNote="Choose PNG for lossless output with transparency, JPG for photos on a white background, or WebP for adjustable quality and transparency." useCases={[
    { title: 'Make a compatible JPG', description: 'Convert a WebP or PNG file to JPG for a form, document or app that does not accept the original format. Transparent areas become white.' },
    { title: 'Prepare an image for a website', description: 'Export a PNG or JPG as WebP and compare the resulting file size. Lower quality can reduce size, but always check the preview for lost detail.' },
    { title: 'Resize without distortion', description: 'Change the width or height with Keep original proportions enabled. The other dimension updates automatically from the source image.' },
  ]} helpfulPoints={[
    { title: '1. Choose your image', description: 'Open a PNG, JPG or WebP file, or drop it into the input area. Use the example to try the workflow first.' },
    { title: '2. Select format and size', description: 'Choose the output format and pixel dimensions. JPG and WebP also offer a quality setting; PNG uses lossless encoding.' },
    { title: '3. Convert and download', description: 'Click Convert, review the output preview and file size, then download the image with the correct filename extension.' },
  ]} faqs={faqs}><ImageConverter /></ToolPageLayout></>
}
