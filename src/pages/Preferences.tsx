import { Copy, Download, EyeOff, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Field, Panel, Toggle } from '../components/ui'
import { today } from '../lib/dates'
import { useStore, useUI } from '../store'
import type { FinanceData } from '../types'

const KEYS = ['paychecks', 'transactions', 'accounts', 'bills', 'cards'] as const

export default function Preferences() {
  const s = useStore()
  const notify = useUI((u) => u.notify)
  const file = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)
  const [error, setError] = useState('')

  const snapshot = (): FinanceData => ({ paychecks: s.paychecks, transactions: s.transactions, accounts: s.accounts, bills: s.bills, budgets: s.budgets, cards: s.cards })

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `amethyst-backup-${today()}.json`
    a.click()
    URL.revokeObjectURL(url)
    notify('Backup downloaded')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot()))
      notify('Backup copied to clipboard')
    } catch {
      setError('Copying was blocked by the browser. Use Download instead.')
    }
  }
  const restore = async (f: File) => {
    setError('')
    try {
      const data = JSON.parse(await f.text()) as Partial<FinanceData>
      if (!KEYS.every((k) => Array.isArray(data[k]))) throw new Error('shape')
      s.importData({ budgets: {}, ...data } as FinanceData)
      notify('Backup restored')
    } catch {
      setError('That file is not an Amethyst backup. Choose a .json file exported from this page.')
    }
  }

  return (
    <div className="grid max-w-4xl grid-cols-1 gap-6">
      <Panel title="Profile" subtitle="Shown in the sidebar">
        <Field label="Display name" className="max-w-sm">
          <input id="pref-name" className="field" value={s.profileName} onChange={(e) => s.setProfileName(e.target.value)} />
        </Field>
      </Panel>

      <Panel title="Privacy">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <EyeOff size={16} />
            </span>
            <div>
              <p className="text-sm font-medium">Hide amounts</p>
              <p className="text-[13px] text-fg-3">Masks every dollar figure, for when someone is looking over your shoulder. Also on the eye button in the top bar.</p>
            </div>
          </div>
          <Toggle checked={s.hideAmounts} onChange={s.toggleHide} label="Hide amounts" />
        </div>
      </Panel>

      <Panel title="Your data" subtitle="Everything is stored in this browser only. Nothing is sent to a server, and no bank is connected.">
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(
              [
                ['Transactions', s.transactions.length],
                ['Paychecks', s.paychecks.length],
                ['Accounts', s.accounts.length],
                ['Bills', s.bills.length],
                ['Cards', s.cards.length],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-[#0b0a12] px-3 py-2.5">
                <dt className="text-xs text-fg-3">{k}</dt>
                <dd className="num font-display text-lg font-semibold">{v.toLocaleString()}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap gap-2">
            <Button icon={Download} onClick={download}>
              Download backup
            </Button>
            <Button icon={Copy} onClick={copy}>
              Copy backup
            </Button>
            <Button icon={Upload} onClick={() => file.current?.click()}>
              Restore from backup
            </Button>
            <input
              ref={file}
              id="pref-restore"
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void restore(f)
                e.target.value = ''
              }}
            />
          </div>
          {error && <p className="rounded-xl border border-down/25 bg-down/10 px-3 py-2 text-[13px] text-down">{error}</p>}

          <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Load sample data</p>
                <p className="text-[13px] text-fg-3">Replaces everything with a year of example activity{s.isDemo ? '. You are viewing sample data now.' : '.'}</p>
              </div>
              {confirm === 'reset' ? (
                <span className="flex items-center gap-2">
                  <Button variant="ghost" onClick={() => setConfirm(null)}>
                    Cancel
                  </Button>
                  <Button variant="danger" icon={RotateCcw} onClick={() => (s.resetDemo(), setConfirm(null), notify('Sample data loaded'))}>
                    Replace my data
                  </Button>
                </span>
              ) : (
                <Button icon={RotateCcw} onClick={() => setConfirm('reset')}>
                  Load sample data
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Start empty</p>
                <p className="text-[13px] text-fg-3">Deletes all transactions, paychecks, accounts, bills, budgets and cards so you can enter your own.</p>
              </div>
              {confirm === 'clear' ? (
                <span className="flex items-center gap-2">
                  <Button variant="ghost" onClick={() => setConfirm(null)}>
                    Cancel
                  </Button>
                  <Button variant="danger" icon={Trash2} onClick={() => (s.clearAll(), setConfirm(null), notify('All data deleted'))}>
                    Delete everything
                  </Button>
                </span>
              ) : (
                <Button variant="danger" icon={Trash2} onClick={() => setConfirm('clear')}>
                  Delete all data
                </Button>
              )}
            </div>
          </div>
        </div>
      </Panel>
    </div>
  )
}
