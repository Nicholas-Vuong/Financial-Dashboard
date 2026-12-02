import { ArrowDownRight, ArrowUpRight, Check, Minus, X, type LucideIcon } from 'lucide-react'
import { motion, useDragControls } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { clamp } from '../lib/format'
import { CAT, SERIES_OTHER } from '../lib/meta'
import type { CategoryId } from '../types'

export const cn = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ')

// ── Surfaces ────────────────────────────────────────────────────────────────

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
  flush,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  /** Drop body padding (for tables that run edge to edge). */
  flush?: boolean
}) {
  return (
    <section className={cn('panel min-w-0', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-5">
          <div className="min-w-0">
            {title && <h2 className="font-display text-[15px] font-semibold tracking-tight text-fg">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[13px] text-fg-3">{subtitle}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={flush ? 'pt-4' : 'p-5'}>{children}</div>
    </section>
  )
}

// ── Buttons ─────────────────────────────────────────────────────────────────

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary:
    'text-on-accent font-semibold bg-[linear-gradient(135deg,#b8935b,#d0af7c)] shadow-[0_8px_24px_-12px_rgb(195_160_106/0.5),inset_0_1px_0_rgb(255_255_255/0.28)] hover:brightness-105 active:brightness-95',
  secondary: 'text-fg bg-well border border-line hover:bg-surface-2 hover:border-line-strong',
  ghost: 'text-fg-2 hover:text-fg hover:bg-white/5',
  danger: 'text-down bg-down/10 border border-down/25 hover:bg-down/15',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        'press inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-medium disabled:opacity-40',
        size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-10 px-3.5 text-sm',
        VARIANTS[variant],
        className,
      )}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2.2} />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn('press inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg text-fg-3 hover:bg-white/6 hover:text-fg', className)}
    >
      <Icon size={16} />
    </button>
  )
}

// ── Small indicators ────────────────────────────────────────────────────────

type Tone = 'neutral' | 'accent' | 'up' | 'down' | 'warn'
const TONES: Record<Tone, string> = {
  neutral: 'bg-white/6 text-fg-2 border-white/8',
  accent: 'bg-accent/12 text-accent-soft border-accent/25',
  up: 'bg-up/10 text-up border-up/25',
  down: 'bg-down/10 text-down border-down/25',
  warn: 'bg-warn/10 text-warn border-warn/25',
}

export function Badge({ tone = 'neutral', icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4', TONES[tone])}>
      {Icon && <Icon size={11} strokeWidth={2.5} />}
      {children}
    </span>
  )
}

/**
 * Period-over-period change. `goodWhen` says which direction is good news, so a
 * drop in spending reads green and a drop in income reads red.
 */
export function Delta({ value, goodWhen = 'up', suffix }: { value: number | null; goodWhen?: 'up' | 'down'; suffix?: string }) {
  // A change above 1,000% means the earlier window was all but empty, so the comparison says nothing.
  if (value === null || !isFinite(value) || Math.abs(value) > 10) return <span className="text-xs text-fg-3">No prior data</span>
  const flat = Math.abs(value) < 0.0005
  const good = flat ? null : value > 0 === (goodWhen === 'up')
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className={cn('num inline-flex items-center gap-0.5 font-medium', good === null ? 'text-fg-2' : good ? 'text-up' : 'text-down')}>
        <Icon size={13} strokeWidth={2.5} />
        {Math.abs(value * 100).toFixed(1)}%
      </span>
      {suffix && <span className="text-fg-3">{suffix}</span>}
    </span>
  )
}

export interface StatItem {
  label: string
  value: ReactNode
  note?: ReactNode
}

/** A page's headline figures in one quiet band instead of a row of separate cards. */
export function StatStrip({ items }: { items: StatItem[] }) {
  return (
    <dl className={cn('panel grid grid-cols-1 divide-y divide-line-soft sm:divide-x sm:divide-y-0', items.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0 px-5 py-4">
          <dt className="truncate text-[13px] text-fg-3">{i.label}</dt>
          <dd className="num mt-1 truncate font-display text-2xl font-semibold tracking-tight text-fg">{i.value}</dd>
          {i.note && <div className="mt-1 truncate text-xs text-fg-3">{i.note}</div>}
        </div>
      ))}
    </dl>
  )
}

export function Progress({ value, max, tone }: { value: number; max: number; tone?: 'accent' | 'warn' | 'down' }) {
  const ratio = max > 0 ? value / max : 0
  const auto = ratio > 1 ? 'down' : ratio > 0.85 ? 'warn' : 'accent'
  const t = tone ?? auto
  const fill = t === 'down' ? 'bg-down' : t === 'warn' ? 'bg-warn' : 'bg-[linear-gradient(90deg,#b8935b,#d9bc8e)]'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/7" role="progressbar" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('bar-fill h-full w-full origin-left rounded-full transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]', fill)} style={{ transform: `scaleX(${clamp(ratio, 0, 1)})` }} />
    </div>
  )
}

