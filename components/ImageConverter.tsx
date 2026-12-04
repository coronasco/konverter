'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Download, ImageUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { detectImageFormat, formatFileSize, imageFilename, MAX_IMAGE_BYTES, resizeWithAspect, validateImageDimensions, type ImageFormat } from '@/lib/image-conversion'

interface SourceImage { name: string; url: string; size: number; width: number; height: number; type: ImageFormat; image: HTMLImageElement }
interface ConvertedImage { url: string; name: string; size: number; width: number; height: number; type: ImageFormat }
const formatLabel = (type: ImageFormat) => type === 'image/jpeg' ? 'JPG' : type.split('/')[1].toUpperCase()

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image()
    const cleanup = () => { clearTimeout(timeout); image.onload = null; image.onerror = null }
    const timeout = setTimeout(() => { cleanup(); image.src = ''; reject(new Error('This image took too long to open. Try a smaller file.')) }, 20_000)
    image.onload = () => { cleanup(); resolve(image) }
    image.onerror = () => { cleanup(); reject(new Error('This image could not be opened. Check that the file is a valid PNG, JPG or WebP.')) }
    image.src = url
  })
}

export default function ImageConverter() {
  const [source, setSource] = useState<SourceImage | null>(null)
  const [result, setResult] = useState<ConvertedImage | null>(null)
  const [format, setFormat] = useState<ImageFormat>('image/webp')
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [keepAspect, setKeepAspect] = useState(true)
  const [quality, setQuality] = useState(85)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const sequence = useRef(0)
  const sourceUrl = useRef('')
  const resultUrl = useRef('')
  const urls = useRef(new Set<string>())

  useEffect(() => {
    const allocated = urls.current
    const requestCounter = sequence
    return () => { requestCounter.current++; allocated.forEach(url => URL.revokeObjectURL(url)); allocated.clear() }
  }, [])

  const release = (url: string) => { if (url) { URL.revokeObjectURL(url); urls.current.delete(url) } }
  const clearResult = () => { release(resultUrl.current); resultUrl.current = ''; setResult(null); setError(''); setStatus('') }
  const clear = () => {
    sequence.current++; release(sourceUrl.current); sourceUrl.current = ''; clearResult()
    setSource(null); setWidth(''); setHeight(''); setBusy(false)
  }

  const chooseFile = async (file: File) => {
    const current = ++sequence.current
    release(sourceUrl.current); sourceUrl.current = ''; clearResult(); setSource(null); setWidth(''); setHeight(''); setBusy(true)
    let url = ''
    try {
      if (!file.size) throw new Error('This file is empty. Choose another image.')
      if (file.size > MAX_IMAGE_BYTES) throw new Error('Choose an image up to 20 MB.')
      const type = detectImageFormat(new Uint8Array(await file.slice(0, 32).arrayBuffer()))
      if (current !== sequence.current) return
      url = URL.createObjectURL(file); urls.current.add(url)
      const image = await loadImage(url)
      if (current !== sequence.current) { release(url); return }
      validateImageDimensions(image.naturalWidth, image.naturalHeight)
      sourceUrl.current = url
      setSource({ name: file.name, size: file.size, url, type, image, width: image.naturalWidth, height: image.naturalHeight })
      setWidth(String(image.naturalWidth)); setHeight(String(image.naturalHeight)); setStatus('Image ready. Choose an output format and convert.')
    } catch (err) {
      release(url)
      if (current === sequence.current) setError(err instanceof Error ? err.message : 'The image could not be opened.')
    } finally { if (current === sequence.current) setBusy(false) }
  }

  const updateDimension = (value: string, axis: 'width' | 'height') => {
    clearResult()
    if (axis === 'width') setWidth(value); else setHeight(value)
    if (keepAspect && source && Number(value) > 0) {
      const next = resizeWithAspect(Number(value), axis, source.width, source.height)
      if (axis === 'width') setHeight(String(next.height)); else setWidth(String(next.width))
    }
  }

  const convert = async () => {
    if (!source) return
    const current = ++sequence.current
    clearResult(); setBusy(true)
    const canvas = document.createElement('canvas')
    try {
      const outputWidth = Number(width); const outputHeight = Number(height)
      validateImageDimensions(outputWidth, outputHeight)
      canvas.width = outputWidth; canvas.height = outputHeight
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image conversion is not supported in this browser.')
      if (format === 'image/jpeg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, outputWidth, outputHeight) }
      context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high'
      context.drawImage(source.image, 0, 0, outputWidth, outputHeight)
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Your browser could not export this image. Try smaller dimensions.')), format, quality / 100))
      if (current !== sequence.current) return
      const actualFormat = detectImageFormat(new Uint8Array(await blob.slice(0, 32).arrayBuffer()))
      if (current !== sequence.current) return
      if (actualFormat !== format) throw new Error(`This browser cannot export ${formatLabel(format)}. Try PNG or JPG instead.`)
      const url = URL.createObjectURL(blob); urls.current.add(url); resultUrl.current = url
      setResult({ url, name: imageFilename(source.name, actualFormat), size: blob.size, width: outputWidth, height: outputHeight, type: actualFormat })
      setStatus(`Converted to ${formatLabel(actualFormat)}. Your image is ready to download.`)
    } catch (err) { if (current === sequence.current) setError(err instanceof Error ? err.message : 'The conversion failed.') }
    finally { canvas.width = 0; canvas.height = 0; if (current === sequence.current) setBusy(false) }
  }

  const example = () => {
    const current = sequence.current
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 480
    const context = canvas.getContext('2d')
    if (!context) { setError('Canvas is unavailable in this browser.'); return }
    context.fillStyle = '#e2f5f2'; context.fillRect(0, 0, 640, 480)
    context.fillStyle = '#0d8c83'; context.beginPath(); context.arc(320, 240, 130, 0, Math.PI * 2); context.fill()
    context.fillStyle = '#f6c26c'; context.beginPath(); context.arc(415, 150, 48, 0, Math.PI * 2); context.fill()
    canvas.toBlob(blob => { canvas.width = 0; canvas.height = 0; if (blob && current === sequence.current) void chooseFile(new File([blob], 'example.png', { type: 'image/png' })) }, 'image/png')
  }

  const fieldClass = 'mt-2 h-11 w-full rounded-lg border border-border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
  return <div className="space-y-4">
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-5" aria-labelledby="image-input-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 id="image-input-title" className="text-lg font-semibold">Input image</h2><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={example}>Try an example</Button><Button size="sm" variant="outline" onClick={clear}>Clear</Button></div></div>
        <div onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) void chooseFile(file) }} className="rounded-lg border border-dashed border-input bg-background p-5">
          <label htmlFor="image-file" className="mb-3 flex items-center gap-2 text-sm font-medium"><ImageUp className="size-5 text-primary" />Choose an image or drop it here</label>
          <input id="image-file" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void chooseFile(file) }} aria-describedby="image-limits" className="block w-full min-w-0 text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-medium file:text-white" />
          <p id="image-limits" className="mt-3 text-xs leading-5 text-muted-foreground">PNG, JPG or WebP · Up to 20 MB / 24 megapixels · 8,192 px per side</p>
        </div>
        {source && <div className="mt-4"><Image unoptimized src={source.url} width={source.width} height={source.height} alt="Original image preview" className="h-52 w-full rounded-lg bg-background object-contain" /><p className="mt-3 break-all text-sm font-medium">{source.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatLabel(source.type)} · {source.width} × {source.height} px · {formatFileSize(source.size)}</p></div>}
        <fieldset disabled={busy || !source} className="mt-6 space-y-4 disabled:opacity-60">
          <legend className="mb-3 text-sm font-semibold">Output settings</legend>
          <label className="block text-sm font-medium" htmlFor="image-format">Convert to<select id="image-format" className={fieldClass} value={format} onChange={event => { setFormat(event.target.value as ImageFormat); clearResult() }}><option value="image/webp">WebP</option><option value="image/png">PNG</option><option value="image/jpeg">JPG</option></select></label>
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium" htmlFor="image-width">Width (px)<input id="image-width" type="number" min="1" max="8192" step="1" value={width} onChange={event => updateDimension(event.target.value, 'width')} className={fieldClass} /></label><label className="text-sm font-medium" htmlFor="image-height">Height (px)<input id="image-height" type="number" min="1" max="8192" step="1" value={height} onChange={event => updateDimension(event.target.value, 'height')} className={fieldClass} /></label></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={keepAspect} onChange={event => { setKeepAspect(event.target.checked); clearResult(); if (event.target.checked && source && Number(width) > 0) setHeight(String(resizeWithAspect(Number(width), 'width', source.width, source.height).height)) }} className="size-4 accent-[var(--primary)]" />Keep original proportions</label>
          {format !== 'image/png' && <label className="block text-sm font-medium" htmlFor="image-quality">Quality: {quality}%<input id="image-quality" type="range" min="10" max="100" step="1" value={quality} onChange={event => { setQuality(Number(event.target.value)); clearResult() }} className="mt-3 block w-full accent-[var(--primary)]" /><span className="mt-2 block text-xs font-normal text-muted-foreground">Lower quality usually makes a smaller file. Results depend on the image.</span></label>}
          <p className="text-xs leading-5 text-muted-foreground">{format === 'image/jpeg' ? 'JPG uses a white background for transparent areas.' : 'PNG and WebP preserve transparency where supported by your browser.'}</p>
        </fieldset>
        <Button className="mt-5 w-full rounded-lg sm:w-auto" disabled={!source || busy} onClick={convert}>{busy ? <Loader2 className="size-4 animate-spin" /> : <ImageUp className="size-4" />}{busy ? 'Processing…' : `Convert to ${formatLabel(format)}`}</Button>
      </section>
      <section className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-5" aria-labelledby="image-result-title">
        <h2 id="image-result-title" className="mb-4 text-lg font-semibold">Converted image</h2>
        {result ? <><Image unoptimized src={result.url} width={result.width} height={result.height} alt="Converted image preview" className="h-72 w-full rounded-lg bg-background object-contain" /><p className="mt-4 break-all text-sm font-medium">{result.name}</p><p className="mt-2 text-sm text-muted-foreground">{formatLabel(result.type)} · {result.width} × {result.height} px · {formatFileSize(result.size)}</p><Button asChild className="mt-5 rounded-lg"><a href={result.url} download={result.name}><Download className="size-4" />Download {formatLabel(result.type)}</a></Button></> : <div className="flex min-h-72 items-center justify-center rounded-lg border border-dashed border-border bg-background p-6 text-center text-sm leading-6 text-muted-foreground">Choose an image, select a format, then convert.<br />Your preview and download will appear here.</div>}
        <p className="mt-5 text-sm leading-6 text-muted-foreground">Conversion happens in this browser. This tool does not upload your image to a conversion server.</p>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">Creates a static image. Animation and original EXIF metadata are not preserved. Converting a lossy image cannot recover lost detail.</p>
      </section>
    </div>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <p role="status" aria-live="polite" className="min-h-5 text-sm text-primary">{status}</p>
  </div>
}
