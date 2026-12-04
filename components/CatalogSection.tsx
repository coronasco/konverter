import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getToolById, toolGroups } from '@/lib/tool-catalog'
import { ToolIcon } from './StudioShell'

const descriptions: Record<string, string> = { 'svg-converter': 'SVG, CSS, Base64 and React', 'svg-icon-pack-generator': 'React, Vue and SVG sprite', 'favicon-generator': 'App icons and a web manifest', 'design-token-generator': 'CSS, JSON and Tailwind', 'color-generator': 'Colors extracted from your images', 'json-formatter': 'Format, validate and convert to YAML', 'css-minifier': 'Smaller CSS with intact behavior', 'base64-converter': 'Text and binary conversions', 'password-generator': 'Generate locally with secure randomness', 'qr-generator': 'Static QR codes in SVG and PNG', 'url-shortener': 'Short links through TinyURL', 'time-tracker': 'Sessions, projects and CSV exports' }
export default function CatalogSection({ filter }: { filter?: 'svg' | 'frontend' }) {
  return <section className="content-section" id="all-tools" aria-labelledby="catalog-heading"><div className="section-heading"><div><h2 id="catalog-heading">A precise tool for every step.</h2><p>Twelve focused tools. Ready when you are.</p></div></div><div className="catalog-columns">{toolGroups.map(group => {
    const tools = group.ids.map(id => getToolById(id)!).filter(t => !filter || t.category === filter)
    return tools.length > 0 && <div className="catalog-column" key={group.title}><h3>{group.title}</h3><div className="catalog-rows">{tools.map(tool => <Link className="catalog-row" key={tool.id} href={tool.href}><ToolIcon id={tool.id} size={20}/><div><strong>{tool.shortName}</strong><span>{descriptions[tool.id]}</span></div><ArrowUpRight size={16} className="catalog-arrow"/></Link>)}</div></div>
  })}</div></section>
}
