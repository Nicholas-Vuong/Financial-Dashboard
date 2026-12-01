import { Wifi } from 'lucide-react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import type { PointerEvent } from 'react'
import { CARD_THEMES } from '../lib/meta'
import type { CreditCard } from '../types'
import { cn } from './ui'

// Slightly under-damped: the card settles with a hint of life rather than snapping to the pointer.
const SPRING = { stiffness: 220, damping: 22, mass: 0.6 }

/**
 * An abstract card face: gradient, name and last four. No issuer artwork.
 * With `interactive`, the card leans toward a mouse pointer and a sheen follows it. The motion
 * is decorative, so it runs through springs instead of tracking the pointer directly, is skipped
 * for touch and reduced motion, and never applies to an inactive card.
 */
export function CardFace({ card, className, interactive }: { card: Pick<CreditCard, 'name' | 'issuer' | 'network' | 'last4' | 'theme' | 'active'>; className?: string; interactive?: boolean }) {
  const theme = CARD_THEMES[card.theme] ?? CARD_THEMES[0]
  const reduce = useReducedMotion()
  const live = interactive && card.active && !reduce

  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const lit = useMotionValue(0)
  const rotateX = useSpring(useTransform(py, [0, 1], [7, -7]), SPRING)
  const rotateY = useSpring(useTransform(px, [0, 1], [-9, 9]), SPRING)
  const sheenX = useSpring(useTransform(px, [0, 1], [0, 100]), SPRING)
  const sheenY = useSpring(useTransform(py, [0, 1], [0, 100]), SPRING)
  const sheenOpacity = useSpring(lit, SPRING)
  const sheen = useMotionTemplate`radial-gradient(220px circle at ${sheenX}% ${sheenY}%, rgb(255 255 255 / 0.28), transparent 62%)`

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!live || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
    lit.set(1)
  }
  const rest = () => {
    px.set(0.5)
    py.set(0.5)
    lit.set(0)
  }

  return (
    <div style={{ perspective: 900 }} onPointerMove={move} onPointerLeave={rest}>
      <motion.div
        className={cn('relative aspect-[1.586] w-full overflow-hidden rounded-2xl p-4', !card.active && 'opacity-45 grayscale-[0.7]', className)}
        style={{
          rotateX: live ? rotateX : 0,
          rotateY: live ? rotateY : 0,
          background: theme.bg,
          color: theme.ink,
          boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 0 0 1px rgb(255 255 255 / 0.08), 0 18px 40px -22px rgb(124 77 255 / 0.7)',
          transition: 'opacity 300ms ease, filter 300ms ease',
        }}
      >
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/12 blur-2xl" />
        {live && <motion.div aria-hidden className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: sheen, opacity: sheenOpacity }} />}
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
      </motion.div>
    </div>
  )
}

export function CardSwatch({ theme, className }: { theme: number; className?: string }) {
  return <span className={cn('inline-block h-6 w-9 shrink-0 rounded-[5px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]', className)} style={{ background: (CARD_THEMES[theme] ?? CARD_THEMES[0]).bg }} />
}
