import Link from 'next/link'
import CoffeeButton from '@/components/CoffeeButton'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

const navigation = [{ href: '/tools', label: 'All tools' }, { href: '/svg-tools', label: 'SVG tools' }, { href: '/blog', label: 'Guides' }]
export default function Header() {
  return <header className="border-b border-border bg-white">
    <div className="site-container flex h-[72px] items-center justify-between gap-3">
      <Link href="/" aria-label="Konverter home" className="flex items-center gap-3 text-2xl font-bold tracking-tight">
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-xl font-bold text-white">K</span><span className="hidden sm:inline">Konverter</span>
      </Link>
      <nav aria-label="Main navigation" className="hidden items-center gap-8 text-sm font-medium lg:flex">
        {navigation.map(item => <Link key={item.href} href={item.href} className="py-3 hover:text-primary">{item.label}</Link>)}
      </nav>
      <div className="flex items-center gap-3"><CoffeeButton /><div className="lg:hidden"><DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Open navigation menu"><Menu /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {navigation.map(item => <DropdownMenuItem key={item.href} asChild><Link className="py-3" href={item.href}>{item.label}</Link></DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu></div></div>
    </div>
  </header>
}
