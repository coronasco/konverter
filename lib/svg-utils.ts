import { processSvg, reactComponent, svgCss, svgDataUri } from './svg-engine'
export async function optimizeSvg(source: string, level: 'conservative' | 'balanced' | 'aggressive' | 'maximum' = 'balanced') {
  return (await processSvg(source, { optimize: true, ...(level === 'aggressive' ? { precision: 3 } : level === 'maximum' ? { precision: 2 } : {}) })).svg
}
export const urlEncodeSvg = svgCss
export const base64EncodeSvg = (source: string) => `background-image: url("${svgDataUri(source)}");`
export const convertToJsx = (source: string) => reactComponent(source, 'SvgIcon', true)
export const generateReactComponent = (source: string, name = 'SvgIcon') => reactComponent(source, name, true)
export { validateSvg, validateSvg as validateSvgAdvanced, sanitizeSvg } from './svg-validator'
export type { SVGValidationResult } from './svg-validator'
