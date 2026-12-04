import UrlEncoderDecoder from '@/components/UrlEncoderDecoder'
import ToolPageLayout from '@/components/ToolPageLayout'
import BreadcrumbSchema, { generateBreadcrumbs } from '@/components/BreadcrumbSchema'
import FAQSchema from '@/components/FAQSchema'
import { getToolMetadata } from '@/lib/seo-config'

export const metadata = getToolMetadata('/url-encoder-decoder')
const faqs = [
  { question: 'What is the difference between encoding a component and a complete URL?', answer: 'Component mode uses encodeURIComponent, which escapes separators such as &, =, / and ?. Use it for an individual query value or path segment. Complete URL mode uses encodeURI, which preserves URL syntax such as : / ? & and #. Encode individual parameter values separately when they contain these characters.' },
  { question: 'Why does decoding sometimes leave %2F or %3F unchanged?', answer: 'Complete URL mode uses decodeURI, which preserves escapes for reserved URL separators. Choose component mode to decode a value with decodeURIComponent when you want those escapes converted into characters.' },
  { question: 'Does URL decoding turn a plus sign into a space?', answer: 'Not by default. In component decode mode, enable Treat + as a space when decoding form-encoded values. A literal plus encoded as %2B still decodes to a plus sign.' },
  { question: 'Can the tool encode Unicode text and emoji?', answer: 'Yes. Text such as café or emoji is percent-encoded using UTF-8. Invalid percent escapes, invalid UTF-8 bytes and incomplete Unicode characters produce an error instead of a misleading result.' },
  { question: 'Is URL encoding encryption?', answer: 'No. URL encoding is reversible and does not hide information. Avoid putting passwords or confidential values into URLs. This tool processes the text locally in your browser and does not open the URL.' },
]

export default function UrlEncoderDecoderPage() {
  return <><BreadcrumbSchema items={generateBreadcrumbs('/url-encoder-decoder')} /><FAQSchema faqs={faqs} /><ToolPageLayout toolPath="/url-encoder-decoder" title="Encode and decode URL components with clear controls" description="Percent-encode text or decode a URL value. Choose a single component or a complete URL, then copy the result." highlights={['UTF-8 and Unicode', 'Component or complete URL', 'Optional form-value decoding']} toolNote="Encoding changes how characters are represented. It does not encrypt data or validate that a URL is safe to visit." useCases={[
    { title: 'Prepare a query value', description: 'Encode a search phrase such as café & tea as caf%C3%A9%20%26%20tea so its ampersand does not become a query separator.' },
    { title: 'Read an encoded value', description: 'Decode percent-encoded text from a query parameter or API response. Errors identify malformed escapes or invalid UTF-8.' },
    { title: 'Inspect a full URL', description: 'Use complete URL mode when you need to preserve the address structure. For values inside that address, switch to component mode.' },
  ]} helpfulPoints={[
    { title: '1. Choose the scope', description: 'Select a value or URL component for individual text. Select a complete URL only when its separators should stay intact.' },
    { title: '2. Encode or decode', description: 'Paste your input, choose the action and run it. Spaces encode as %20. The optional plus-to-space setting applies only when decoding a component.' },
    { title: '3. Copy the result', description: 'Copy the output or use it as the next input. The tool keeps the original text until you change or clear it.' },
  ]} faqs={faqs}><UrlEncoderDecoder /></ToolPageLayout></>
}
