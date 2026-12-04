import { getToolStructuredData, serializeJsonLd } from '@/lib/seo-config'

export default function StructuredData({ path = '/' }: { path?: string }) {
  const data = getToolStructuredData(path)
  if (!data) return null
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
