'use client'
import { useState } from 'react'
import { Search } from 'lucide-react'
import ToolCard from '@/components/ToolCard'
import { toolCatalog } from '@/lib/tool-catalog'

export default function ToolDirectory() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const tools = toolCatalog.filter(tool => tool.status !== 'coming-soon' && (category === 'all' || tool.category === category) && `${tool.name} ${tool.summary} ${tool.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="space-y-5">
    <div className="relative">
      <Search aria-hidden="true" className="absolute left-4 top-4 h-5 w-5 text-primary" />
      <label htmlFor="tool-search" className="sr-only">Search tools</label>
      <input id="tool-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search tools…" className="h-14 w-full rounded-xl border border-border bg-white pl-12 pr-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
    </div>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tools by category">
      {[['all', 'All tools'], ['svg', 'SVG & images'], ['frontend', 'Code & utilities']].map(([value, label]) => <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)} className={`rounded-lg px-4 py-2 text-sm font-medium ${category === value ? 'bg-primary text-white' : 'bg-white text-muted-foreground hover:bg-accent'}`}>{label}</button>)}
    </div>
    <p className="sr-only" role="status">{tools.length} tools found</p>
    {tools.length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{tools.map(tool => <ToolCard key={tool.id} tool={tool} />)}</div> : <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center"><p className="font-medium">No tools match “{query}”.</p><button className="mt-3 text-sm text-primary underline" onClick={() => { setQuery(''); setCategory('all') }}>Show all tools</button></div>}
  </div>
}
