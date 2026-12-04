import Link from 'next/link'
import Image from 'next/image'
import CoffeeButton from '@/components/CoffeeButton'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

const navigation = [{ href: '/tools', label: 'All tools' }, { href: '/svg-tools', label: 'SVG tools' }, { href: '/blog', label: 'Guides' }]
export default function Header() {
  return <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
    <div className="site-container flex h-20 items-center justify-between gap-3">
      <Link href="/" aria-label="Konverter home" className="flex items-center gap-3 text-2xl font-bold md:text-[28px] tracking-tight">
        <Image src="/konverter_logo.svg" alt="" width={42} height={42} className="h-10 w-10 rounded-lg ring-1 ring-primary/20" /><span className="hidden sm:inline">Konverter</span>
      </Link>
      <nav aria-label="Main navigation" className="hidden items-center gap-9 text-sm font-semibold lg:flex">
        {navigation.map(item => <Link key={item.href} href={item.href} className="py-3 text-muted-foreground hover:text-primary">{item.label}</Link>)}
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
