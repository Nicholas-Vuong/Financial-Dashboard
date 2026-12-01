import {
  ArrowLeftRight,
  Banknote,
  CalendarClock,
  Check,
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
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ModalHost } from './components/forms'
import { Button, EASE_DRAWER, EASE_OUT, IconButton, Segmented, cn } from './components/ui'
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

interface Route {
  id: string
  label: string
  blurb: string
  icon: LucideIcon
  page: () => React.ReactNode
  /** Whether the page responds to the global date-range control. */
  usesPeriod?: boolean
  /** Reached from the profile chip rather than the main list. */
  hidden?: boolean
}

const ROUTES: Route[] = [
  { id: 'overview', label: 'Overview', blurb: 'Where your money stands today', icon: LayoutDashboard, page: Overview, usesPeriod: true },
  { id: 'transactions', label: 'Transactions', blurb: 'Every card purchase, searchable and filterable', icon: ArrowLeftRight, page: Transactions, usesPeriod: true },
  { id: 'income', label: 'Income', blurb: 'Paychecks, withholdings and take-home pay', icon: Banknote, page: Income, usesPeriod: true },
  { id: 'bills', label: 'Bills', blurb: 'What is due, what is paid, what is on autopay', icon: CalendarClock, page: Bills },
  { id: 'budget', label: 'Budget', blurb: 'Limits by category and how each month is tracking', icon: Target, page: Budget },
  { id: 'investments', label: 'Investments', blurb: 'Retirement, brokerage, property and everything else you own', icon: TrendingUp, page: Investments },
  { id: 'cards', label: 'Cards', blurb: 'Your wallet, compared and optimized', icon: CreditCard, page: Cards, usesPeriod: true },
  { id: 'analytics', label: 'Analytics', blurb: 'Trends across cash flow, spending, income and net worth', icon: ChartNoAxesCombined, page: Analytics, usesPeriod: true },
  { id: 'preferences', label: 'Preferences', blurb: 'Profile, privacy and your data', icon: SlidersHorizontal, page: Preferences, hidden: true },
]

const routeFromHash = () => ROUTES.find((r) => r.id === window.location.hash.slice(1)) ?? ROUTES[0]

export function navigate(id: string) {
  window.location.hash = id
}

