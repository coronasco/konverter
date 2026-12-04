import { safeJsonLd } from '@/lib/metadata'

export default function JsonLd({ value }: { value: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(value) }} />
}
