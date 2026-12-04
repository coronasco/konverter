'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useDropzone } from 'react-dropzone'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Code2, Upload, Trash2 } from 'lucide-react'

const example = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n  <path d="M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z"\n    fill="#62edc1" />\n</svg>'


interface SvgInputAreaProps {
  value: string
  onChange: (value: string) => void
  footer?: ReactNode
}

export default function SvgInputArea({ value, onChange, footer }: SvgInputAreaProps) {
  const [error, setError] = useState('')
  const uploadVersion = useRef(0)
  const gutter = useRef<HTMLPreElement>(null)
  const lineCount = Math.max(12, Math.min(500, value.split('\n').length))
  const update = (value: string) => {
    uploadVersion.current++
    setError('')
    onChange(value)
  }
  const onDrop = useCallback((files: File[]) => {
    const file = files[0]
    if (!file) return
    const version = ++uploadVersion.current
    const reader = new FileReader()
    reader.onload = () => {
      if (version !== uploadVersion.current) return
      onChange(String(reader.result))
      setError('')
    }
    reader.onerror = () => setError('Unable to read this file. Please try again.')
    reader.readAsText(file)
  }, [onChange])
  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDrop,
    onDropRejected: () => setError('Choose an SVG file smaller than 5 MB.'),
    accept: { 'image/svg+xml': ['.svg'] }, maxSize: 5 * 1024 * 1024, multiple: false,
    noClick: true, noKeyboard: true,
  })

  return (
    <div className="workbench-panel flex h-full flex-col">
      <div className="workbench-toolbar">
        <h2 className="flex items-center gap-2.5 text-lg font-bold"><Code2 aria-hidden="true" className="h-5 w-5 text-primary" />Input SVG</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={open}><Upload className="h-4 w-4" />Upload SVG</Button>
          <Button size="sm" variant="ghost" className="px-2 text-primary" onClick={() => update(example)}>Try an example</Button>
        </div>
      </div>
      <div {...getRootProps()} className={`editor-well flex h-72 min-h-72 flex-1 overflow-hidden ${isDragActive ? 'outline-2 outline-primary' : ''}`}>
        <input {...getInputProps()} aria-label="Upload SVG file" />
        <pre ref={gutter} aria-hidden="true" className="my-4 max-h-72 w-11 shrink-0 overflow-hidden border-r border-border/50 pr-3 text-right font-mono text-xs leading-6 text-muted-foreground/60">{Array.from({ length: lineCount }, (_, index) => index + 1).join('\n')}</pre>
        <Textarea aria-label="SVG code" placeholder={'Paste SVG code here, or drop an .svg file.\n\n<svg xmlns="http://www.w3.org/2000/svg" …>\n  …\n</svg>'} value={value} onChange={event => update(event.target.value)} onScroll={event => { if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop }} spellCheck={false} wrap="off" className="min-h-72 min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-4 py-4 font-mono text-sm leading-6 text-[#bce9f5] shadow-none placeholder:text-muted-foreground/65 focus-visible:ring-inset" />
      </div>
      {error && <p role="alert" className="px-5 py-3 text-sm text-destructive">{error}</p>}
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
        {footer}
        <Button size="sm" variant="ghost" className="h-8 px-2 text-muted-foreground" disabled={!value} onClick={() => update('')}><Trash2 className="h-3.5 w-3.5" />Clear</Button>
      </div>
    </div>
  )
}
