import SvgIconPackGenerator from '@/components/SvgIconPackGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('svg-icon-pack-generator')
export default function Page() {
  return <ToolPage toolId="svg-icon-pack-generator"><SvgIconPackGenerator/></ToolPage>
}
