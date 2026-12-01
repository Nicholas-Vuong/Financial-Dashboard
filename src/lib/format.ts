const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Whole dollars — for totals and headline figures. */
export const money = (n: number) => usd0.format(Math.round(n))
/** Dollars and cents — for individual line items. */
export const money2 = (n: number) => usd2.format(n)

/** Compact axis/tile form: $850, $12.4K, $1.24M. */
export function moneyCompact(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`
  if (a >= 10_000) return `${sign}$${(a / 1000).toFixed(a >= 100_000 ? 0 : 1)}K`
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(1)}K`
  return `${sign}$${Math.round(a)}`
}

export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`
export const signedPct = (n: number, digits = 1) => `${n >= 0 ? '+' : ''}${(n * 100).toFixed(digits)}%`
export const num = (n: number, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits })

/** "3x" / "1.5x" for points, "3%" for cash back. */
export const rate = (n: number, unit: 'points' | 'miles' | 'cash') => (unit === 'cash' ? `${+n.toFixed(2)}%` : `${+n.toFixed(2)}x`)

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
