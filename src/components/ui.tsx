import { ArrowDownRight, ArrowUpRight, Check, Minus, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode } from 'react'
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
    'text-white bg-[linear-gradient(135deg,#7c4dff,#a983ff)] shadow-[0_8px_24px_-10px_rgb(124_77_255/0.9),inset_0_1px_0_rgb(255_255_255/0.25)] hover:brightness-110 active:brightness-95',
  secondary: 'text-fg bg-surface-2 border border-line hover:bg-surface-3 hover:border-[#37314f]',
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
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-medium transition disabled:opacity-40',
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
      className={cn('inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg text-fg-3 transition hover:bg-white/6 hover:text-fg', className)}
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
  if (value === null || !isFinite(value)) return <span className="text-xs text-fg-3">No prior data</span>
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

export function Stat({ label, value, children, icon: Icon }: { label: string; value: ReactNode; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="panel flex min-w-0 flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow truncate">{label}</span>
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <Icon size={14} />
          </span>
        )}
      </div>
      <div className="num font-display text-[22px] font-semibold leading-7 tracking-tight text-fg">{value}</div>
      {children && <div className="min-h-4 text-xs text-fg-3">{children}</div>}
    </div>
  )
}

export function Progress({ value, max, tone }: { value: number; max: number; tone?: 'accent' | 'warn' | 'down' }) {
  const ratio = max > 0 ? value / max : 0
  const auto = ratio > 1 ? 'down' : ratio > 0.85 ? 'warn' : 'accent'
  const t = tone ?? auto
  const fill = t === 'down' ? 'bg-down' : t === 'warn' ? 'bg-warn' : 'bg-[linear-gradient(90deg,#7c4dff,#b99bff)]'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/7" role="progressbar" aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', fill)} style={{ width: `${clamp(ratio, 0, 1) * 100}%` }} />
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
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full self-start overflow-x-auto rounded-[11px] border border-line bg-[#0b0a12] p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'whitespace-nowrap rounded-[9px] font-medium transition',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
            o.value === value ? 'bg-surface-3 text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]' : 'text-fg-3 hover:text-fg',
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
        'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition',
        active ? 'border-accent/50 bg-accent/15 text-fg' : 'border-line bg-surface text-fg-2 hover:border-[#37314f] hover:text-fg',
      )}
    >
      {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
      {Icon && <Icon size={14} className={active ? 'text-accent-soft' : 'text-fg-3'} />}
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
        'relative h-6 w-11 shrink-0 rounded-full border transition disabled:opacity-40',
        checked ? 'border-accent/60 bg-[linear-gradient(135deg,#7c4dff,#a983ff)]' : 'border-line bg-surface-3',
      )}
    >
      <span className={cn('absolute top-[3px] grid h-4 w-4 place-items-center rounded-full bg-white shadow transition-[left]', checked ? 'left-[23px]' : 'left-[3px]')}>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'animate-pop flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-[0_40px_120px_-20px_rgb(0_0_0/0.9),0_0_0_1px_rgb(157_123_255/0.08)] sm:rounded-3xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-6 py-4">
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
      </div>
    </div>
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
  color = 'linear-gradient(90deg,#7c4dff,#a983ff)',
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
        const cls = cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition', selected === r.key && 'bg-accent/10 ring-1 ring-accent/30')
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
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-accent">
        <Icon size={22} />
      </span>
      <div>
        <p className="font-display text-[15px] font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] text-fg-3">{body}</p>
      </div>
      {action}
    </div>
  )
}
