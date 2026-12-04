import CssMinifier from '@/components/CssMinifier'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('css-minifier')
export default function Page() {
  return <ToolPage toolId="css-minifier"><CssMinifier/></ToolPage>
}
