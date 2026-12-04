import Link from 'next/link'
export default function NotFound() {
  return <section className="content-section"><header className="tool-heading"><h1>This page is not here.</h1><p>The address may be outdated. All twelve tools are available from the menu.</p></header><Link className="button button-primary" href="/">Open SVG Converter</Link> <Link className="button" href="/frontend-tools">Browse tools</Link></section>
}
