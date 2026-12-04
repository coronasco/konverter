import UrlShortener from '@/components/UrlShortener'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('url-shortener')
export default function Page() {
  return <ToolPage toolId="url-shortener"><UrlShortener/></ToolPage>
}
