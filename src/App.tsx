import {
  ArrowLeftRight,
  Banknote,
  CalendarClock,
  ChartNoAxesCombined,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  Gem,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Plus,
  Receipt,
  SlidersHorizontal,
  Target,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ModalHost } from './components/forms'
import { Button, IconButton, Segmented, cn } from './components/ui'
import { PERIODS } from './lib/dates'
import Analytics from './pages/Analytics'
import Bills from './pages/Bills'
import Budget from './pages/Budget'
import Cards from './pages/Cards'
import Income from './pages/Income'
import Investments from './pages/Investments'
import Overview from './pages/Overview'
import Preferences from './pages/Preferences'
import Transactions from './pages/Transactions'
import { useStore, useUI, type ModalState } from './store'
import type { PeriodKey } from './types'

interface Route {
  id: string
  label: string
  blurb: string
  icon: LucideIcon
  group: string
  page: () => React.ReactNode
  /** Whether the page responds to the global date-range control. */
  usesPeriod?: boolean
}

const ROUTES: Route[] = [
  { id: 'overview', label: 'Overview', blurb: 'Where your money stands today', icon: LayoutDashboard, group: 'Home', page: Overview, usesPeriod: true },
  { id: 'transactions', label: 'Transactions', blurb: 'Every card purchase, searchable and filterable', icon: ArrowLeftRight, group: 'Money', page: Transactions, usesPeriod: true },
  { id: 'income', label: 'Income', blurb: 'Paychecks, withholdings and take-home pay', icon: Banknote, group: 'Money', page: Income, usesPeriod: true },
  { id: 'bills', label: 'Bills', blurb: 'What is due, what is paid, what is on autopay', icon: CalendarClock, group: 'Money', page: Bills },
  { id: 'budget', label: 'Budget', blurb: 'Limits by category and how each month is tracking', icon: Target, group: 'Money', page: Budget },
  { id: 'investments', label: 'Investments', blurb: 'Retirement, brokerage, property and everything else you own', icon: TrendingUp, group: 'Wealth', page: Investments },
  { id: 'cards', label: 'Cards', blurb: 'Your wallet, compared and optimized', icon: CreditCard, group: 'Wealth', page: Cards, usesPeriod: true },
  { id: 'analytics', label: 'Analytics', blurb: 'Trends across cash flow, spending, income and net worth', icon: ChartNoAxesCombined, group: 'Insights', page: Analytics, usesPeriod: true },
  { id: 'preferences', label: 'Preferences', blurb: 'Profile, privacy and your data', icon: SlidersHorizontal, group: 'Insights', page: Preferences },
]

const routeFromHash = () => ROUTES.find((r) => r.id === window.location.hash.slice(1)) ?? ROUTES[0]

export function navigate(id: string) {
  window.location.hash = id
}

