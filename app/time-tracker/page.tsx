import TimeTracker from '@/components/TimeTracker'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('time-tracker')
export default function Page() {
  return <ToolPage toolId="time-tracker"><TimeTracker/></ToolPage>
}
