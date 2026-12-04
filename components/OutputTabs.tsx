'use client'

import { useState, type ReactNode } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface OutputTabsProps {
  urlEncoded: string
  base64: string
  jsx: string
  svgString: string
  onOpenJsxModal?: () => void
  children?: ReactNode
}

export default function OutputTabs({ urlEncoded, base64, jsx, svgString, onOpenJsxModal, children }: OutputTabsProps) {
  const [activeTab, setActiveTab] = useState('svg')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const formats = [
    { value: 'svg', label: 'SVG', filename: 'cleaned.svg', content: svgString },
    { value: 'css', label: 'CSS', filename: 'svg-background.css', content: urlEncoded },
    { value: 'base64', label: 'Base64', filename: 'svg-base64.css', content: base64 },
    { value: 'jsx', label: 'React', filename: 'SvgIcon.tsx', content: jsx },
  ]
  const selected = formats.find(format => format.value === activeTab)!
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(selected.content)
      setError('')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { setError('Copy was blocked by the browser. Select the code or download the file.') }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([selected.content], { type: activeTab === 'svg' ? 'image/svg+xml' : 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = selected.filename
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="h-full gap-3">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Output</CardTitle>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={!selected.content} onClick={download} aria-label={`Download ${selected.label}`}><Download className="h-4 w-4" /></Button>
          <Button size="sm" disabled={!selected.content} onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={tab => { setActiveTab(tab); setCopied(false) }}>
          <TabsList className="grid h-auto w-full grid-cols-4 bg-transparent p-0">
            {formats.map(format => <TabsTrigger key={format.value} value={format.value} className="rounded-lg py-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">{format.label}</TabsTrigger>)}
          </TabsList>
          {formats.map(format => <TabsContent key={format.value} value={format.value} className="mt-3">
            <pre tabIndex={0} aria-label={`${format.label} output`} className="h-36 overflow-auto rounded-xl border border-border bg-muted/25 p-4 font-mono text-sm leading-6"><code>{format.content || 'Your converted code will appear here.'}</code></pre>
            {format.value === 'jsx' && format.content && onOpenJsxModal && <Button variant="link" size="sm" onClick={onOpenJsxModal}>Customize React component</Button>}
          </TabsContent>)}
        </Tabs>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {children}
      </CardContent>
    </Card>
  )
}
