import PasswordGenerator from '@/components/PasswordGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('password-generator')
export default function Page() {
  return <ToolPage toolId="password-generator"><PasswordGenerator/></ToolPage>
}
