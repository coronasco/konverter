export async function optimizeSvgMarkup(source: string, precision?: number) {
  const { optimize } = await import('svgo/browser')
  const plugins: import('svgo').Config['plugins'] = ['removeComments', 'removeMetadata', 'removeEditorsNSData', 'cleanupAttrs', 'convertColors', 'sortAttrs']
  if (precision !== undefined) {
    if (!Number.isInteger(precision) || precision < 1 || precision > 8) throw new Error('Precision must be between 1 and 8 decimal places.')
    plugins.push({ name: 'cleanupNumericValues', params: { floatPrecision: precision } }, { name: 'convertPathData', params: { floatPrecision: precision } })
  }
  return optimize(source, { plugins, multipass: false }).data
}
