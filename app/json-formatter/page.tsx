import JsonFormatter from '@/components/JsonFormatter'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('json-formatter')
export default function Page() {
  return <ToolPage toolId="json-formatter"><JsonFormatter/></ToolPage>
}
