import type { PeriodKey } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s: string) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) || 1)
export const today = () => iso(new Date())
export const monthKey = (s: string | Date) => (typeof s === 'string' ? s.slice(0, 7) : `${s.getFullYear()}-${pad(s.getMonth() + 1)}`)
export const daysInMonth = (key: string) => new Date(+key.slice(0, 4), +key.slice(5, 7), 0).getDate()

export function addMonths(key: string, n: number): string {
  const d = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1 + n, 1)
  return monthKey(d)
}

export function addDays(date: string, n: number): string {
  const d = parse(date)
  d.setDate(d.getDate() + n)
  return iso(d)
}

export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000)

/** The last `n` month keys ending with the month of `end`, oldest first. */
export function lastMonths(n: number, end: string = today()): string[] {
  const last = monthKey(end)
  return Array.from({ length: n }, (_, i) => addMonths(last, i - (n - 1)))
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const monthShort = (key: string) => MONTHS[+key.slice(5, 7) - 1]
export const monthLabel = (key: string) => `${MONTHS[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`
export const monthLong = (key: string) => `${MONTHS_LONG[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`
export const fmtDate = (s: string) => `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}`
export const fmtDateFull = (s: string) => `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}, ${s.slice(0, 4)}`
export const weekday = (s: string) => parse(s).getDay()

export function relativeDay(date: string, ref: string = today()): string {
  const d = daysBetween(ref, date)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1 && d < 15) return `In ${d} days`
  if (d < -1 && d > -15) return `${-d} days ago`
  return fmtDate(date)
}

/** `relativeDay` for mid-sentence use: "in 3 days", "tomorrow", but "Nov 12" keeps its capital. */
export function relativeDayInline(date: string, ref: string = today()): string {
  const r = relativeDay(date, ref)
  return Math.abs(daysBetween(ref, date)) < 15 ? r.toLowerCase() : r
}

export interface DateRange {
  start: string
  end: string
  label: string
}

export const PERIODS: { key: PeriodKey; label: string; short: string }[] = [
  { key: 'this-month', label: 'This month', short: 'This month' },
  { key: 'last-month', label: 'Last month', short: 'Last month' },
  { key: '3m', label: 'Last 3 months', short: '3M' },
  { key: '6m', label: 'Last 6 months', short: '6M' },
  { key: '12m', label: 'Last 12 months', short: '1Y' },
]

export function periodRange(key: PeriodKey, ref: string = today()): DateRange {
  const mk = monthKey(ref)
  const label = PERIODS.find((p) => p.key === key)!.label
  switch (key) {
    case 'this-month':
      return { start: `${mk}-01`, end: ref, label }
    case 'last-month': {
      const prev = addMonths(mk, -1)
      return { start: `${prev}-01`, end: `${prev}-${pad(daysInMonth(prev))}`, label }
    }
    case '3m':
      return { start: `${addMonths(mk, -2)}-01`, end: ref, label }
    case '6m':
      return { start: `${addMonths(mk, -5)}-01`, end: ref, label }
    case '12m':
      return { start: `${addMonths(mk, -11)}-01`, end: ref, label }
  }
}

/** The equally long window immediately before `range`, for period-over-period deltas. */
export function previousRange(key: PeriodKey, ref: string = today()): DateRange {
  const mk = monthKey(ref)
  const day = +ref.slice(8, 10)
  const clampDay = (m: string) => `${m}-${pad(Math.min(day, daysInMonth(m)))}`
  switch (key) {
    case 'this-month': {
      const prev = addMonths(mk, -1)
      return { start: `${prev}-01`, end: clampDay(prev), label: 'vs same days last month' }
    }
    case 'last-month': {
      const prev = addMonths(mk, -2)
      return { start: `${prev}-01`, end: `${prev}-${pad(daysInMonth(prev))}`, label: 'vs month before' }
    }
    case '3m':
      return { start: `${addMonths(mk, -5)}-01`, end: clampDay(addMonths(mk, -3)), label: 'vs prior 3 months' }
    case '6m':
      return { start: `${addMonths(mk, -11)}-01`, end: clampDay(addMonths(mk, -6)), label: 'vs prior 6 months' }
    case '12m':
      return { start: `${addMonths(mk, -23)}-01`, end: clampDay(addMonths(mk, -12)), label: 'vs prior 12 months' }
  }
}

export const inRange = (date: string, r: { start: string; end: string }) => date >= r.start && date <= r.end

/** Month keys touched by a range, oldest first. */
export function monthsInRange(r: { start: string; end: string }): string[] {
  const out: string[] = []
  let m = monthKey(r.start)
  const last = monthKey(r.end)
  while (m <= last) {
    out.push(m)
    m = addMonths(m, 1)
  }
  return out
}

/**
 * Months to plot for a trend chart: the range itself, widened to at least `min`
 * months (ending at the range's end) so short ranges still read as a trend.
 */
export function trendMonths(r: { start: string; end: string }, min = 6): string[] {
  const ms = monthsInRange(r)
  return ms.length >= min ? ms : lastMonths(min, r.end)
}

/** Every day from `start` to `end`, inclusive. */
export function eachDay(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}

/** The last day of a month, capped at `ref` so the current month ends today. */
export function monthEnd(key: string, ref: string = today()): string {
  const end = `${key}-${String(daysInMonth(key)).padStart(2, '0')}`
  return end > ref ? ref : end
}
