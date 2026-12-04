import CatalogSection from '@/components/CatalogSection'
import { pageMetadata } from '@/lib/metadata'
export const metadata = pageMetadata('/frontend-tools', 'Frontend & Developer Tools', 'Format JSON, minify CSS, build design tokens, encode files and work with useful browser utilities. Discover all twelve Konverter tools.')
export default function Page() { return <><header className="tool-heading"><h1>Small tools. Real work, done.</h1><p>Clean up a payload, prepare an asset, generate a code or keep a record of your time.</p></header><CatalogSection/></> }
