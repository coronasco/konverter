import DesignTokenGenerator from '@/components/DesignTokenGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('design-token-generator')
export default function Page() {
  return <ToolPage toolId="design-token-generator"><DesignTokenGenerator/></ToolPage>
}
