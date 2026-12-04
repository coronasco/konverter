import FaviconPwaGenerator from '@/components/FaviconPwaGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('favicon-generator')
export default function Page() {
  return <ToolPage toolId="favicon-generator"><FaviconPwaGenerator/></ToolPage>
}
