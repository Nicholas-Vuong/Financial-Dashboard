import { Wifi } from 'lucide-react'
import { CARD_THEMES } from '../lib/meta'
import type { CreditCard } from '../types'
import { cn } from './ui'

/** An abstract card face — gradient, name and last four. No issuer artwork. */
export function CardFace({ card, className }: { card: Pick<CreditCard, 'name' | 'issuer' | 'network' | 'last4' | 'theme' | 'active'>; className?: string }) {
  const theme = CARD_THEMES[card.theme] ?? CARD_THEMES[0]
  return (
    <div
      className={cn('relative aspect-[1.586] w-full overflow-hidden rounded-2xl p-4 transition duration-300', !card.active && 'opacity-45 grayscale-[0.7]', className)}
      style={{ background: theme.bg, color: theme.ink, boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 0 0 1px rgb(255 255 255 / 0.08), 0 18px 40px -22px rgb(124 77 255 / 0.7)' }}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/12 blur-2xl" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium uppercase tracking-[0.12em] opacity-75">{card.issuer}</p>
            <p className="truncate font-display text-[15px] font-semibold leading-5">{card.name}</p>
          </div>
          <Wifi size={18} className="shrink-0 rotate-90 opacity-70" />
        </div>
        <div className="flex items-end justify-between gap-2">
          <p className="font-mono text-[13px] tracking-[0.18em] opacity-90">•••• {card.last4}</p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">{card.network}</p>
        </div>
      </div>
    </div>
  )
}

export function CardSwatch({ theme, className }: { theme: number; className?: string }) {
  return <span className={cn('inline-block h-6 w-9 shrink-0 rounded-[5px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]', className)} style={{ background: (CARD_THEMES[theme] ?? CARD_THEMES[0]).bg }} />
}
