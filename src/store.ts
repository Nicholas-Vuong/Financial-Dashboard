import { useMemo } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { buildSeed } from './data/seed'
import { buildExpenses } from './lib/analytics'
import { monthKey, periodRange, previousRange, today } from './lib/dates'
import { money, money2, moneyCompact, uid } from './lib/format'
import type { Bill, CategoryId, CreditCard, FinanceData, InvestmentAccount, Paycheck, PeriodKey, Transaction } from './types'

// Storage can be blocked (private windows, sandboxed previews); the app must still run.
const memory = new Map<string, string>()
const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return memory.get(k) ?? null
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      memory.set(k, v)
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k)
    } catch {
      memory.delete(k)
    }
  },
}

interface Store extends FinanceData {
  profileName: string
  period: PeriodKey
  hideAmounts: boolean
  isDemo: boolean

  setPeriod: (p: PeriodKey) => void
  toggleHide: () => void
  setProfileName: (n: string) => void

  saveTransaction: (t: Omit<Transaction, 'id'> & { id?: string }) => void
  deleteTransaction: (id: string) => void
  savePaycheck: (p: Omit<Paycheck, 'id'> & { id?: string }) => void
  deletePaycheck: (id: string) => void
  saveAccount: (a: Omit<InvestmentAccount, 'id' | 'history'> & { id?: string }) => void
  deleteAccount: (id: string) => void
  saveBill: (b: Omit<Bill, 'id' | 'paid' | 'startMonth'> & { id?: string }) => void
  deleteBill: (id: string) => void
  toggleBillPaid: (id: string, month: string) => void
  setBudget: (c: CategoryId, amount: number) => void
  setBudgets: (b: FinanceData['budgets']) => void
  saveCard: (c: Omit<CreditCard, 'id'> & { id?: string }) => void
  toggleCard: (id: string) => void
  removeCard: (id: string) => void

  resetDemo: () => void
  clearAll: () => void
  importData: (d: FinanceData) => void
}

const byDateDesc = <T extends { date: string }>(xs: T[]) => [...xs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
const upsert = <T extends { id: string }>(xs: T[], x: T) => (xs.some((y) => y.id === x.id) ? xs.map((y) => (y.id === x.id ? x : y)) : [x, ...xs])

export const useStore = create<Store>()(
  persist(
    (set) => ({
      ...buildSeed(),
      profileName: 'Alex Morgan',
      period: new Date().getDate() <= 5 ? 'last-month' : 'this-month',
      hideAmounts: false,
      isDemo: true,

      setPeriod: (period) => set({ period }),
      toggleHide: () => set((s) => ({ hideAmounts: !s.hideAmounts })),
      setProfileName: (profileName) => set({ profileName }),

      saveTransaction: (t) => set((s) => ({ transactions: byDateDesc(upsert(s.transactions, { ...t, id: t.id ?? uid() })) })),
      deleteTransaction: (id) => set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) })),

      savePaycheck: (p) => set((s) => ({ paychecks: byDateDesc(upsert(s.paychecks, { ...p, id: p.id ?? uid() })) })),
      deletePaycheck: (id) => set((s) => ({ paychecks: s.paychecks.filter((p) => p.id !== id) })),

      saveAccount: (a) =>
        set((s) => {
          const month = monthKey(today())
          const prev = s.accounts.find((x) => x.id === a.id)
          const snapshot = { month, value: a.value, debt: a.debt }
          const history = prev ? [...prev.history.filter((h) => h.month !== month), snapshot] : [snapshot]
          const next: InvestmentAccount = { ...a, id: a.id ?? uid(), history }
          return { accounts: prev ? s.accounts.map((x) => (x.id === next.id ? next : x)) : [...s.accounts, next] }
        }),
      deleteAccount: (id) => set((s) => ({ accounts: s.accounts.filter((a) => a.id !== id) })),

      saveBill: (b) =>
        set((s) => {
          const prev = s.bills.find((x) => x.id === b.id)
          const next: Bill = { ...b, id: b.id ?? uid(), paid: prev?.paid ?? [], startMonth: prev?.startMonth ?? monthKey(today()) }
          return { bills: prev ? s.bills.map((x) => (x.id === next.id ? next : x)) : [...s.bills, next] }
        }),
      deleteBill: (id) => set((s) => ({ bills: s.bills.filter((b) => b.id !== id) })),
      toggleBillPaid: (id, month) =>
        set((s) => ({
          bills: s.bills.map((b) => (b.id !== id ? b : { ...b, paid: b.paid.includes(month) ? b.paid.filter((m) => m !== month) : [...b.paid, month] })),
        })),

      setBudget: (c, amount) => set((s) => ({ budgets: { ...s.budgets, [c]: Math.max(0, amount) } })),
      setBudgets: (budgets) => set({ budgets }),

      saveCard: (c) => set((s) => ({ cards: c.id && s.cards.some((x) => x.id === c.id) ? s.cards.map((x) => (x.id === c.id ? ({ ...c, id: x.id } as CreditCard) : x)) : [...s.cards, { ...c, id: uid() }] })),
      toggleCard: (id) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, active: !c.active } : c)) })),
      removeCard: (id) => set((s) => ({ cards: s.cards.filter((c) => c.id !== id) })),

      resetDemo: () => set({ ...buildSeed(), isDemo: true }),
      clearAll: () => set({ paychecks: [], transactions: [], accounts: [], bills: [], budgets: {}, cards: [], isDemo: false }),
      importData: (d) => set({ ...d, isDemo: false }),
    }),
    {
      name: 'amethyst-finance-v1',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ paychecks, transactions, accounts, bills, budgets, cards, profileName, period, hideAmounts, isDemo }) => ({
        paychecks,
        transactions,
        accounts,
        bills,
        budgets,
        cards,
        profileName,
        period,
        hideAmounts,
        isDemo,
      }),
    },
  ),
)

/** Card transactions and paid bills as one expense list. */
export function useExpenses() {
  const transactions = useStore((s) => s.transactions)
  const bills = useStore((s) => s.bills)
  return useMemo(() => buildExpenses(transactions, bills), [transactions, bills])
}

/** The globally selected date window and the comparison window before it. */
export function usePeriod() {
  const period = useStore((s) => s.period)
  return useMemo(() => ({ period, range: periodRange(period), prev: previousRange(period) }), [period])
}

const MASK = '••••'

/** Money formatters that respect the "hide amounts" privacy toggle. */
export function useMoney() {
  const hidden = useStore((s) => s.hideAmounts)
  return useMemo(
    () => ({
      hidden,
      m: (n: number) => (hidden ? MASK : money(n)),
      m2: (n: number) => (hidden ? MASK : money2(n)),
      mc: (n: number) => (hidden ? MASK : moneyCompact(n)),
    }),
    [hidden],
  )
}

// ── Transient UI state (not persisted) ──────────────────────────────────────

export type ModalState =
  | { type: 'transaction'; item?: Transaction }
  | { type: 'paycheck'; item?: Paycheck }
  | { type: 'bill'; item?: Bill }
  | { type: 'account'; item?: InvestmentAccount }
  | { type: 'card'; item?: CreditCard }
  | null

interface UI {
  modal: ModalState
  toast: string | null
  open: (m: ModalState) => void
  close: () => void
  notify: (msg: string) => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useUI = create<UI>((set) => ({
  modal: null,
  toast: null,
  open: (modal) => set({ modal }),
  close: () => set({ modal: null }),
  notify: (toast) => {
    clearTimeout(toastTimer)
    set({ toast })
    toastTimer = setTimeout(() => set({ toast: null }), 2600)
  },
}))
