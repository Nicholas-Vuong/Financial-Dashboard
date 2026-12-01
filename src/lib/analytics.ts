import type { Bill, CategoryId, CreditCard, Expense, InvestmentAccount, Paycheck, RewardCategory, Transaction } from '../types'
import { addMonths, daysBetween, daysInMonth, inRange, monthEnd, monthKey, today } from './dates'
import { CAT, CATEGORIES } from './meta'

const pad = (n: number) => String(n).padStart(2, '0')

// ── Bills ───────────────────────────────────────────────────────────────────

/** Whether a bill falls due in a given month, respecting its frequency. */
export function billDueIn(bill: Bill, month: string): boolean {
  if (month < bill.startMonth) return false
  if (bill.frequency === 'monthly') return true
  const interval = bill.frequency === 'quarterly' ? 3 : 12
  const m = +month.slice(5, 7)
  return (((m - bill.anchorMonth) % interval) + interval) % interval === 0
}

export const billDueDate = (bill: Bill, month: string) => `${month}-${pad(Math.min(bill.dueDay, daysInMonth(month)))}`

export type BillStatus = 'paid' | 'overdue' | 'due-soon' | 'upcoming'

export interface BillOccurrence {
  bill: Bill
  month: string
  date: string
  status: BillStatus
}

export function billStatus(bill: Bill, month: string, ref: string = today()): BillStatus {
  if (bill.paid.includes(month)) return 'paid'
  const date = billDueDate(bill, month)
  if (date < ref) return 'overdue'
  const soon = new Date(+ref.slice(0, 4), +ref.slice(5, 7) - 1, +ref.slice(8, 10) + 7)
  const soonIso = `${soon.getFullYear()}-${pad(soon.getMonth() + 1)}-${pad(soon.getDate())}`
  return date <= soonIso ? 'due-soon' : 'upcoming'
}

/** Every occurrence of every active bill across the given months. */
export function billOccurrences(bills: Bill[], months: string[], ref: string = today()): BillOccurrence[] {
  const out: BillOccurrence[] = []
  for (const bill of bills) {
    if (!bill.active) continue
    for (const month of months) {
      if (billDueIn(bill, month)) out.push({ bill, month, date: billDueDate(bill, month), status: billStatus(bill, month, ref) })
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** Unpaid occurrences from last month through next month: what still needs attention. */
export function outstandingBills(bills: Bill[], ref: string = today()): BillOccurrence[] {
  const mk = monthKey(ref)
  return billOccurrences(bills, [addMonths(mk, -1), mk, addMonths(mk, 1)], ref).filter((o) => o.status !== 'paid')
}

/** A bill's cost spread evenly per month. */
export const billMonthly = (bill: Bill) => (bill.frequency === 'monthly' ? bill.amount : bill.frequency === 'quarterly' ? bill.amount / 3 : bill.amount / 12)

// ── Unified spending ────────────────────────────────────────────────────────

/** Card transactions plus paid bills, as one list of expenses. */
export function buildExpenses(transactions: Transaction[], bills: Bill[]): Expense[] {
  const out: Expense[] = transactions.map((t) => ({ id: t.id, date: t.date, label: t.merchant, category: t.category, amount: t.amount, source: 'card', cardId: t.cardId }))
  for (const bill of bills) {
    for (const month of bill.paid) {
      if (billDueIn(bill, month)) out.push({ id: `${bill.id}:${month}`, date: billDueDate(bill, month), label: bill.name, category: bill.category, amount: bill.amount, source: 'bill' })
    }
  }
  return out
}

export const total = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0)

export function byCategory(expenses: Expense[]): { id: CategoryId; value: number; count: number }[] {
  const map = new Map<CategoryId, { value: number; count: number }>()
  for (const e of expenses) {
    const cur = map.get(e.category) ?? { value: 0, count: 0 }
    cur.value += e.amount
    cur.count += 1
    map.set(e.category, cur)
  }
  return [...map.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.value - a.value)
}

export function byKey<T>(xs: T[], key: (x: T) => string, val: (x: T) => number): { key: string; value: number; count: number }[] {
  const map = new Map<string, { value: number; count: number }>()
  for (const x of xs) {
    const k = key(x)
    const cur = map.get(k) ?? { value: 0, count: 0 }
    cur.value += val(x)
    cur.count += 1
    map.set(k, cur)
  }
  return [...map.entries()].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.value - a.value)
}

export interface MonthFlow {
  month: string
  income: number
  gross: number
  spending: number
  net: number
  rate: number
}

/** Take-home pay against spending, month by month. */
export function monthlyFlow(months: string[], paychecks: Paycheck[], expenses: Expense[]): MonthFlow[] {
  const inc = new Map<string, number>()
  const gross = new Map<string, number>()
  const spend = new Map<string, number>()
  for (const p of paychecks) {
    const m = monthKey(p.date)
    inc.set(m, (inc.get(m) ?? 0) + p.net)
    gross.set(m, (gross.get(m) ?? 0) + p.gross)
  }
  for (const e of expenses) {
    const m = monthKey(e.date)
    spend.set(m, (spend.get(m) ?? 0) + e.amount)
  }
  return months.map((month) => {
    const income = inc.get(month) ?? 0
    const spending = spend.get(month) ?? 0
    return { month, income, gross: gross.get(month) ?? 0, spending, net: income - spending, rate: income > 0 ? (income - spending) / income : 0 }
  })
}

/** Spending per month split into the color-carrying categories plus "rest". */
export function monthlyByCategory(months: string[], expenses: Expense[]): Record<string, number | string>[] {
  const rows = new Map<string, Record<string, number | string>>(months.map((m) => [m, { month: m }]))
  for (const e of expenses) {
    const row = rows.get(monthKey(e.date))
    if (!row) continue
    const key = CAT[e.category].color ? e.category : 'rest'
    row[key] = ((row[key] as number) ?? 0) + e.amount
  }
  return [...rows.values()]
}

export const SERIES_CATEGORIES = CATEGORIES.filter((c) => c.color)

// ── Investments ─────────────────────────────────────────────────────────────

export const equity = (a: { value: number; debt: number }) => a.value - a.debt

/** An account's balance on a date, interpolated between the recorded snapshots around it. */
export function balanceAt(a: InvestmentAccount, date: string): { value: number; debt: number } | null {
  const h = a.history
  if (!h.length || date < h[0].date) return null
  const last = h[h.length - 1]
  if (date >= last.date) return last
  let lo = 0
  let hi = h.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (h[mid].date <= date) lo = mid
    else hi = mid
  }
  const p = h[lo]
  const n = h[hi]
  const t = daysBetween(p.date, date) / Math.max(1, daysBetween(p.date, n.date))
  return { value: p.value + (n.value - p.value) * t, debt: p.debt + (n.debt - p.debt) * t }
}

