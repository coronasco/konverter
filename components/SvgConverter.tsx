'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { AlertCircle, ChevronDown, ShieldCheck } from 'lucide-react'
import SvgInputArea from './SvgInputArea'
import OptionsPanel from './OptionsPanel'
import SvgPreview from './SvgPreview'
import OutputTabs from './OutputTabs'
import ExportFormats from './ExportFormats'
import ResponsiveSvgBuilder from './ResponsiveSvgBuilder'
import SvgAnimationEditor from './SvgAnimationEditor'
import JsxExportModal from './JsxExportModal'
import { optimizeSvg, prepareSvg, urlEncodeSvg, base64EncodeSvg, convertToJsx, validateSvgAdvanced } from '@/lib/svg-utils'
import { exportToImage, exportToPdf } from '@/lib/export-utils'
import { useDebounce } from '@/lib/hooks'
import SvgStats from '@/components/SvgStats'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Switch } from '@/components/ui/switch'

export default function SvgConverter() {
  const [inputSvg, setInputSvg] = useState('')
  const [optimizedSvg, setOptimizedSvg] = useState('')
  const [isOptimized, setIsOptimized] = useState(false)
  const [optimizationLevel, setOptimizationLevel] = useState<'conservative' | 'balanced' | 'aggressive' | 'maximum'>('balanced')
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [showJsxExport, setShowJsxExport] = useState(false)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const debouncedInputSvg = useDebounce(inputSvg, 300)

  const handleSvgChange = useCallback((svg: string) => {
    setInputSvg(svg)
    setError(null)
    setOptimizedSvg('')
  }, [])

  const validationResult = useMemo(() => debouncedInputSvg.trim() ? validateSvgAdvanced(debouncedInputSvg) : null, [debouncedInputSvg])
  const safeSvg = useMemo(() => {
    if (!validationResult?.isValid) return ''
    try { return prepareSvg(debouncedInputSvg) } catch { return '' }
  }, [debouncedInputSvg, validationResult])

  useEffect(() => {
    let cancelled = false
    setOptimizedSvg('')
    if (!safeSvg || !isOptimized) {
      setIsOptimizing(false)
      return
    }
    setIsOptimizing(true)
    optimizeSvg(safeSvg, optimizationLevel)
      .then(result => { if (!cancelled) setOptimizedSvg(result) })
      .catch(() => { if (!cancelled) setError('Optimization failed. Turn optimization off to use the cleaned original.') })
      .finally(() => { if (!cancelled) setIsOptimizing(false) })
    return () => { cancelled = true }
  }, [safeSvg, isOptimized, optimizationLevel])

  const activeSvg = inputSvg === debouncedInputSvg ? (isOptimized ? optimizedSvg : safeSvg) : ''
  const output = useMemo(() => activeSvg ? {
    urlEncoded: urlEncodeSvg(activeSvg), base64: base64EncodeSvg(activeSvg), jsx: convertToJsx(activeSvg),
  } : { urlEncoded: '', base64: '', jsx: '' }, [activeSvg])
  const originalSize = new Blob([inputSvg]).size
  const optimizedSize = new Blob([activeSvg]).size
  const fileStats = activeSvg ? { originalSize, optimizedSize, reduction: originalSize ? ((originalSize - optimizedSize) / originalSize) * 100 : 0 } : undefined
  const visibleError = error || (inputSvg === debouncedInputSvg && validationResult && !validationResult.isValid ? validationResult.error : null)

  const handleExport = async (format: string, options: { format: string; width: number; height: number; backgroundColor: string; quality?: number }) => {
    if (!activeSvg) return
    setIsExporting(true)
    try {
      if (format.startsWith('image-')) await exportToImage(activeSvg, { ...options, format: format.replace('image-', '') })
      else if (format.startsWith('icon-')) {
        const size = parseInt(format.replace('icon-', ''), 10)
        await exportToImage(activeSvg, { ...options, width: size, height: size, format: 'png' })
      } else if (format.startsWith('responsive-')) await exportToImage(activeSvg, { ...options, format: 'png' })
      else if (format === 'pdf') await exportToPdf(activeSvg, options)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Export failed. Try another format.')
    } finally { setIsExporting(false) }
  }

  return (
    <div className="space-y-4">
      {visibleError && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{visibleError}</AlertDescription></Alert>}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <SvgInputArea value={inputSvg} onChange={handleSvgChange} footer={
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Switch id="optimize-svg" checked={isOptimized} onCheckedChange={setIsOptimized} />
            <label htmlFor="optimize-svg">Optimize SVG</label>
            {isOptimizing && <span role="status" className="text-muted-foreground">Optimizing…</span>}
            {isOptimized && fileStats && <span className="text-xs text-muted-foreground">{optimizedSize.toLocaleString()} bytes · {Math.abs(fileStats.reduction).toFixed(1)}% {fileStats.reduction >= 0 ? 'smaller' : 'larger'}</span>}
          </div>
        } />
        <OutputTabs urlEncoded={output.urlEncoded} base64={output.base64} jsx={output.jsx} svgString={activeSvg} onOpenJsxModal={() => setShowJsxExport(true)}>
          <SvgPreview compact svgString={activeSvg} originalSvg={safeSvg} isOptimized={isOptimized} onSvgChange={handleSvgChange} />
        </OutputTabs>
      </div>
      {!activeSvg && <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-xs leading-6 text-muted-foreground sm:text-sm"><ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" /><p>SVG processing stays in your browser.<span className="hidden xl:inline"> Active content and external references are removed from the output.</span></p></div>}
      {activeSvg && <details className="workbench-options group rounded-xl border border-border bg-card">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm font-medium"><span className="flex items-center gap-3 text-muted-foreground"><ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />SVG processing stays in your browser.</span><span className="flex items-center gap-2">More options<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></span></summary>
        <div className="grid gap-4 p-4 pt-0 lg:grid-cols-2">
          <ExportFormats onExport={handleExport} hasSvg={!!activeSvg} onOpenJsxModal={() => setShowJsxExport(true)} />
          <SvgPreview svgString={activeSvg} originalSvg={safeSvg} isOptimized={isOptimized} onSvgChange={handleSvgChange} />
          <OptionsPanel isOptimized={isOptimized} optimizationLevel={optimizationLevel} onOptimizedChange={setIsOptimized} onOptimizationLevelChange={setOptimizationLevel} isOptimizing={isOptimizing} />
          <SvgStats validation={validationResult || undefined} fileStats={fileStats} isOptimized={isOptimized} />
          <ResponsiveSvgBuilder svgContent={activeSvg} />
          <SvgAnimationEditor svgContent={activeSvg} />
        </div>
      </details>}
      {isExporting && <p role="status" className="text-sm text-muted-foreground">Exporting…</p>}
      {showJsxExport && activeSvg && <JsxExportModal svgString={activeSvg} onClose={() => setShowJsxExport(false)} />}
    </div>
  )
}