// ── Controls ────────────────────────────────────────────────────────────────

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  label,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  size?: 'sm' | 'md'
  label?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null)
  const [moved, setMoved] = useState(false)
  const index = options.findIndex((o) => o.value === value)

  // The highlight is one element that slides between options, so a change reads as movement, not a swap.
  useLayoutEffect(() => {
    const el = root.current?.querySelectorAll<HTMLElement>('[role="radio"]')[index]
    if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth })
  }, [index, options.length])
  useEffect(() => {
    const el = root.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const b = el.querySelectorAll<HTMLElement>('[role="radio"]')[index]
      if (b) setPill({ x: b.offsetLeft, w: b.offsetWidth })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [index])

  return (
    <div ref={root} role="radiogroup" aria-label={label} className="relative inline-flex max-w-full self-start overflow-x-auto rounded-[11px] border border-line bg-well p-0.5">
      {pill && (
        <span
          aria-hidden
          className={cn('slide-pill pointer-events-none absolute left-0 top-0.5 rounded-[9px] bg-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.22)]', size === 'sm' ? 'h-7' : 'h-8')}
          style={{ width: pill.w, transform: `translateX(${pill.x}px)`, transition: moved ? 'transform 220ms var(--ease-in-out), width 220ms var(--ease-in-out)' : 'none' }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => {
            setMoved(true)
            onChange(o.value)
          }}
          className={cn(
            'relative whitespace-nowrap rounded-[9px] font-medium transition-colors duration-150',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
            o.value === value ? 'text-on-accent' : 'text-fg-2 hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, icon: Icon, children, dot }: { active?: boolean; onClick?: () => void; icon?: LucideIcon; children: ReactNode; dot?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'press inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium',
        active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-well text-fg-2 hover:border-line-strong hover:text-fg',
      )}
    >
      {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
      {Icon && <Icon size={14} className={active ? 'text-on-accent' : 'text-fg-3'} />}
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150 disabled:opacity-40',
        checked ? 'border-accent/60 bg-[linear-gradient(135deg,#b8935b,#d0af7c)]' : 'border-line-strong bg-well',
      )}
    >
      <span className="knob absolute left-[3px] top-[3px] grid h-4 w-4 place-items-center rounded-full bg-fg shadow transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ transform: `translateX(${checked ? 20 : 0}px)` }}>
        {checked && <Check size={10} strokeWidth={3.5} className="text-accent-strong" />}
      </span>
    </button>
  )
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-xs font-medium text-fg-2">{label}</span>
      {children}
      {hint && <span className="text-xs text-fg-3">{hint}</span>}
    </label>
  )
}

// ── Modal ───────────────────────────────────────────────────────────────────

/** Strong ease-out for anything entering or leaving; the drawer curve for sheets. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as const

export function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

/**
 * A dialog on desktop, a bottom sheet on phones. Render it inside <AnimatePresence>
 * so it can leave as well as enter. The sheet can be dragged down by its handle and
 * dismisses on distance or on a quick flick.
 */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const titleId = useId()
  const phone = useMedia('(max-width: 639px)')
  const drag = useDragControls()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9),0_0_0_1px_rgb(195_160_106/0.08)] sm:rounded-3xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
        // The sheet rises by its own height; the dialog scales from the center, since it has no trigger to grow from.
        initial={phone ? { y: '100%' } : { opacity: 0, scale: 0.96 }}
        animate={phone ? { y: 0 } : { opacity: 1, scale: 1 }}
        exit={phone ? { y: '100%', transition: { duration: 0.28, ease: EASE_DRAWER } } : { opacity: 0, scale: 0.98, transition: { duration: 0.16, ease: EASE_OUT } }}
        transition={phone ? { duration: 0.45, ease: EASE_DRAWER } : { duration: 0.24, ease: EASE_OUT }}
        drag={phone ? 'y' : false}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        // Follows the finger 1:1 on the way down; resists, rather than stops, on the way up.
        dragElastic={{ top: 0.06, bottom: 1 }}
        // A released sheet that is not dismissed returns quickly and without wobble.
        dragTransition={{ bounceStiffness: 520, bounceDamping: 42 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || (info.offset.y > 12 && info.velocity.y > 420)) onClose()
        }}
      >
        <div className="grid touch-none place-items-center pb-1 pt-2.5 sm:hidden" style={{ cursor: 'grab' }} onPointerDown={(e) => drag.start(e)}>
          <span className="h-1 w-9 rounded-full bg-white/20" />
        </div>
        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-6 pb-4 pt-2 sm:pt-4">
          <div>
            <h2 id={titleId} className="font-display text-base font-semibold tracking-tight">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-fg-3">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft px-6 py-4">{footer}</footer>}
      </motion.div>
    </motion.div>
  )
}