export type WorthRow = Record<string, number | string> & { date: string; total: number; assets: number; debt: number }

/** Net worth on a date: total, assets, debt and equity per account type. */
export function worthAt(accounts: InvestmentAccount[], date: string): WorthRow {
  const row: WorthRow = { date, total: 0, assets: 0, debt: 0 }
  for (const a of accounts) {
    const snap = balanceAt(a, date)
    if (!snap) continue
    const eq = snap.value - snap.debt
    row[a.type] = ((row[a.type] as number) ?? 0) + eq
    row.total += eq
    row.assets += snap.value
    row.debt += snap.debt
  }
  return row
}

/** Net worth at the end of each month (today for the current month). */
export function netWorthSeries(accounts: InvestmentAccount[], months: string[]): WorthRow[] {
  return months.map((month) => ({ ...worthAt(accounts, monthEnd(month)), month }))
}

/** Net worth for each of the given days. */
export const netWorthDaily = (accounts: InvestmentAccount[], days: string[]): WorthRow[] => days.map((d) => worthAt(accounts, d))

// ── Card rewards ────────────────────────────────────────────────────────────

/** Dollar value of rewards per $1 spent in a criterion. */
export const returnRate = (card: CreditCard, cat: RewardCategory) => (card.rates[cat] * card.centsPerPoint) / 100

export function bestCard(cards: CreditCard[], cat: RewardCategory): CreditCard | undefined {
  return [...cards].sort((a, b) => returnRate(b, cat) - returnRate(a, cat) || a.annualFee - b.annualFee)[0]
}

export interface RewardRow {
  cat: RewardCategory
  spend: number
  earned: number
  best?: CreditCard
  potential: number
}

/**
 * For card spending in a window: what was earned with the cards actually used,
 * and what the best active card per criterion would have earned.
 */
export function rewardAnalysis(transactions: Transaction[], cards: CreditCard[]): RewardRow[] {
  const byId = new Map(cards.map((c) => [c.id, c]))
  const active = cards.filter((c) => c.active)
  const rows = new Map<RewardCategory, RewardRow>()
  for (const t of transactions) {
    const cat = CAT[t.category].reward
    const row = rows.get(cat) ?? { cat, spend: 0, earned: 0, best: bestCard(active, cat), potential: 0 }
    const used = byId.get(t.cardId)
    row.spend += t.amount
    if (used) row.earned += t.amount * returnRate(used, cat)
    if (row.best) row.potential += t.amount * returnRate(row.best, cat)
    rows.set(cat, row)
  }
  return [...rows.values()].sort((a, b) => b.spend - a.spend)
}

/** Estimated yearly reward value of a single card if it took all spending in `spendByCat`, net of its fee. */
export function cardAnnualValue(card: CreditCard, spendByCat: Partial<Record<RewardCategory, number>>, annualize: number) {
  let gross = 0
  for (const [cat, amt] of Object.entries(spendByCat) as [RewardCategory, number][]) gross += amt * returnRate(card, cat)
  gross *= annualize
  return { gross, net: gross - card.annualFee }
}

export const delta = (cur: number, prev: number) => (prev === 0 ? null : (cur - prev) / Math.abs(prev))

export const filterRange = <T extends { date: string }>(xs: T[], r: { start: string; end: string }) => xs.filter((x) => inRange(x.date, r))