function Sidebar({ current, onNavigate }: { current: string; onNavigate?: () => void }) {
  const name = useStore((s) => s.profileName)
  const isDemo = useStore((s) => s.isDemo)
  const groups = [...new Set(ROUTES.map((r) => r.group))]
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-5">
      <a href="#overview" onClick={onNavigate} className="flex items-center gap-2.5 px-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[linear-gradient(135deg,#7c4dff,#c9b8ff)] text-white shadow-[0_8px_24px_-8px_rgb(124_77_255/0.9)]">
          <Gem size={18} strokeWidth={2.2} />
        </span>
        <span className="font-display text-[17px] font-semibold tracking-tight">Amethyst</span>
      </a>
      <nav className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto" aria-label="Primary">
        {groups.map((g) => (
          <div key={g}>
            <p className="eyebrow mb-1.5 px-3">{g}</p>
            <ul className="flex flex-col gap-0.5">
              {ROUTES.filter((r) => r.group === g).map((r) => {
                const active = r.id === current
                return (
                  <li key={r.id}>
                    <a
                      href={`#${r.id}`}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition',
                        active ? 'bg-accent/12 text-fg shadow-[inset_0_0_0_1px_rgb(157_123_255/0.22)]' : 'text-fg-2 hover:bg-white/4 hover:text-fg',
                      )}
                    >
                      <r.icon size={17} className={active ? 'text-accent-soft' : 'text-fg-3'} />
                      {r.label}
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <a href="#preferences" onClick={onNavigate} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-[#37314f]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-deep text-xs font-semibold text-accent-soft">{initials || '··'}</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium">{name || 'Your profile'}</span>
          <span className="block truncate text-xs text-fg-3">{isDemo ? 'Sample data' : 'Stored on this device'}</span>
        </span>
      </a>
    </div>
  )
}

const ADD_ITEMS: { label: string; hint: string; icon: LucideIcon; modal: NonNullable<ModalState> }[] = [
  { label: 'Transaction', hint: 'A card purchase or refund', icon: Receipt, modal: { type: 'transaction' } },
  { label: 'Paycheck', hint: 'Gross pay and withholdings', icon: Banknote, modal: { type: 'paycheck' } },
  { label: 'Bill', hint: 'A recurring payment', icon: CalendarClock, modal: { type: 'bill' } },
  { label: 'Investment account', hint: '401(k), Roth, property…', icon: PiggyBank, modal: { type: 'account' } },
  { label: 'Credit card', hint: 'Add a card to your wallet', icon: CreditCard, modal: { type: 'card' } },
]

function AddMenu() {
  const [open, setOpen] = useState(false)
  const openModal = useUI((u) => u.open)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <Button variant="primary" icon={Plus} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="hidden sm:inline">Add</span>
        <ChevronDown size={14} className="hidden opacity-80 sm:block" />
      </Button>
      {open && (
        <div role="menu" className="animate-pop absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.95)]">
          {ADD_ITEMS.map((i) => (
            <button
              key={i.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                openModal(i.modal)
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-accent/10"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent-soft">
                <i.icon size={15} />
              </span>
              <span>
                <span className="block text-[13px] font-medium">{i.label}</span>
                <span className="block text-xs text-fg-3">{i.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PeriodControl({ compact }: { compact?: boolean }) {
  const period = useStore((s) => s.period)
  const setPeriod = useStore((s) => s.setPeriod)
  if (compact) return <Segmented size="sm" label="Date range" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.short }))} />
  return (
    <>
      <div className="hidden xl:block">
        <Segmented label="Date range" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
      </div>
      <select aria-label="Date range" className="field hidden w-auto sm:block xl:hidden" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
        {PERIODS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
    </>
  )
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash)
  const [drawer, setDrawer] = useState(false)
  const hidden = useStore((s) => s.hideAmounts)
  const toggleHide = useStore((s) => s.toggleHide)
  const toast = useUI((u) => u.toast)
  const main = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash())
      main.current?.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const Page = route.page
  return (
    <div className="app-bg flex h-full">
      <aside className="hidden w-60 shrink-0 border-r border-line-soft bg-black/25 lg:block">
        <Sidebar current={route.id} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <div className="animate-rise h-full w-64 border-r border-line bg-bg">
            <div className="absolute left-[13.5rem] top-5">
              <IconButton icon={X} label="Close menu" onClick={() => setDrawer(false)} />
            </div>
            <Sidebar current={route.id} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div ref={main} className="min-w-0 flex-1 overflow-y-auto">
        <header className="sticky top-0 z-30 border-b border-line-soft bg-bg/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <IconButton icon={Menu} label="Open menu" className="lg:hidden" onClick={() => setDrawer(true)} />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-xl font-semibold tracking-tight">{route.label}</h1>
              <p className="hidden truncate text-[13px] text-fg-3 md:block">{route.blurb}</p>
            </div>
            {route.usesPeriod && <PeriodControl />}
            <IconButton icon={hidden ? EyeOff : Eye} label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden} onClick={toggleHide} className="h-10 w-10 border border-line bg-surface" />
            <AddMenu />
          </div>
          {route.usesPeriod && (
            <div className="flex px-4 pb-3 sm:hidden">
              <PeriodControl compact />
            </div>
          )}
        </header>
        <main key={route.id} className="animate-rise mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Page />
        </main>
      </div>

      <ModalHost />
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        {toast && <div className="animate-pop rounded-full border border-accent/30 bg-surface-2 px-4 py-2 text-[13px] font-medium shadow-[0_20px_60px_-10px_rgb(0_0_0/0.9)]">{toast}</div>}
      </div>
    </div>
  )
}
