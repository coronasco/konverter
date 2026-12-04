import QrCodeGenerator from '@/components/QrCodeGenerator'
import ToolPage from '@/components/ToolPage'
import { toolMetadata } from '@/lib/tool-content'

export const metadata = toolMetadata('qr-generator')
export default function Page() {
  return <ToolPage toolId="qr-generator"><QrCodeGenerator/></ToolPage>
}