function Sidebar({ current, onNavigate }: { current: string; onNavigate?: () => void }) {
  const name = useStore((s) => s.profileName)
  const isDemo = useStore((s) => s.isDemo)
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
      <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Primary">
        <ul className="flex flex-col gap-0.5">
          {ROUTES.filter((r) => !r.hidden).map((r) => {
            const active = r.id === current
            return (
              <li key={r.id}>
                <a
                  href={`#${r.id}`}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn('press flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium', active ? 'bg-accent/12 text-fg shadow-[inset_0_0_0_1px_rgb(157_123_255/0.22)]' : 'text-fg-2 hover:bg-white/4 hover:text-fg')}
                >
                  <r.icon size={17} className={active ? 'text-accent-soft' : 'text-fg-3'} />
                  {r.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
      <a
        href="#preferences"
        onClick={onNavigate}
        aria-current={current === 'preferences' ? 'page' : undefined}
        className={cn('press flex items-center gap-3 rounded-2xl border bg-surface p-3', current === 'preferences' ? 'border-accent/40' : 'border-line hover:border-[#37314f]')}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-deep text-xs font-semibold text-accent-soft">{initials || '··'}</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium">{name || 'Your profile'}</span>
          <span className="block truncate text-xs text-fg-3">{isDemo ? 'Sample data' : 'Preferences'}</span>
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
      <AnimatePresence>
        {open && (
        <motion.div
          role="menu"
          // Grows out of the Add button at its top-right corner, and leaves faster than it arrived.
          style={{ transformOrigin: 'top right' }}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12, ease: EASE_OUT } }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.95)]">
          {ADD_ITEMS.map((i) => (
            <button
              key={i.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                openModal(i.modal)
              }}
              className="press flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-accent/10"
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
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function PeriodControl() {
  const period = useStore((s) => s.period)
  const setPeriod = useStore((s) => s.setPeriod)
  return <Segmented label="Date range" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.short }))} />
}

export default function App() {
  const [route, setRoute] = useState(routeFromHash)
  const [drawer, setDrawer] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // The opening entrance plays for the first page only; later page changes just fade.
  const [firstLoad, setFirstLoad] = useState(true)
  const hidden = useStore((s) => s.hideAmounts)
  const toggleHide = useStore((s) => s.toggleHide)
  const toast = useUI((u) => u.toast)
  const modalOpen = useUI((u) => u.modal !== null)
  const main = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onHash = () => {
      setFirstLoad(false)
      setRoute(routeFromHash())
      main.current?.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const Page = route.page
  return (
    // reducedMotion="user": with reduced motion on, Motion keeps fades and drops movement.
    <MotionConfig reducedMotion="user">
      <div className="app-bg h-full overflow-hidden">
        <div className="shell flex h-full" data-pushed={modalOpen}>
          <aside className="hidden w-60 shrink-0 border-r border-line-soft bg-black/25 lg:block">
            <Sidebar current={route.id} />
          </aside>

          <div ref={main} className="min-w-0 flex-1 overflow-y-auto" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 6)}>
            <header className="topbar sticky top-0 z-30 bg-bg/40 backdrop-blur-xl" data-scrolled={scrolled}>
              <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
                <IconButton icon={Menu} label="Open menu" className="lg:hidden" onClick={() => setDrawer(true)} />
                <div className="min-w-0 flex-1">
                  <h1 className="truncate font-display text-xl font-semibold tracking-tight">{route.label}</h1>
                  <p className="hidden truncate text-[13px] text-fg-3 md:block">{route.blurb}</p>
                </div>
                {route.usesPeriod && (
                  <div className="hidden md:block">
                    <PeriodControl />
                  </div>
                )}
                <IconButton icon={hidden ? EyeOff : Eye} label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden} onClick={toggleHide} className="h-10 w-10 border border-line bg-surface" />
                <AddMenu />
              </div>
              {route.usesPeriod && (
                <div className="flex px-4 pb-3 sm:px-6 md:hidden">
                  <PeriodControl />
                </div>
              )}
            </header>
            <main key={route.id} className={cn('mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8', firstLoad ? 'first-load' : 'enter-page')}>
              <Page />
            </main>
          </div>
        </div>

        <AnimatePresence>
          {drawer && (
            <motion.div
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              onMouseDown={(e) => e.target === e.currentTarget && setDrawer(false)}
            >
              {/* Slides in from the left edge and leaves the same way. */}
              <motion.div
                className="relative h-full w-64 border-r border-line bg-bg"
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%', transition: { duration: 0.24, ease: EASE_DRAWER } }}
                transition={{ duration: 0.36, ease: EASE_DRAWER }}
              >
                <div className="absolute right-3 top-5">
                  <IconButton icon={X} label="Close menu" onClick={() => setDrawer(false)} />
                </div>
                <Sidebar current={route.id} onNavigate={() => setDrawer(false)} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <ModalHost />

        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
          <AnimatePresence>
            {toast && (
              // Rises from the bottom edge and returns to it, a little slower than the rest of the UI.
              <motion.div
                key="toast"
                initial={{ opacity: 0, y: '100%' }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: '60%', transition: { duration: 0.2, ease: 'easeOut' } }}
                transition={{ duration: 0.4, ease: 'easeInOut' }}
                className="flex items-center gap-2 rounded-full border border-accent/30 bg-surface-2 py-2 pl-2.5 pr-4 text-[13px] font-medium shadow-[0_20px_60px_-10px_rgb(0_0_0/0.9)]"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-up/15 text-up">
                  <Check size={12} strokeWidth={3} />
                </span>
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}
