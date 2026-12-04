import CatalogSection from '@/components/CatalogSection'
import { pageMetadata } from '@/lib/metadata'
export const metadata = pageMetadata('/svg-tools', 'SVG & Asset Tools', 'Convert SVG, build React and Vue icon packs, and create favicon and PWA assets. Local browser workflows with real downloads.')
export default function Page() { return <><header className="tool-heading"><h1>SVG files. Ready for your next build.</h1><p>Optimize a drawing, make a reusable icon library, or package a complete set of app icons.</p></header><CatalogSection filter="svg"/></> }
