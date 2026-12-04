import { serializeJsonLd } from '@/lib/seo-config'

export interface FAQItem {
  question: string
  answer: string
}

interface FAQSchemaProps {
  faqs: FAQItem[]
}

export default function FAQSchema({ faqs }: FAQSchemaProps) {
  if (faqs.length === 0) return null
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqSchema) }}
    />
  )
}

// FAQ data pentru diferite tool-uri
export const svgConverterFAQs: FAQItem[] = [
  {
    question: "How do I convert SVG to React component?",
    answer: "Paste SVG markup or choose an SVG file, then select the React JSX output tab. Review the generated component before copying it into your project."
  },
  {
    question: "Can I optimize SVG files for better performance?",
    answer: "Yes. Enable SVG optimization to remove unnecessary markup before exporting. The amount saved depends on the source file; check the preview and output before using the result."
  },
  {
    question: "What formats can I export SVG to?",
    answer: "Copy SVG markup, a CSS data URI, Base64 or React JSX. The export controls also let you download raster images and a PDF. Use the separate favicon generator for browser and app icons."
  },
  {
    question: "Is the SVG converter free to use?",
    answer: "Yes. The SVG converter is free and does not require an account. Very large or complex files are limited by your browser and device."
  },
  {
    question: "Does the tool work offline?",
    answer: "SVG processing takes place in your browser. Internet access is needed to load the page and its code; offline availability after closing or reloading it is not guaranteed. The site also uses analytics and advertising services described in the privacy policy."
  }
]

export const jsonFormatterFAQs: FAQItem[] = [
  {
    question: "How do I format and validate JSON?",
    answer: "Paste your JSON data into the formatter, and it will automatically detect syntax errors, highlight them, and provide properly formatted output with correct indentation and structure."
  },
  {
    question: "Can I minify JSON to reduce file size?",
    answer: "Yes! Our JSON formatter can both beautify (add formatting) and minify (remove whitespace) JSON data. Minification reduces file size for production use while maintaining data integrity."
  },
  {
    question: "What JSON errors does the validator detect?",
    answer: "The formatter reports syntax errors from the browser JSON parser, such as missing commas or unclosed brackets. It does not validate a JSON Schema or detect duplicate object keys."
  },
  {
    question: "Is my JSON data secure and private?",
    answer: "JSON formatting is performed in your browser. The site uses analytics and advertising services as described in the privacy policy; avoid entering credentials or sensitive personal data into public tools."
  }
]

export const passwordGeneratorFAQs: FAQItem[] = [
  {
    question: "How do I create a strong password?",
    answer: "Use our password generator to create passwords with at least 12 characters, including uppercase, lowercase, numbers, and symbols. Avoid dictionary words and personal information for maximum security."
  },
  {
    question: "What makes a password secure?",
    answer: "Use a long, unique password for each account and store it in a password manager. Character variety can help, but no strength estimate can guarantee that an account is secure."
  },
  {
    question: "How long should my password be?",
    answer: "We recommend at least 12 characters for personal accounts and 16+ characters for business/sensitive accounts. Our generator supports passwords up to 64 characters for maximum security."
  },
  {
    question: "Can I customize the password characters?",
    answer: "Yes! You can include/exclude uppercase letters, lowercase letters, numbers, symbols, and choose to avoid similar characters (0, O, l, 1) or ambiguous characters for better usability."
  }
]