/**
 * A destructive action that needs a deliberate hold instead of a second dialog.
 * A red copy of the label is revealed left to right while held; letting go early snaps it back.
 */
export function HoldButton({ onConfirm, icon: Icon, children, holdMs = 1500 }: { onConfirm: () => void; icon?: LucideIcon; children: ReactNode; holdMs?: number }) {
  const [holding, setHolding] = useState(false)
  const label = (
    <>
      {Icon && <Icon size={16} strokeWidth={2.2} />}
      {children}
    </>
  )
  return (
    <button
      type="button"
      className="press relative inline-flex h-10 shrink-0 select-none items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-[10px] border border-down/25 bg-down/10 px-3.5 text-sm font-medium text-down hover:bg-down/15"
      style={{ touchAction: 'none', WebkitTouchCallout: 'none' } as CSSProperties}
      onPointerDown={() => setHolding(true)}
      onPointerUp={() => setHolding(false)}
      onPointerLeave={() => setHolding(false)}
      onPointerCancel={() => setHolding(false)}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && setHolding(true)}
      onKeyUp={() => setHolding(false)}
      onBlur={() => setHolding(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
      <span
        aria-hidden
        data-holding={holding}
        className="hold-fill absolute inset-0 flex items-center justify-center gap-1.5 bg-down text-[#1a0508]"
        style={{ '--hold': `${holdMs}ms` } as CSSProperties}
        onTransitionEnd={(e) => {
          if (e.propertyName === 'clip-path' && holding) {
            setHolding(false)
            onConfirm()
          }
        }}
      >
        {label}
      </span>
    </button>
  )
}

// ── Domain bits ─────────────────────────────────────────────────────────────

export function CategoryIcon({ id, size = 34 }: { id: CategoryId; size?: number }) {
  const c = CAT[id]
  const color = c.color ?? SERIES_OTHER
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[10px] text-fg"
      style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 20%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 34%, transparent)` }}
    >
      <c.icon size={size * 0.46} />
    </span>
  )
}

export function Dot({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />
}

/** Legend: colored mark beside ink-colored text, so identity never rides on color alone. */
export function Legend({ items }: { items: { label: string; color: string; value?: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-xs text-fg-2">
          <Dot color={i.color} />
          {i.label}
          {i.value !== undefined && <span className="num text-fg">{i.value}</span>}
        </li>
      ))}
    </ul>
  )
}

export interface RankRow {
  key: string
  label: ReactNode
  value: number
  sub?: ReactNode
  lead?: ReactNode
  display?: ReactNode
}

/** Ranked horizontal bars: one hue, value labelled at the end of each row. */
export function RankBars({
  rows,
  format,
  selected,
  onSelect,
  color = 'linear-gradient(90deg,#b8935b,#d0af7c)',
}: {
  rows: RankRow[]
  format: (n: number) => string
  selected?: string | null
  onSelect?: (key: string) => void
  color?: string
}) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value))
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((r) => {
        const inner = (
          <>
            {r.lead}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] text-fg">{r.label}</span>
                <span className="num shrink-0 text-[13px] font-medium text-fg">{r.display ?? format(r.value)}</span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/6">
                <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (Math.max(0, r.value) / max) * 100)}%`, background: color }} />
              </div>
              {r.sub && <div className="mt-1 text-xs text-fg-3">{r.sub}</div>}
            </div>
          </>
        )
        const cls = cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-150', selected === r.key && 'bg-accent/10 ring-1 ring-accent/30')
        return (
          <li key={r.key}>
            {onSelect ? (
              <button type="button" aria-pressed={selected === r.key} onClick={() => onSelect(r.key)} className={cn(cls, 'hover:bg-white/4')}>
                {inner}
              </button>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Part-to-whole strip with 2px surface gaps between segments. */
export function SegBar({ segments, height = 12 }: { segments: { key: string; label: string; value: number; color: string }[]; height?: number }) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0) || 1
  return (
    <div className="flex w-full gap-0.5 overflow-hidden rounded-full" style={{ height }} role="img" aria-label={segments.map((s) => `${s.label} ${Math.round((s.value / total) * 100)}%`).join(', ')}>
      {segments
        .filter((s) => s.value > 0)
        .map((s) => (
          <div key={s.key} title={`${s.label} · ${Math.round((s.value / total) * 100)}%`} style={{ width: `${(s.value / total) * 100}%`, background: s.color, minWidth: 3 }} />
        ))}
    </div>
  )
}

export function Empty({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="stagger flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-accent">
        <Icon size={22} />
      </span>
      <div style={{ '--delay': '60ms' } as CSSProperties}>
        <p className="font-display text-[15px] font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] text-fg-3">{body}</p>
      </div>
      {action && <div style={{ '--delay': '110ms' } as CSSProperties}>{action}</div>}
    </div>
  )
}
