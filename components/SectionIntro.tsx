import { cn } from '@/lib/utils'

interface SectionIntroProps {
  eyebrow?: string
  title: string
  description?: string
  align?: 'left' | 'center'
  className?: string
  as?: 'h1' | 'h2'
}

export default function SectionIntro({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
  as: Heading = 'h2',
}: SectionIntroProps) {
  const isCentered = align === 'center'

  return (
    <div
      className={cn(
        'space-y-4',
        isCentered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl',
        className
      )}
    >
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--brand-accent)]">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="section-title text-foreground">
        {title}
      </Heading>
      {description ? (
        <p className="text-base leading-7 text-muted-foreground md:text-lg">{description}</p>
      ) : null}
    </div>
  )
}
