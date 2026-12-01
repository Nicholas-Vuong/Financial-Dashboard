# Amethyst Finance

A black-and-purple personal finance dashboard: paychecks, card spending, bills, budgets, investments and a credit-card wallet you can compare and optimize. Built as a first draft to refine.

Everything runs in the browser. Data is stored in `localStorage` on the device; there is no backend and no bank connection yet. The app opens with a year of sample data so every screen has something to show.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run preview` | Serves the production build |
| `npm run build:single` | Builds one self-contained `dist-single/index.html` you can open from disk or share |
| `npm run typecheck` | TypeScript only |

## What is in it

| Page | What you can do |
| --- | --- |
| **Overview** | Net worth with a 12-month trend, take-home vs spending, upcoming bills, recent transactions, best card per category, allocation |
| **Transactions** | Search and filter card purchases by category, card, amount and date range; add, edit, delete, record refunds |
| **Income** | Paychecks with gross, federal/state tax, FICA, 401(k) and benefits; take-home is calculated; monthly breakdown chart |
| **Bills** | Monthly, quarterly and yearly bills; mark paid or undo; autopay flags; overdue carry-over; due-date calendar |
| **Budget** | Per-category limits you edit in place; filter by source (cards/bills), needs vs wants and card; 50/30/20, 60/20/20 and 70/20/10 rules; rebalance limits to a rule or to your 3-month average |
| **Investments** | 401(k), Roth IRA, brokerage, HSA, real estate (value minus mortgage), cash, crypto and other; growth by type; contribution-limit tracking |
| **Cards** | Activate or deactivate cards; compare by travel, stays, groceries, dining, gas, shopping, entertainment or your own spending mix; compare against a catalog of known cards; see which card to use and what you left on the table |
| **Analytics** | Spending by category over time, by weekday and by merchant; cash flow and savings rate; net worth by account type; card usage and rewards |
| **Preferences** | Profile name, hide amounts, backup/restore as JSON, reload sample data, start empty |

The date-range control in the top bar (this month through last 12 months) drives Overview, Transactions, Income, Cards and Analytics. The eye button masks every dollar amount.

## How it is put together

- **Stack**: Vite, React 19, TypeScript, Tailwind CSS v4, Recharts, Zustand (persisted), lucide-react.
- `src/types.ts`: the data model.
- `src/store.ts`: state, actions and persistence.
- `src/lib/analytics.ts`: all calculations (bill schedules, unified spending, cash flow, net worth, reward math).
- `src/data/seed.ts`: the deterministic sample data, generated relative to today's date.
- `src/data/cardCatalog.ts`: the catalog of known cards.
- `src/components/`: UI kit, chart chrome, forms.
- `src/pages/`: one file per screen.

Routing is a plain hash (`#overview`, `#cards`, …), so the single-file build works without a server.

## Things to know

- **Card earn rates are simplified defaults.** Caps, portal-only bonuses and rotating categories are collapsed into one number per category, and issuers change terms often. Every rate, fee and point value is editable per card; check them against your current terms.
- **Points are compared in dollars.** A card's return is `earn rate × cents per point`, so a 3x card valued at 1.25¢ counts as 3.75% back.
- **Spending = card transactions + paid bills.** A bill counts toward spending and budgets once it is marked paid.
- **Contribution limits** on 401(k), Roth IRA and HSA are the 2026 under-50 figures in `src/lib/meta.ts`.
- **Chart colors** are a fixed categorical order checked for colorblind separation against the dark chart surface. Categories keep their color under any filter; smaller categories fold into "Everything else".

## Version history

See [CHANGELOG.md](CHANGELOG.md). Each push adds a row there and a write-up in `docs/changes/`.

## Ideas for next steps

- Bank and card sync (e.g. Plaid) or CSV/OFX import instead of manual entry
- Accounts and sign-in with cloud sync
- Savings goals, debt payoff planner, recurring-transaction detection
- Holdings-level investment tracking with live prices
- Card details such as statement credits, sign-up bonuses and spending caps
- Alerts for bills due and budgets close to their limit
