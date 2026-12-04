import Base64Converter from '@/components/Base64Converter'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('base64-converter')
export default function Page() {
  return <ToolPage toolId="base64-converter"><Base64Converter/></ToolPage>
}
