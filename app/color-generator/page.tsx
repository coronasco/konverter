import ColorGenerator from '@/components/ColorGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('color-generator')
export default function Page() {
  return <ToolPage toolId="color-generator"><ColorGenerator/></ToolPage>
}
