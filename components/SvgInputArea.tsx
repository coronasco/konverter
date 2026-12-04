'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useDropzone } from 'react-dropzone'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Upload } from 'lucide-react'

const example = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">\n  <circle cx="50" cy="50" r="40" fill="#087f75" />\n</svg>'

interface SvgInputAreaProps {
  value: string
  onChange: (value: string) => void
  footer?: ReactNode
}

export default function SvgInputArea({ value, onChange, footer }: SvgInputAreaProps) {
  const [error, setError] = useState('')
  const uploadVersion = useRef(0)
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
    <Card className="h-full gap-4">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Input SVG</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={open}><Upload className="h-4 w-4" />Upload SVG</Button>
          <Button size="sm" variant="outline" onClick={() => update(example)}>Try an example</Button>
          <Button size="sm" variant="outline" disabled={!value} onClick={() => update('')}>Clear</Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div {...getRootProps()} className={`flex flex-1 flex-col rounded-xl ${isDragActive ? 'outline-2 outline-primary' : ''}`}>
          <input {...getInputProps()} aria-label="Upload SVG file" />
          <Textarea aria-label="SVG code" placeholder={'Paste SVG code here, or drop an .svg file.\n\n<svg xmlns="http://www.w3.org/2000/svg" …>\n  …\n</svg>'} value={value} onChange={event => update(event.target.value)} spellCheck={false} className="min-h-[280px] flex-1 resize-y rounded-xl bg-muted/25 font-mono text-sm leading-6" />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {footer}
      </CardContent>
    </Card>
  )
}
