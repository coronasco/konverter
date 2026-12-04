'use client'

import { useState, type ReactNode } from 'react'
import { Check, Copy, Download, Layers3, Eye } from 'lucide-react'
import CodeOutput from '@/components/CodeOutput'
import { Button } from '@/components/ui/button'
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
    <div className="workbench-panel h-full">
      <div className="workbench-toolbar">
        <h2 className="flex items-center gap-2.5 text-lg font-bold"><Layers3 aria-hidden="true" className="h-5 w-5 text-primary" />Output</h2>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={!selected.content} onClick={download} aria-label={`Download ${selected.label}`}><Download className="h-4 w-4" /></Button>
          <Button size="sm" disabled={!selected.content} onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</Button>
        </div>
      </div>
      <div>
        <Tabs className="gap-0" value={activeTab} onValueChange={tab => { setActiveTab(tab); setCopied(false) }}>
          <TabsList className="grid h-11 w-full grid-cols-4 rounded-none border-x-0 border-t-0 border-b border-border bg-transparent px-3 py-0">
            {formats.map(format => <TabsTrigger key={format.value} value={format.value} className="relative rounded-none border-0 py-2 text-muted-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full data-[state=active]:after:bg-primary">{format.label}</TabsTrigger>)}
          </TabsList>
          {formats.map(format => <TabsContent key={format.value} value={format.value} className="mt-0">
            <pre tabIndex={0} aria-label={`${format.label} output`} className="editor-well h-32 overflow-auto border-b border-border p-5 font-mono text-sm leading-6 text-[#bce9f5]"><CodeOutput value={format.content || 'Your converted code will appear here.'} /></pre>
            {format.value === 'jsx' && format.content && onOpenJsxModal && <Button variant="link" size="sm" onClick={onOpenJsxModal}>Customize React component</Button>}
          </TabsContent>)}
        </Tabs>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="px-4 pb-4 pt-3 sm:px-5 sm:pb-5"><p className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground"><Eye aria-hidden="true" className="h-3.5 w-3.5" />Preview</p>{children}</div>
      </div>
    </div>
  )
}
