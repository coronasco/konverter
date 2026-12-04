'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search, Sun, Moon, Menu, X, ArrowUpRight, Braces, Code2, Layers, Smartphone, Palette, Database, KeyRound, QrCode, Link2, Clock3, Shapes } from 'lucide-react'
import { toolCatalog, toolGroups, getRouteLabel } from '@/lib/tool-catalog'
import { trackEvent } from '@/lib/analytics'

const icons = { 'svg-converter': Code2, 'svg-icon-pack-generator': Shapes, 'favicon-generator': Smartphone, 'design-token-generator': Layers, 'color-generator': Palette, 'json-formatter': Braces, 'css-minifier': Code2, 'base64-converter': Database, 'password-generator': KeyRound, 'qr-generator': QrCode, 'url-shortener': Link2, 'time-tracker': Clock3 }
const shortLabels: Record<string, string> = { 'svg-icon-pack-generator': 'Icon Pack', 'favicon-generator': 'Favicon + PWA', 'design-token-generator': 'Design Tokens', 'color-generator': 'Color Palette', 'base64-converter': 'Base64', 'qr-generator': 'QR Generator' }

export function ToolIcon({ id, size = 18 }: { id: string; size?: number }) {
  const Icon = icons[id as keyof typeof icons] || Code2
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />
}

function ToolNavigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return <nav aria-label="All tools" className="tool-navigation">{toolGroups.map(group => <div className="nav-group" key={group.title}>
    <h2>{group.title}</h2>
    {group.ids.map(id => { const tool = toolCatalog.find(t => t.id === id)!; return <Link key={id} href={tool.href} className={`nav-item ${pathname === tool.href ? 'is-selected' : ''}`} aria-current={pathname === tool.href ? 'page' : undefined} onClick={onNavigate}><ToolIcon id={id} /><span>{shortLabels[id] || tool.shortName}</span></Link> })}
  </div>)}</nav>
}

export default function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const searchDialog = useRef<HTMLDialogElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const [dark, setDark] = useState(false)
  const lastTool = useRef('')
  const results = toolCatalog.filter(t => `${t.name} ${t.summary}`.toLowerCase().includes(query.toLowerCase()))
  const openSearch = () => { setQuery(''); setSelected(0); searchDialog.current?.showModal(); requestAnimationFrame(() => searchInput.current?.focus()) }
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark')
    const handler = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch() } }
    window.addEventListener('keydown', handler)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const followSystem = () => {
      let saved: string | null = null
      try { saved = localStorage.getItem('konverter-theme') || localStorage.getItem('theme') } catch { /* Use system preference. */ }
      if (saved === 'light' || saved === 'dark') return
      document.documentElement.dataset.theme = media.matches ? 'dark' : 'light'
      document.documentElement.classList.toggle('dark', media.matches)
      setDark(media.matches)
    }
    media.addEventListener('change', followSystem)
    return () => { window.removeEventListener('keydown', handler); media.removeEventListener('change', followSystem) }
  }, [])
  useEffect(() => {
    drawer.current?.close(); searchDialog.current?.close()
    const tool = toolCatalog.find(t => t.href === pathname)
    if (tool && lastTool.current !== pathname) trackEvent('tool_view', { tool_id: tool.id })
    lastTool.current = pathname
  }, [pathname])
  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    document.documentElement.classList.toggle('dark', next)
    try { localStorage.setItem('konverter-theme', next ? 'dark' : 'light') } catch { /* Theme still applies for this visit. */ }
  }
  return <>
    <a className="skip-link" href="#main-content">Skip to workspace</a>
    <header className="studio-header">
      <button className="icon-button mobile-menu" aria-label="Open tools menu" onClick={() => drawer.current?.showModal()}><Menu size={21} /></button>
      <Link href="/" className="wordmark" aria-label="Konverter home">Konverter<span className="brand-dot">.</span></Link>
      <button className="search-trigger" onClick={openSearch}><Search size={18} /><span>Find a tool</span><kbd>⌘ K</kbd></button>
      <nav className="header-links" aria-label="Resources"><Link href="/blog">Guides</Link><Link href="/support">Support</Link></nav>
      <button className="icon-button theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`} title={`Switch to ${dark ? 'light' : 'dark'} theme`}>{dark ? <Sun size={21} /> : <Moon size={21} />}</button>
    </header>
    <aside className="studio-sidebar"><ToolNavigation pathname={pathname} /><div className="sidebar-foot"><span className="tiny-mark" />Built for your browser</div></aside>
    <main id="main-content" className="studio-main" tabIndex={-1}>
      {pathname !== '/' && <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Konverter</Link><span aria-hidden="true">/</span><span>{getRouteLabel(pathname) || 'Guide'}</span></nav>}
      {children}
      <footer className="studio-footer"><span>Konverter — useful tools, open to everyone.</span><div><Link href="/privacy">Privacy</Link><button className="text-button" onClick={() => window.dispatchEvent(new Event('konverter:privacy'))}>Privacy choices</button><a href="https://github.com/coronasco/konverter" target="_blank" rel="noopener noreferrer">GitHub<ArrowUpRight size={13} /></a></div></footer>
    </main>
    <dialog ref={drawer} className="nav-drawer" aria-label="Tools menu" onClick={e => { if (e.target === e.currentTarget) drawer.current?.close() }}><div className="drawer-heading"><span className="wordmark">Konverter.</span><button className="icon-button" onClick={() => drawer.current?.close()} aria-label="Close tools menu"><X size={20} /></button></div><ToolNavigation pathname={pathname} onNavigate={() => drawer.current?.close()} /><div className="drawer-links"><Link href="/blog" onClick={() => drawer.current?.close()}>Guides</Link><Link href="/support" onClick={() => drawer.current?.close()}>Support</Link></div></dialog>
    <dialog ref={searchDialog} className="search-dialog" aria-labelledby="search-title" onClick={e => { if (e.target === e.currentTarget) searchDialog.current?.close() }}>
      <div className="search-dialog-heading"><h2 id="search-title">Find a tool</h2><button className="icon-button" onClick={() => searchDialog.current?.close()} aria-label="Close tool search"><X size={20} /></button></div>
      <div className="search-input-row"><Search size={20} /><input ref={searchInput} value={query} onChange={e => { setQuery(e.target.value); setSelected(0) }} placeholder="Try SVG, JSON, or QR…" aria-label="Search tools" aria-controls="tool-results" onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, results.length - 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) } if (e.key === 'Enter' && results[selected]) { e.preventDefault(); searchDialog.current?.querySelector<HTMLAnchorElement>(`[data-result="${selected}"]`)?.click() } }} /></div>
      <p className="sr-only" role="status">{results.length} matching tools</p>
      <div className="search-results" id="tool-results">{results.map((tool, i) => <Link data-result={i} href={tool.href} className={`search-result ${selected === i ? 'is-selected' : ''}`} key={tool.id} onClick={() => searchDialog.current?.close()} onMouseEnter={() => setSelected(i)}><ToolIcon id={tool.id} size={20} /><div><strong>{tool.shortName}</strong><span>{tool.summary}</span></div><ArrowUpRight size={16} /></Link>)}{!results.length && <p className="empty-message">No tools match “{query}”. Try a format or a shorter name.</p>}</div>
      <div className="search-hint">Arrow keys to choose · Enter to open · Esc to close</div>
    </dialog>
  </>
}
